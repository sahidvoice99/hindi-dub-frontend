import React, { useState, useEffect, useRef } from "react";

interface VoiceOption {
  id: string;
  name: string;
  gender: "Female" | "Male";
}

interface DialogueLine {
  id: string;
  speaker: string;
  text: string;
  voiceId: string;
}

const DEFAULT_API_URL = "https://hindi-dub-backend.onrender.com";

const VOICES: VoiceOption[] = [
  { id: "female_1", name: "लड़की 1", gender: "Female" },
  { id: "female_2", name: "लड़की 2", gender: "Female" },
  { id: "female_3", name: "लड़की 3", gender: "Female" },
  { id: "female_4", name: "लड़की 4", gender: "Female" },
  { id: "female_5", name: "लड़की 5", gender: "Female" },
  { id: "female_6", name: "लड़की 6", gender: "Female" },
  { id: "female_7", name: "लड़की 7", gender: "Female" },
  { id: "female_8", name: "लड़की 8", gender: "Female" },
  { id: "female_9", name: "लड़की 9", gender: "Female" },
  { id: "male_1", name: "लड़का 1", gender: "Male" },
  { id: "male_2", name: "लड़का 2", gender: "Male" },
  { id: "male_3", name: "लड़का 3", gender: "Male" },
  { id: "male_4", name: "लड़का 4", gender: "Male" },
  { id: "male_5", name: "लड़का 5", gender: "Male" },
  { id: "male_6", name: "लड़का 6", gender: "Male" },
  { id: "male_7", name: "लड़का 7", gender: "Male" },
  { id: "male_8", name: "लड़का 8", gender: "Male" },
  { id: "male_9", name: "लड़का 9", gender: "Male" },
  { id: "male_10", name: "लड़का 10", gender: "Male" },
];

const SAMPLE_SCRIPT = `[लड़का 1]: आज की रात बहुत खास है, हमें हर हाल में मिशन पूरा करना होगा।
[लड़की 1]: क्या तुम सच में तैयार हो? रास्ता बिल्कुल आसान नहीं है।
[लड़का 2]: समय बहुत कम बचा है, फालतू बातों में वक्त मत गंवाओ।
[लड़की 2]: चलो फिर शुरू करते हैं, देखते हैं आगे क्या होता है!`;

export default function App() {
  const [apiUrl, setApiUrl] = useState<string>(() => {
    return localStorage.getItem("hindi_dub_api_url") || DEFAULT_API_URL;
  });
  const [showSettings, setShowSettings] = useState<boolean>(false);
  const [showHelp, setShowHelp] = useState<boolean>(false);
  const [backendStatus, setBackendStatus] = useState<
    "checking" | "online" | "offline"
  >("checking");
  const [configuredKeys, setConfiguredKeys] = useState<number | null>(null);

  const [rawScript, setRawScript] = useState<string>(SAMPLE_SCRIPT);
  const [lines, setLines] = useState<DialogueLine[]>([]);
  const [speakerVoices, setSpeakerVoices] = useState<Record<string, string>>({});
  const [trimSilence, setTrimSilence] = useState<boolean>(true);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const scriptTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    localStorage.setItem("hindi_dub_api_url", apiUrl);
    checkHealth(apiUrl);
  }, [apiUrl]);

  useEffect(() => {
    parseScript(rawScript);
  }, [rawScript]);

  const checkHealth = async (baseUrl: string) => {
    setBackendStatus("checking");
    try {
      const cleanUrl = baseUrl.replace(/\/+$/, "");
      const res = await fetch(`${cleanUrl}/`, { method: "GET" });
      if (res.ok) {
        const data = await res.json().catch(() => null);
        if (data && typeof data.configuredKeys === "number") {
          setConfiguredKeys(data.configuredKeys);
        }
        setBackendStatus("online");
      } else {
        setBackendStatus("offline");
      }
    } catch {
      setBackendStatus("offline");
    }
  };

  const cleanSpeakerName = (raw: string): string => {
    return raw.replace(/^[\[\(【\s]+|[\]】\)\s]+$/g, "").trim();
  };

  const parseScript = (scriptText: string) => {
    const rawLines = scriptText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

    const detectedSpeakers: string[] = [];
    const parsed: DialogueLine[] = rawLines.map((line, idx) => {
      const match = line.match(
        /^(?:\d+[\.\)]\s*)?[\[\(【]?([^:：\]\)】]+?)[\]\)】]?[:：]\s*(.+)$/
      );
      let speaker = "लड़की 1";
      let text = line;

      if (match) {
        speaker = cleanSpeakerName(match[1]) || "लड़की 1";
        text = match[2].trim();
      }
      if (!detectedSpeakers.includes(speaker)) {
        detectedSpeakers.push(speaker);
      }

      const matchedVoice = VOICES.find(
        (v) => v.name.toLowerCase() === speaker.toLowerCase()
      );
      const defaultVoice =
        matchedVoice?.id ||
        speakerVoices[speaker] ||
        VOICES[idx % VOICES.length]?.id ||
        "female_1";

      return {
        id: `line-${idx}`,
        speaker,
        text,
        voiceId: defaultVoice,
      };
    });

    setSpeakerVoices((prev) => {
      const updated = { ...prev };
      let i = Object.keys(updated).length;
      detectedSpeakers.forEach((spk) => {
        if (!updated[spk]) {
          const direct = VOICES.find(
            (v) => v.name.toLowerCase() === spk.toLowerCase()
          );
          updated[spk] = direct?.id || VOICES[i % VOICES.length].id;
          i++;
        }
      });
      return updated;
    });

    setLines(parsed);
    setAudioUrl(null);
    setErrorMsg(null);
  };

  const handleSpeakerVoiceChange = (speaker: string, voiceId: string) => {
    setSpeakerVoices((prev) => ({ ...prev, [speaker]: voiceId }));
    setLines((prev) =>
      prev.map((l) => (l.speaker === speaker ? { ...l, voiceId } : l))
    );
  };

  const handleClearScript = () => {
    setRawScript("");
    setLines([]);
    setAudioUrl(null);
    setErrorMsg(null);
  };

  const handleAddSampleLine = () => {
    const nextNum = (lines.length % 9) + 1;
    const prefix = lines.length % 2 === 0 ? "लड़का" : "लड़की";
    const sampleLine = `[${prefix} ${nextNum}]: यहाँ नया संवाद लिखें।`;
    setRawScript((prev) => (prev.trim() ? `${prev.trim()}\n${sampleLine}` : sampleLine));
    scriptTextareaRef.current?.focus();
  };

  const buildFormattedScript = (): string => {
    return lines
      .filter((l) => l.text.trim().length > 0)
      .map((l) => {
        const selectedVoice = VOICES.find((v) => v.id === l.voiceId);
        const voiceLabel = selectedVoice ? selectedVoice.name : l.speaker;
        return `${voiceLabel}: ${l.text.trim()}`;
      })
      .join("\n");
  };

  const handleGenerateDub = async () => {
    const finalScript = buildFormattedScript();
    if (!finalScript.trim()) {
      setErrorMsg("कृपया स्क्रिप्ट में कम से कम एक संवाद लिखें।");
      return;
    }

    setIsGenerating(true);
    setErrorMsg(null);
    setAudioUrl(null);

    try {
      const cleanUrl = apiUrl.replace(/\/+$/, "");
      const res = await fetch(`${cleanUrl}/api/dub`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          script: finalScript,
          trimSilence,
        }),
      });

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(errText || `HTTP ${res.status}`);
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      setAudioUrl(url);
      setBackendStatus("online");
    } catch (err: any) {
      setErrorMsg(err?.message || "ऑडियो बनाने में समस्या आई।");
    } finally {
      setIsGenerating(false);
    }
  };

  const uniqueSpeakers = Array.from(new Set(lines.map((l) => l.speaker)));
  const charCount = rawScript.length;
  const dialogueCount = lines.filter((l) => l.text.trim().length > 0).length;
  return (
    <div className="min-h-screen bg-[#070b14] text-slate-100 flex flex-col">
      <header className="sticky top-0 z-30 bg-[#0b1120]/95 backdrop-blur border-b border-slate-800/80 px-4 py-3">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-400/15 border border-amber-400/40 flex items-center justify-center text-amber-300 font-bold text-base shrink-0">
              🎙️
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-base sm:text-lg font-bold text-white truncate">
                  Hindi Dubbing Studio
                </h1>
                <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-400/15 text-amber-300 border border-amber-400/30">
                  SONIC-3.5
                </span>
              </div>
              <p className="text-[11px] text-slate-400 truncate">
                Multi-Voice Hindi Dubbing • 19 Voices
                {configuredKeys !== null ? ` • ${configuredKeys} Keys Active` : ""}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => checkHealth(apiUrl)}
              className="flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-200"
            >
              <span
                className={
                  backendStatus === "online"
                    ? "text-emerald-400"
                    : backendStatus === "checking"
                    ? "text-amber-300"
                    : "text-rose-400"
                }
              >
                ●
              </span>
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
              onClick={() => setShowHelp((h) => !h)}
              className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs text-slate-300"
              aria-label="Help"
            >
              ?
            </button>

            <button
              type="button"
              onClick={() => setShowSettings((s) => !s)}
              className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs text-slate-300"
              aria-label="Settings"
            >
              ⚙️
            </button>
          </div>
        </div>
      </header>

      {showHelp && (
        <div className="bg-[#0e1628] border-b border-slate-800 px-4 py-3">
          <div className="max-w-5xl mx-auto text-xs text-slate-300 space-y-1">
            <p className="font-semibold text-amber-300">इस्तेमाल करने का तरीका:</p>
            <p>
              हर लाइन में किरदार का नाम लिखें, जैसे{" "}
              <code className="text-amber-200">[लड़का 1]: नमस्ते!</code> या{" "}
              <code className="text-amber-200">लड़की 1: कैसे हो?</code>
            </p>
            <p>
              नीचे हर किरदार के लिए आवाज़ चुनें और{" "}
              <span className="font-semibold text-white">Generate dub</span> दबाएँ।
            </p>
          </div>
        </div>
      )}

      {showSettings && (
        <div className="bg-[#0e1628] border-b border-slate-800 px-4 py-3">
          <div className="max-w-5xl mx-auto flex flex-col sm:flex-row gap-2 sm:items-center justify-between">
            <label className="text-xs text-slate-300 font-medium">
              Backend URL:
            </label>
            <div className="flex gap-2 flex-1 max-w-xl">
              <input
                type="text"
                value={apiUrl}
                onChange={(e) => setApiUrl(e.target.value)}
                className="flex-1 bg-[#070b14] border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-100"
              />
              <button
                type="button"
                onClick={() => checkHealth(apiUrl)}
                className="px-3 py-1.5 rounded-lg bg-amber-400 text-slate-950 text-xs font-bold"
              >
                Test
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-6 space-y-6">
        <div className="space-y-1">
          <h2 className="text-xl sm:text-2xl font-bold text-white">
            Multi-Voice Hindi Dubbing Studio
          </h2>
          <p className="text-xs sm:text-sm text-slate-400">
            स्क्रिप्ट पेस्ट करें, हर किरदार के लिए अलग आवाज़ चुनें, और पूरा डबिंग ऑडियो एक साथ तैयार करें।
          </p>
        </div>

        {/* 01 Paste your script */}
        <section className="bg-[#0d1424] border border-slate-800/90 rounded-2xl p-4 sm:p-5 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="text-xs font-bold px-2 py-0.5 rounded bg-amber-400/15 text-amber-300 border border-amber-400/30">
                01
              </span>
              <h3 className="text-sm sm:text-base font-bold text-white">
                Paste your script
              </h3>
            </div>

            <div className="flex items-center gap-2 text-[11px] text-slate-400">
              <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800">
                {dialogueCount} lines
              </span>
              <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800">
                {charCount} chars
              </span>
              {rawScript && (
                <button
                  type="button"
                  onClick={handleClearScript}
                  className="px-2 py-0.5 rounded bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          <textarea
            ref={scriptTextareaRef}
            rows={6}
            value={rawScript}
            onChange={(e) => setRawScript(e.target.value)}
            placeholder="[लड़का 1]: यहाँ अपना संवाद लिखें..."
            className="w-full bg-[#070b14] border border-slate-800 focus:border-amber-400/70 rounded-xl p-3.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none leading-relaxed"
          />

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleAddSampleLine}
                className="text-xs px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-amber-300 border border-slate-800 font-medium"
              >
                + Add line
              </button>

              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={trimSilence}
                  onChange={(e) => setTrimSilence(e.target.checked)}
                  className="accent-amber-400 rounded"
                />
                <span>Trim silence</span>
              </label>
            </div>

            <span className="text-[11px] text-slate-400">
              Format: <code className="text-slate-300">[किरदार]: संवाद</code>
            </span>
          </div>
        </section>

        {/* 02 Cast the scene */}
        <section className="bg-[#0d1424] border border-slate-800/90 rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="text-xs font-bold px-2 py-0.5 rounded bg-amber-400/15 text-amber-300 border border-amber-400/30">
                02
              </span>
              <h3 className="text-sm sm:text-base font-bold text-white">
                Cast the scene
              </h3>
            </div>
            <span className="text-xs text-slate-400">
              {uniqueSpeakers.length} speakers
            </span>
          </div>

          {uniqueSpeakers.length === 0 ? (
            <p className="text-xs text-slate-400 py-2">
              स्क्रिप्ट में कोई लाइन नहीं है। ऊपर संवाद लिखें या <span className="text-amber-300">+ Add line</span> दबाएँ।
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {uniqueSpeakers.map((spk) => {
                const lineCountForSpk = lines.filter(
                  (l) => l.speaker === spk && l.text.trim().length > 0
                ).length;
                return (
                  <div
                    key={spk}
                    className="bg-[#070b14] border border-slate-800 rounded-xl p-3 flex flex-col gap-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-amber-300 truncate">
                        {spk}
                      </span>
                      <span className="text-[11px] text-slate-400 shrink-0">
                        {lineCountForSpk} {lineCountForSpk === 1 ? "line" : "lines"}
                      </span>
                    </div>

                    <select
                      value={speakerVoices[spk] || "female_1"}
                      onChange={(e) =>
                        handleSpeakerVoiceChange(spk, e.target.value)
                      }
                      className="w-full bg-[#0d1424] border border-slate-700 rounded-lg px-2.5 py-2 text-xs text-slate-100 focus:outline-none focus:border-amber-400"
                    >
                      {VOICES.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.name} ({v.gender === "Female" ? "लड़की" : "लड़का"})
                        </option>
                      ))}
                    </select>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Generate CTA & Output */}
        <section className="bg-[#0d1424] border border-slate-800/90 rounded-2xl p-4 sm:p-5 space-y-4">
          <button
            type="button"
            disabled={isGenerating || dialogueCount === 0}
            onClick={handleGenerateDub}
            className="w-full py-3.5 px-5 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-slate-950 font-bold text-sm sm:text-base transition flex items-center justify-center gap-2"
          >
            <span>
              {isGenerating ? "⏳ Generating Hindi Dub..." : "Generate dub"}
            </span>
          </button>

          {errorMsg && (
            <div className="text-xs text-rose-300 bg-rose-950/40 border border-rose-800/70 rounded-xl p-3">
              {errorMsg}
            </div>
          )}

          {audioUrl && (
            <div className="bg-[#070b14] border border-slate-800 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-emerald-400">
                  ✓ Dubbed Audio Ready
                </span>
                <a
                  href={audioUrl}
                  download="hindi-dubbed.wav"
                  className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold"
                >
                  Download WAV
                </a>
              </div>
              <audio ref={audioRef} controls src={audioUrl} className="w-full" />
            </div>
          )}
        </section>

        {/* 19 Voice Library Reference */}
        <section className="bg-[#0d1424] border border-slate-800/90 rounded-2xl p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white">
              Voice Library (19 Voices)
            </h3>
            <span className="text-[11px] text-slate-400">
              9 लड़की • 10 लड़का
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {VOICES.map((v) => (
              <span
                key={v.id}
                className="text-[11px] px-2.5 py-1 rounded-full bg-[#070b14] border border-slate-800 text-slate-300"
              >
                {v.name}
              </span>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
