"use client";

import { useState, useRef } from "react";
import TextInput from "@/components/TextInput";
import SpeedSlider from "@/components/SpeedSlider";
import AudioPlayer from "@/components/AudioPlayer";

export default function Home() {
  const [text, setText] = useState("");
  const [speed, setSpeed] = useState(1.0);
  const [loading, setLoading] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const prevUrlRef = useRef<string | null>(null);

  async function handleGenerate() {
    if (!text.trim()) return;
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, speed }),
      });

      if (!res.ok) {
        const data = await res.json();
        setError(data.error ?? "Something went wrong");
        return;
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);

      if (prevUrlRef.current) URL.revokeObjectURL(prevUrlRef.current);
      prevUrlRef.current = url;
      setAudioUrl(url);
    } catch {
      setError("Network error — is the dev server running?");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-zinc-950 flex items-start justify-center px-4 py-16">
      <div className="w-full max-w-xl flex flex-col gap-6">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-bold text-white tracking-tight">
            VoiceLabs
          </h1>
          <p className="text-sm text-zinc-500">
            Offline text-to-speech · English &amp; বাংলা
          </p>
        </div>

        <div className="flex flex-col gap-5 rounded-2xl border border-zinc-800 bg-zinc-900 p-6 shadow-xl">
          <TextInput value={text} onChange={setText} disabled={loading} />

          <SpeedSlider value={speed} onChange={setSpeed} disabled={loading} />

          <button
            onClick={handleGenerate}
            disabled={loading || !text.trim()}
            className="flex items-center justify-center gap-2 rounded-xl bg-violet-600 px-6 py-3 text-sm font-semibold text-white hover:bg-violet-500 disabled:opacity-50 disabled:cursor-not-allowed transition"
          >
            {loading ? (
              <>
                <svg
                  className="h-4 w-4 animate-spin"
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                >
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  />
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8v8H4z"
                  />
                </svg>
                Generating…
              </>
            ) : (
              "Generate Speech"
            )}
          </button>

          {error && (
            <p className="rounded-lg bg-red-950 border border-red-800 px-4 py-3 text-sm text-red-400">
              {error}
            </p>
          )}

          <AudioPlayer audioUrl={audioUrl} />
        </div>

        <p className="text-center text-xs text-zinc-600">
          Powered by Piper TTS · Runs fully offline
        </p>
      </div>
    </main>
  );
}
