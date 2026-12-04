import React, { useState, useEffect, useRef } from "react";
import {
  Mic,
  Play,
  Square,
  Download,
  RefreshCw,
  Settings,
  Users,
  FileText,
  Volume2,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Trash2,
  Plus,
  Server,
} from "lucide-react";

interface VoiceOption {
  id: string;
  name: string;
  gender: "Female" | "Male";
  style: string;
}

interface DialogueLine {
  id: string;
  speaker: string;
  text: string;
  voiceId: string;
  audioUrl?: string;
  status: "idle" | "generating" | "done" | "error";
  errorMsg?: string;
}

const DEFAULT_API_URL = "https://hindi-dub-backend.onrender.com";

const VOICES: VoiceOption[] = [
  { id: "female-1", name: "Ananya", gender: "Female", style: "Warm & Natural" },
  { id: "female-2", name: "Kavya", gender: "Female", style: "Energetic & Young" },
  { id: "female-3", name: "Meera", gender: "Female", style: "Calm & Narrative" },
  { id: "female-4", name: "Pooja", gender: "Female", style: "Expressive & Dramatic" },
  { id: "female-5", name: "Riya", gender: "Female", style: "Soft & Friendly" },
  { id: "female-6", name: "Neha", gender: "Female", style: "Clear & Broadcast" },
  { id: "female-7", name: "Tara", gender: "Female", style: "Emotional & Deep" },
  { id: "male-1", name: "Aarav", gender: "Male", style: "Deep & Heroic" },
  { id: "male-2", name: "Rohan", gender: "Male", style: "Casual & Friendly" },
  { id: "male-3", name: "Vikram", gender: "Male", style: "Authoritative & Bold" },
  { id: "male-4", name: "Kabir", gender: "Male", style: "Calm & Storyteller" },
  { id: "male-5", name: "Dev", gender: "Male", style: "Sharp & Energetic" },
];

const SAMPLE_SCRIPT = `1. Aarav: आज की रात बहुत खास है, हमें हर हाल में मिशन पूरा करना होगा।
2. Ananya: क्या तुम सच में तैयार हो? रास्ता बिल्कुल आसान नहीं है।
3. Vikram: समय बहुत कम बचा है, फालतू बातों में वक्त मत गंवाओ।
4. Kavya: चलो फिर शुरू करते हैं, देखते हैं आगे क्या होता है!`;

export default function App() {
  const [apiUrl, setApiUrl] = useState<string>(() => {
    return (
      import.meta.env.VITE_API_URL ||
      localStorage.getItem("hindi_dub_api_url") ||
      DEFAULT_API_URL
    );
  });
  const [showSettings, setShowSettings] = useState<boolean>(false);
  const [backendStatus, setBackendStatus] = useState<
    "checking" | "online" | "offline"
  >("checking");

  const [rawScript, setRawScript] = useState<string>(SAMPLE_SCRIPT);
  const [lines, setLines] = useState<DialogueLine[]>([]);
  const [speakerVoices, setSpeakerVoices] = useState<Record<string, string>>({});
  const [trimSilence, setTrimSilence] = useState<boolean>(true);
  const [isGeneratingAll, setIsGeneratingAll] = useState<boolean>(false);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [mergedAudioUrl, setMergedAudioUrl] = useState<string | null>(null);
  const [isMerging, setIsMerging] = useState<boolean>(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    localStorage.setItem("hindi_dub_api_url", apiUrl);
    checkHealth(apiUrl);
  }, [apiUrl]);

  useEffect(() => {
    parseScript(rawScript);
  }, []);

  const checkHealth = async (baseUrl: string) => {
    setBackendStatus("checking");
    try {
      const cleanUrl = baseUrl.replace(/\/+$/, "");
      const res = await fetch(`${cleanUrl}/health`, { method: "GET" });
      if (res.ok) {
        setBackendStatus("online");
      } else {
        setBackendStatus("offline");
      }
    } catch {
      setBackendStatus("offline");
    }
  };

  const parseScript = (scriptText: string) => {
    const rawLines = scriptText
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

    const detectedSpeakers = new Set<string>();
    const parsed: DialogueLine[] = rawLines.map((line, idx) => {
      const match = line.match(/^(?:\d+[\.\)]\s*)?([^:：]+)[:：]\s*(.+)$/);
      let speaker = "Narrator";
      let text = line;

      if (match) {
        speaker = match[1].trim();
        text = match[2].trim();
      }
      detectedSpeakers.add(speaker);

      const existingVoice =
        speakerVoices[speaker] ||
        VOICES[idx % VOICES.length]?.id ||
        "male-1";

      return {
        id: `line-${idx}-${Date.now()}`,
        speaker,
        text,
        voiceId: existingVoice,
        status: "idle",
      };
    });

    setSpeakerVoices((prev) => {
      const updated = { ...prev };
      let i = Object.keys(updated).length;
      detectedSpeakers.forEach((spk) => {
        if (!updated[spk]) {
          updated[spk] = VOICES[i % VOICES.length].id;
          i++;
        }
      });
      return updated;
    });

    setLines(parsed);
    setMergedAudioUrl(null);
  };

  const handleSpeakerVoiceChange = (speaker: string, voiceId: string) => {
    setSpeakerVoices((prev) => ({ ...prev, [speaker]: voiceId }));
    setLines((prev) =>
      prev.map((l) => (l.speaker === speaker ? { ...l, voiceId } : l))
    );
  };

  const handleLineVoiceChange = (id: string, voiceId: string) => {
    setLines((prev) =>
      prev.map((l) => (l.id === id ? { ...l, voiceId } : l))
    );
  };

  const handleLineTextChange = (id: string, text: string) => {
    setLines((prev) =>
      prev.map((l) => (l.id === id ? { ...l, text, audioUrl: undefined, status: "idle" } : l))
    );
    setMergedAudioUrl(null);
  };

  const addNewLine = () => {
    const defaultSpeaker = Object.keys(speakerVoices)[0] || "Aarav";
    const newLine: DialogueLine = {
      id: `line-${Date.now()}`,
      speaker: defaultSpeaker,
      text: "",
      voiceId: speakerVoices[defaultSpeaker] || "male-1",
      status: "idle",
    };
    setLines((prev) => [...prev, newLine]);
  };

  const deleteLine = (id: string) => {
    setLines((prev) => prev.filter((l) => l.id !== id));
    setMergedAudioUrl(null);
  };

  const generateSingleLine = async (lineId: string): Promise<string | null> => {
    const target = lines.find((l) => l.id === lineId);
    if (!target || !target.text.trim()) return null;

    setLines((prev) =>
      prev.map((l) =>
        l.id === lineId ? { ...l, status: "generating", errorMsg: undefined } : l
      )
    );

    try {
      const cleanUrl = apiUrl.replace(/\/+$/, "");
      const res = await fetch(`${cleanUrl}/api/tts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: target.text.trim(),
          voiceId: target.voiceId,
          trimSilence,
        }),
      });

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(errText || `HTTP ${res.status}`);
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);

      setLines((prev) =>
        prev.map((l) =>
          l.id === lineId ? { ...l, status: "done", audioUrl: url } : l
        )
      );
      return url;
    } catch (err: any) {
      setLines((prev) =>
        prev.map((l) =>
          l.id === lineId
            ? { ...l, status: "error", errorMsg: err?.message || "Failed" }
            : l
        )
      );
      return null;
    }
  };

  const generateAllLines = async () => {
    if (lines.length === 0) return;
    setIsGeneratingAll(true);
    setMergedAudioUrl(null);
    for (const line of lines) {
      if (line.text.trim()) {
        await generateSingleLine(line.id);
      }
    }
    setIsGeneratingAll(false);
  };

  const togglePlayLine = (line: DialogueLine) => {
    if (!line.audioUrl) return;
    if (playingId === line.id) {
      audioRef.current?.pause();
      setPlayingId(null);
    } else {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      const audio = new Audio(line.audioUrl);
      audioRef.current = audio;
      setPlayingId(line.id);
      audio.play();
      audio.onended = () => setPlayingId(null);
    }
  };

  const mergeAllAudio = async () => {
    const readyLines = lines.filter((l) => l.audioUrl);
    if (readyLines.length === 0) return;

    setIsMerging(true);
    try {
      const audioBuffers: ArrayBuffer[] = [];
      for (const l of readyLines) {
        const r = await fetch(l.audioUrl!);
        audioBuffers.push(await r.arrayBuffer());
      }

      const cleanUrl = apiUrl.replace(/\/+$/, "");
      const formData = new FormData();
      audioBuffers.forEach((buf, idx) => {
        formData.append(
          "files",
          new Blob([buf], { type: "audio/wav" }),
          `clip_${idx}.wav`
        );
      });

      const res = await fetch(`${cleanUrl}/api/merge`, {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        throw new Error("Merge failed");
      }

      const mergedBlob = await res.blob();
      setMergedAudioUrl(URL.createObjectURL(mergedBlob));
    } catch {
      alert("ऑडियो मर्ज करने में समस्या आई। कृपया बैकएंड कनेक्शन जांचें।");
    } finally {
      setIsMerging(false);
    }
  };

  const uniqueSpeakers = Array.from(new Set(lines.map((l) => l.speaker)));

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-slate-900/95 backdrop-blur border-b border-slate-800 px-4 py-3 flex items-center justify-between">
        <div className="flex items
