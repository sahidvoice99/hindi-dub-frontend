import React, { useState, useMemo, useEffect } from "react";

interface VoiceSlot {
  id: string;
  label: string;
  gender: "female" | "male";
}

const DEFAULT_API_URL = "https://hindi-dub-backend.onrender.com";

const VOICE_SLOTS: VoiceSlot[] = [
  { id: "female_1", label: "लड़की 1", gender: "female" },
  { id: "female_2", label: "लड़की 2", gender: "female" },
  { id: "female_3", label: "लड़की 3", gender: "female" },
  { id: "female_4", label: "लड़की 4", gender: "female" },
  { id: "female_5", label: "लड़की 5", gender: "female" },
  { id: "female_6", label: "लड़की 6", gender: "female" },
  { id: "female_7", label: "लड़की 7", gender: "female" },
  { id: "female_8", label: "लड़की 8", gender: "female" },
  { id: "female_9", label: "लड़की 9", gender: "female" },
  { id: "male_1", label: "लड़का 1", gender: "male" },
  { id: "male_2", label: "लड़का 2", gender: "male" },
  { id: "male_3", label: "लड़का 3", gender: "male" },
  { id: "male_4", label: "लड़का 4", gender: "male" },
  { id: "male_5", label: "लड़का 5", gender: "male" },
  { id: "male_6", label: "लड़का 6", gender: "male" },
  { id: "male_7", label: "लड़का 7", gender: "male" },
  { id: "male_8", label: "लड़का 8", gender: "male" },
  { id: "male_9", label: "लड़का 9", gender: "male" },
  { id: "male_10", label: "लड़का 10", gender: "male" },
];

export default function App() {
  const [apiUrl, setApiUrl] = useState<string>(() => {
    return localStorage.getItem("hindi_dub_api_url") || DEFAULT_API_URL;
  });
  const [backendOnline, setBackendOnline] = useState<boolean | null>(null);

  const [script, setScript] = useState(
    "[लड़की 1]: तुमने मुझसे यह बात पहले क्यों नहीं बताई?\n[लड़का 1]: क्योंकि मैं सही वक़्त का इंतज़ार कर रहा था।"
  );
  const [trimSilence, setTrimSilence] = useState(true);
  const [characterMap, setCharacterMap] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [statusText, setStatusText] = useState<string>("");
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    localStorage.setItem("hindi_dub_api_url", apiUrl);
    const cleanUrl = apiUrl.replace(/\/+$/, "");
    fetch(`${cleanUrl}/health`)
      .then((r) => setBackendOnline(r.ok))
      .catch(() => setBackendOnline(false));
  }, [apiUrl]);

  const detectedCharacters = useMemo(() => {
    const matches = script.match(/\[([^\]]+)\]/g) || [];
    return Array.from(
      new Set(matches.map((m) => m.replace(/[\[\]]/g, "").trim()))
    );
  }, [script]);

  const resolveVoiceId = (charName: string, index: number): string => {
    const mapped = characterMap[charName];
    if (mapped) return mapped;

    const exactSlot = VOICE_SLOTS.find((s) => s.label === charName);
    if (exactSlot) return exactSlot.id;

    return VOICE_SLOTS[index % VOICE_SLOTS.length].id;
  };

  const handleGenerate = async () => {
    setLoading(true);
    setError(null);
    setAudioUrl(null);
    setStatusText("स्क्रिप्ट पढ़ी जा रही है...");

    try {
      const cleanUrl = apiUrl.replace(/\/+$/, "");
      const parsedLines = script
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean)
        .map((line, idx) => {
          const bracketMatch = line.match(/^\[([^\]]+)\]\s*[:：]?\s*(.+)$/);
          if (bracketMatch) {
            const spk = bracketMatch[1].trim();
            return {
              speaker: spk,
              text: bracketMatch[2].trim(),
              voiceId: resolveVoiceId(spk, idx),
            };
          }
          const colonMatch = line.match(/^(?:\d+[\.\)]\s*)?([^:：]+)[:：]\s*(.+)$/);
          if (colonMatch) {
            const spk = colonMatch[1].trim();
            return {
              speaker: spk,
              text: colonMatch[2].trim(),
              voiceId: resolveVoiceId(spk, idx),
            };
          }
          const defaultSpk = "लड़की 1";
          return {
            speaker: defaultSpk,
            text: line,
            voiceId: resolveVoiceId(defaultSpk, idx),
          };
        })
        .filter((item) => item.text.length > 0);

      if (parsedLines.length === 0) {
        throw new Error("कृपया स्क्रिप्ट में संवाद लिखें।");
      }

      const clips: Blob[] = [];
      for (let i = 0; i < parsedLines.length; i++) {
        const item = parsedLines[i];
        setStatusText(
          `ऑडियो बन रहा है (${i + 1}/${parsedLines.length}): ${item.speaker}`
        );
        const res = await fetch(`${cleanUrl}/api/tts`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: item.text,
            voiceId: item.voiceId,
            trimSilence,
          }),
        });
        if (!res.ok) {
          throw new Error((await res.text()) || `HTTP ${res.status}`);
        }
        clips.push(await res.blob());
      }

      if (clips.length === 1) {
        setAudioUrl(URL.createObjectURL(clips[0]));
      } else {
        setStatusText("सभी ऑडियो क्लिप्स जोड़े जा रहे हैं...");
        const formData = new FormData();
        clips.forEach((blob, idx) => {
          formData.append("files", blob, `clip_${idx}.wav`);
        });
        const mergeRes = await fetch(`${cleanUrl}/api/merge`, {
          method: "POST",
          body: formData,
        });
        if (!mergeRes.ok) {
          throw new Error((await mergeRes.text()) || "Merge failed");
        }
        setAudioUrl(URL.createObjectURL(await mergeRes.blob()));
      }
    } catch (err: any) {
      setError(err?.message || "ऑडियो जनरेट करने में एरर आया");
    } finally {
      setLoading(false);
      setStatusText("");
    }
  };
    return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100 p-4 md:p-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-800 pb-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-amber-400">
              AI Hindi Voice Dubbing Studio
            </h1>
            <p className="text-xs text-neutral-400 mt-1">
              Multi-Voice Hindi Dubbing & Auto-Trim Studio
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span
              className={`px-3 py-1 text-xs rounded-full border ${
                backendOnline === true
                  ? "bg-emerald-950/60 border-emerald-700/50 text-emerald-300"
                  : backendOnline === false
                  ? "bg-red-950/60 border-red-700/50 text-red-300"
                  : "bg-neutral-900 border-neutral-700 text-neutral-300"
              }`}
            >
              {backendOnline === true
                ? "Sonic-3.5 Online"
                : backendOnline === false
                ? "Backend Offline"
                : "Sonic-3.5 Active"}
            </span>
          </div>
        </header>

        <section className="bg-neutral-900/80 border border-neutral-800 rounded-2xl p-4 space-y-2">
          <label className="block text-xs font-medium text-neutral-400">
            Backend API URL
          </label>
          <input
            type="text"
            value={apiUrl}
            onChange={(e) => setApiUrl(e.target.value)}
            className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3 py-2 text-xs text-neutral-200 focus:outline-none focus:border-amber-500"
          />
        </section>

        <section className="bg-neutral-900/80 border border-neutral-800 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-neutral-200">
              Voice Rack (क्लिक करके स्क्रिप्ट में टैग जोड़ें)
            </h2>
            <span className="text-[11px] text-neutral-400">
              9 Female • 10 Male Slots
            </span>
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2">
            {VOICE_SLOTS.map((slot) => (
              <button
                key={slot.id}
                type="button"
                onClick={() =>
                  setScript((prev) => `${prev}\n[${slot.label}]: `)
                }
                className={`px-3 py-2 rounded-xl text-xs font-medium border text-left transition ${
                  slot.gender === "female"
                    ? "bg-pink-950/30 border-pink-800/50 text-pink-200 hover:bg-pink-900/40"
                    : "bg-sky-950/30 border-sky-800/50 text-sky-200 hover:bg-sky-900/40"
                }`}
              >
                [{slot.label}]
              </button>
            ))}
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <section className="lg:col-span-2 bg-neutral-900/80 border border-neutral-800 rounded-2xl p-4 space-y-4">
            <div className="flex items-center justify-between">
              <label className="text-sm font-semibold text-neutral-200">
                स्क्रिप्ट एडिटर ([किरदार]: संवाद)
              </label>
              <label className="flex items-center gap-2 text-xs text-neutral-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={trimSilence}
                  onChange={(e) => setTrimSilence(e.target.checked)}
                  className="accent-amber-500 rounded"
                />
                Auto Silence Trim
              </label>
            </div>

            <textarea
              rows={11}
              value={script}
              onChange={(e) => setScript(e.target.value)}
              placeholder="[लड़की 1]: यहाँ अपना संवाद लिखें..."
              className="w-full bg-neutral-950 border border-neutral-800 rounded-xl p-3.5 text-sm leading-relaxed text-neutral-100 focus:outline-none focus:border-amber-500"
            />

            <button
              type="button"
              disabled={loading || !script.trim()}
              onClick={handleGenerate}
              className="w-full py-3.5 rounded-xl font-semibold text-sm bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-neutral-950 transition shadow-lg shadow-amber-500/10"
            >
              {loading
                ? statusText || "डबिंग ऑडियो बन रहा है..."
                : "Generate Final Dubbed Audio"}
            </button>
          </section>

          <aside className="bg-neutral-900/80 border border-neutral-800 rounded-2xl p-4 space-y-4">
            <h2 className="text-sm font-semibold text-neutral-200 border-b border-neutral-800 pb-2">
              कैरेक्टर वॉइस मैपिंग
            </h2>
            {detectedCharacters.length === 0 ? (
              <p className="text-xs text-neutral-500">
                स्क्रिप्ट में [लड़का 1] या [लड़की 1] लिखते ही यहाँ किरदार दिखेंगे।
              </p>
            ) : (
              <div className="space-y-3">
                {detectedCharacters.map((charName) => (
                  <div key={charName} className="space-y-1">
                    <span className="text-xs font-medium text-amber-300">
                      [{charName}]
                    </span>
                    <select
                      value={characterMap[charName] || ""}
                      onChange={(e) =>
                        setCharacterMap((prev) => ({
                          ...prev,
                          [charName]: e.target.value,
                        }))
                      }
                      className="w-full bg-neutral-950 border border-neutral-800 rounded-lg px-2.5 py-2 text-xs text-neutral-200"
                    >
                      <option value="">Auto Match (डिफ़ॉल्ट आवाज़)</option>
                      {VOICE_SLOTS.map((slot) => (
                        <option key={slot.id} value={slot.id}>
                          {slot.label}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            )}
          </aside>
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-red-950/50 border border-red-800 text-red-300 text-xs">
            {error}
          </div>
        )}

        {audioUrl && (
          <section className="bg-neutral-900/90 border border-emerald-800/60 rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
            <audio controls src={audioUrl} className="w-full sm:flex-1" />
            <a
              href={audioUrl}
              download="hindi-dubbed-audio.wav"
              className="w-full sm:w-auto text-center px-5 py-2.5 rounded-xl text-xs font-semibold bg-emerald-500 hover:bg-emerald-400 text-neutral-950 transition"
            >
              Download WAV Audio
            </a>
          </section>
        )}
      </div>
    </div>
  );
}
