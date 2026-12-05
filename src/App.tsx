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
  { id: "female_1", name: "लड़की 1", gender: "Female", style: "Voice 1" },
  { id: "female_2", name: "लड़की 2", gender: "Female", style: "Voice 2" },
  { id: "female_3", name: "लड़की 3", gender: "Female", style: "Voice 3" },
  { id: "female_4", name: "लड़की 4", gender: "Female", style: "Voice 4" },
  { id: "female_5", name: "लड़की 5", gender: "Female", style: "Voice 5" },
  { id: "female_6", name: "लड़की 6", gender: "Female", style: "Voice 6" },
  { id: "female_7", name: "लड़की 7", gender: "Female", style: "Voice 7" },
  { id: "female_8", name: "लड़की 8", gender: "Female", style: "Voice 8" },
  { id: "female_9", name: "लड़की 9", gender: "Female", style: "Voice 9" },
  { id: "male_1", name: "लड़का 1", gender: "Male", style: "Voice 1" },
  { id: "male_2", name: "लड़का 2", gender: "Male", style: "Voice 2" },
  { id: "male_3", name: "लड़का 3", gender: "Male", style: "Voice 3" },
  { id: "male_4", name: "लड़का 4", gender: "Male", style: "Voice 4" },
  { id: "male_5", name: "लड़का 5", gender: "Male", style: "Voice 5" },
  { id: "male_6", name: "लड़का 6", gender: "Male", style: "Voice 6" },
  { id: "male_7", name: "लड़का 7", gender: "Male", style: "Voice 7" },
  { id: "male_8", name: "लड़का 8", gender: "Male", style: "Voice 8" },
  { id: "male_9", name: "लड़का 9", gender: "Male", style: "Voice 9" },
  { id: "male_10", name: "लड़का 10", gender: "Male", style: "Voice 10" },
];

const SAMPLE_SCRIPT = `1. लड़का 1: आज की रात बहुत खास है, हमें हर हाल में मिशन पूरा करना होगा।
2. लड़की 1: क्या तुम सच में तैयार हो? रास्ता बिल्कुल आसान नहीं है।
3. लड़का 2: समय बहुत कम बचा है, फालतू बातों में वक्त मत गंवाओ।
4. लड़की 2: चलो फिर शुरू करते हैं, देखते हैं आगे क्या होता है!`;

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
      let speaker = "लड़की 1";
      let text = line;

      if (match) {
        speaker = match[1].trim();
        text = match[2].trim();
      }
      detectedSpeakers.add(speaker);

      const existingVoice =
        speakerVoices[speaker] ||
        VOICES[idx % VOICES.length]?.id ||
        "female_1";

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
      prev.map((l) =>
        l.id === id ? { ...l, text, audioUrl: undefined, status: "idle" } : l
      )
    );
    setMergedAudioUrl(null);
  };

  const addNewLine = () => {
    const defaultSpeaker = Object.keys(speakerVoices)[0] || "लड़की 1";
    const newLine: DialogueLine = {
      id: `line-${Date.now()}`,
      speaker: defaultSpeaker,
      text: "",
      voiceId: speakerVoices[defaultSpeaker] || "female_1",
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
      <header className="sticky top-0 z-30 bg-slate-900/95 backdrop-blur border-b border-slate-800 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-400">
            <Mic className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base sm:text-lg font-bold text-white leading-tight">
              AI Hindi Voice Dubbing Studio
            </h1>
            <p className="text-[11px] text-slate-400">
              Multi-Voice Hindi Dubbing • Sonic-3.5
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => checkHealth(apiUrl)}
            className="flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700"
          >
            <Server className="w-3.5 h-3.5 text-amber-400" />
            <span>
              {backendStatus === "online"
                ? "Online"
                : backendStatus === "checking"
                ? "..."
                : "Offline"}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setShowSettings((s) => !s)}
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200"
            aria-label="Settings"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </header>

      {showSettings && (
        <div className="bg-slate-900 border-b border-slate-800 px-4 py-3">
          <div className="max-w-5xl mx-auto flex flex-col sm:flex-row gap-2 sm:items-center justify-between">
            <label className="text-xs text-slate-300 font-medium">
              Backend API URL:
            </label>
            <div className="flex gap-2 flex-1 max-w-xl">
              <input
                type="text"
                value={apiUrl}
                onChange={(e) => setApiUrl(e.target.value)}
                className="flex-1 bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-100"
              />
              <button
                type="button"
                onClick={() => checkHealth(apiUrl)}
                className="px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 text-xs font-semibold"
              >
                Check
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="flex-1 max-w-5xl w-full mx-auto p-4 space-y-5">
        <section className="bg-slate-900/80 border border-slate-800 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
              <FileText className="w-4 h-4 text-amber-400" />
              <span>हिंदी स्क्रिप्ट (Script)</span>
            </div>
            <button
              type="button"
              onClick={() => parseScript(rawScript)}
              className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/40 font-medium"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>स्क्रिप्ट से लाइन्स बनाएं</span>
            </button>
          </div>

          <textarea
            rows={5}
            value={rawScript}
            onChange={(e) => setRawScript(e.target.value)}
            placeholder="लड़की 1: यहाँ संवाद लिखें..."
            className="w-full bg-slate-950 border border-slate-800 rounded-lg p-3 text-sm text-slate-100 focus:outline-none focus:border-amber-500"
          />

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={trimSilence}
                onChange={(e) => setTrimSilence(e.target.checked)}
                className="accent-amber-500 rounded"
              />
              <span>Auto Silence Trim (खाली हिस्सा हटाएं)</span>
            </label>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={addNewLine}
                className="flex items-center gap-1 text-xs px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>नई लाइन</span>
              </button>
              <button
                type="button"
                disabled={isGeneratingAll || lines.length === 0}
                onClick={generateAllLines}
                className="flex items-center gap-1.5 text-xs px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-bold"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${isGeneratingAll ? "animate-spin" : ""}`}
                />
                <span>
                  {isGeneratingAll ? "ऑडियो बन रहा है..." : "सभी ऑडियो बनाएं"}
                </span>
              </button>
            </div>
          </div>
        </section>

        {uniqueSpeakers.length > 0 && (
          <section className="bg-slate-900/80 border border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
              <Users className="w-4 h-4 text-amber-400" />
              <span>किरदार और आवाज़ (19 Voices: 9 लड़की, 10 लड़का)</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {uniqueSpeakers.map((spk) => (
                <div
                  key={spk}
                  className="bg-slate-950 border border-slate-800 rounded-lg p-2.5 flex items-center justify-between gap-2"
                >
                  <span className="text-xs font-semibold text-amber-300 truncate">
                    {spk}
                  </span>
                  <select
                    value={speakerVoices[spk] || "female_1"}
                    onChange={(e) =>
                      handleSpeakerVoiceChange(spk, e.target.value)
                    }
                    className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-slate-100"
                  >
                    {VOICES.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name} ({v.gender === "Female" ? "लड़की" : "लड़का"})
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </section>
        )}

        <section className="space-y-2.5">
          {lines.map((line, index) => (
            <div
              key={line.id}
              className="bg-slate-900/80 border border-slate-800 rounded-xl p-3 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-400">
                    #{index + 1}
                  </span>
                  <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-800 text-amber-300">
                    {line.speaker}
                  </span>
                  <select
                    value={line.voiceId}
                    onChange={(e) =>
                      handleLineVoiceChange(line.id, e.target.value)
                    }
                    className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-slate-100"
                  >
                    {VOICES.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name} ({v.gender === "Female" ? "लड़की" : "लड़का"})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-1.5">
                  {line.status === "done" && (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  )}
                  {line.status === "error" && (
                    <AlertCircle className="w-4 h-4 text-rose-400" />
                  )}
                  <button
                    type="button"
                    disabled={line.status === "generating"}
                    onClick={() => generateSingleLine(line.id)}
                    className="text-xs px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700"
                  >
                    {line.status === "generating" ? "..." : "Generate"}
                  </button>
                  {line.audioUrl && (
                    <button
                      type="button"
                      onClick={() => togglePlayLine(line)}
                      className="p-1.5 rounded bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40"
                      aria-label="Play line"
                    >
                      {playingId === line.id ? (
                        <Square className="w-3.5 h-3.5" />
                      ) : (
                        <Play className="w-3.5 h-3.5" />
                      )}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => deleteLine(line.id)}
                    className="p-1.5 rounded bg-rose-500/15 hover:bg-rose-500/25 text-rose-300"
                    aria-label="Delete line"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <input
                type="text"
                value={line.text}
                onChange={(e) => handleLineTextChange(line.id, e.target.value)}
                placeholder="संवाद लिखें..."
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-100"
              />

              {line.errorMsg && (
                <p className="text-xs text-rose-400">{line.errorMsg}</p>
              )}
            </div>
          ))}
        </section>

        <section className="bg-slate-900/80 border border-slate-800 rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
              <Volume2 className="w-4 h-4 text-amber-400" />
              <span>पूरा ऑडियो जोड़ें (Merge Audio)</span>
            </div>
            <button
              type="button"
              disabled={isMerging || !lines.some((l) => l.audioUrl)}
              onClick={mergeAllAudio}
              className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 text-xs font-bold"
            >
              {isMerging ? "जुड़ रहा है..." : "Merge All Audio"}
            </button>
          </div>

          {mergedAudioUrl && (
            <div className="pt-2 space-y-2.5">
              <audio controls src={mergedAudioUrl} className="w-full" />
              <a
                href={mergedAudioUrl}
                download="hindi-dubbed-audio.wav"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
              >
                <Download className="w-4 h-4" />
                <span>Download Final Audio</span>
              </a>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
