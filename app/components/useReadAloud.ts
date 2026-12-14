"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

/* ============================================================
   EASY SETTINGS
   ============================================================ */

/** Slower than normal speech, for bedtime. 1 = normal speed. (Device voices only.) */
const RATE = 0.88;
/** 1 = normal pitch. (Device voices only.) */
const PITCH = 1;
/** Device voices we like best, in order, per language. The first one the device has is used. */
const PREFERRED_VOICES: Record<string, RegExp[]> = {
  en: [
    /natural/i, // Microsoft "Online (Natural)" voices sound the most human
    /google uk english female/i,
    /samantha/i,
    /serena|karen|moira|tessa/i,
    /google us english/i,
    /aria|jenny|libby|sonia|hazel|zira/i, // Microsoft's female voices on Windows
    /female/i,
  ],
  ar: [
    /natural/i, // e.g. "Microsoft Zariyah Online (Natural)"
    /zariyah|salma|amina|fatima|laila|mariam|hoda/i, // female Arabic voices
    /google/i,
  ],
};
/** Language tag used when speaking with a device voice. */
const LANG_TAGS: Record<string, string> = { en: "en-US", ar: "ar-SA" };
/** Seconds of sound to collect before the online voice starts playing. */
const ONLINE_START_BUFFER = 1.5;
/** If the online voice runs low, wait quietly until this many seconds are ready again. */
const ONLINE_REBUFFER = 2.5;

/* ============================================================ */

export type ReadState = "idle" | "loading" | "speaking" | "paused";

// ---------- device voices ----------

let voices: SpeechSynthesisVoice[] = [];
let voicesKey = "";
function refreshVoices() {
  voices = window.speechSynthesis.getVoices();
  voicesKey = voices.map((v) => `${v.name}|${v.lang}`).join(",");
}
function subscribeVoices(onChange: () => void) {
  if (!("speechSynthesis" in window)) return () => {};
  const handler = () => {
    refreshVoices();
    onChange();
  };
  window.speechSynthesis.addEventListener("voiceschanged", handler);
  return () => window.speechSynthesis.removeEventListener("voiceschanged", handler);
}
function getVoicesKey() {
  if (!("speechSynthesis" in window)) return "";
  if (!voicesKey) refreshVoices();
  return voicesKey;
}
function voicesFor(lang: string) {
  return voices.filter((v) => v.lang.toLowerCase().startsWith(lang));
}
function pickVoice(lang: string) {
  const matching = voicesFor(lang);
  for (const pattern of PREFERRED_VOICES[lang] ?? []) {
    const match = matching.find((v) => pattern.test(v.name));
    if (match) return match;
  }
  return matching.find((v) => v.default) ?? matching[0];
}

const noSubscribe = () => () => {};

/**
 * Reads a story aloud. Uses the device's own voice when it has one for the
 * language, and otherwise streams an online voice from /api/speak.
 */
export function useReadAloud(lang: string) {
  const hasSpeechSynthesis = useSyncExternalStore(noSubscribe, () => "speechSynthesis" in window, () => false);
  const hasWebAudio = useSyncExternalStore(noSubscribe, () => "AudioContext" in window, () => false);
  const loadedVoices = useSyncExternalStore(subscribeVoices, getVoicesKey, () => "");

  const [state, setState] = useState<ReadState>("idle");
  const [error, setError] = useState("");
  const runRef = useRef(0);
  const audioRef = useRef<AudioContext | null>(null);
  const freshAudioRef = useRef(false); // primed by a click and not used yet
  const fetchRef = useRef<AbortController | null>(null);
  const modeRef = useRef<"device" | "online">("device");
  const userPausedRef = useRef(false);
  const watchRef = useRef<ReturnType<typeof setInterval> | null>(null);

  /** True when this device has its own voice for the language. */
  const deviceVoice = hasSpeechSynthesis && loadedVoices !== "" && voicesFor(lang).length > 0;
  /** True when stories can be read aloud at all. */
  const supported = deviceVoice || hasWebAudio;

  const stopOnline = useCallback(() => {
    if (watchRef.current) clearInterval(watchRef.current);
    watchRef.current = null;
    fetchRef.current?.abort();
    fetchRef.current = null;
    if (audioRef.current && !freshAudioRef.current) {
      audioRef.current.close().catch(() => {});
      audioRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
      fetchRef.current?.abort();
      if (watchRef.current) clearInterval(watchRef.current);
      audioRef.current?.close().catch(() => {});
    };
  }, []);

  /**
   * Call from a click (e.g. "Tell me a story") so the browser lets the
   * online voice play later, once the story is ready.
   */
  const prime = useCallback(() => {
    if (deviceVoice || !hasWebAudio) return;
    if (!audioRef.current || audioRef.current.state === "closed") {
      audioRef.current = new AudioContext();
      freshAudioRef.current = true;
    }
    audioRef.current.resume().catch(() => {});
  }, [deviceVoice, hasWebAudio]);

  const stop = useCallback(() => {
    runRef.current++;
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    stopOnline();
    setState("idle");
  }, [stopOnline]);

  const speakWithDevice = useCallback(
    (text: string, run: number) => {
      const voice = pickVoice(lang);
      // One utterance per paragraph: some browsers stop long utterances early,
      // and the short pause between paragraphs sounds natural.
      const parts = text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
      parts.forEach((part, i) => {
        const u = new SpeechSynthesisUtterance(part);
        u.rate = RATE;
        u.pitch = PITCH;
        u.lang = voice?.lang ?? LANG_TAGS[lang] ?? lang;
        if (voice) u.voice = voice;
        if (i === parts.length - 1) {
          u.onend = () => {
            if (runRef.current === run) setState("idle");
          };
        }
        u.onerror = () => {
          if (runRef.current === run) setState("idle");
        };
        window.speechSynthesis.speak(u);
      });
      setState("speaking");
    },
    [lang],
  );

  const speakOnline = useCallback(
    async (text: string, run: number) => {
      setState("loading");
      const controller = new AbortController();
      fetchRef.current = controller;
      if (!audioRef.current || audioRef.current.state === "closed") audioRef.current = new AudioContext();
      freshAudioRef.current = false;
      userPausedRef.current = false;
      const ctx = audioRef.current;
      ctx.resume().catch(() => {});

      try {
        const res = await fetch("/api/speak", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text }),
          signal: controller.signal,
        });
        if (!res.ok || !res.body) {
          const data = await res.json().catch(() => null);
          throw new Error(data?.code ?? "voice_failed");
        }

        const rate = Number(res.headers.get("X-Sample-Rate")) || 22050;
        const reader = res.body.getReader();
        let leftover = new Uint8Array(0);
        let nextStart = 0;
        let started = false;
        let pending: Float32Array[] = [];
        let pendingSamples = 0;
        let lastSource: AudioBufferSourceNode | null = null;
        let streamDone = false;
        let waiting = false;

        // The free voice sometimes arrives slower than it plays. When the
        // queued sound runs low, hold still until enough is ready, rather than stutter.
        watchRef.current = setInterval(() => {
          if (!started || userPausedRef.current || runRef.current !== run) return;
          const ahead = nextStart - ctx.currentTime;
          if (waiting && ctx.state === "running") waiting = false; // resumed by the reader
          if (!waiting && !streamDone && ahead < 0.15 && ctx.state === "running") {
            waiting = true;
            ctx.suspend().catch(() => {});
          } else if (waiting && (ahead >= ONLINE_REBUFFER || streamDone)) {
            waiting = false;
            ctx.resume().catch(() => {});
          }
        }, 100);

        // Turns the collected samples into one clip, queued right after the previous one.
        const schedule = () => {
          if (pendingSamples === 0 || runRef.current !== run) return;
          const buffer = ctx.createBuffer(1, pendingSamples, rate);
          const channel = buffer.getChannelData(0);
          let offset = 0;
          for (const part of pending) {
            channel.set(part, offset);
            offset += part.length;
          }
          pending = [];
          pendingSamples = 0;
          const source = ctx.createBufferSource();
          source.buffer = buffer;
          source.connect(ctx.destination);
          nextStart = Math.max(nextStart, ctx.currentTime + 0.05);
          source.start(nextStart);
          nextStart += buffer.duration;
          lastSource = source;
          if (!started) {
            started = true;
            setState((s) => (s === "loading" ? "speaking" : s));
          }
        };

        while (true) {
          const { done, value } = await reader.read();
          if (done || runRef.current !== run) break;
          const bytes = new Uint8Array(leftover.length + value.length);
          bytes.set(leftover);
          bytes.set(value, leftover.length);
          const usable = bytes.length - (bytes.length % 2);
          leftover = bytes.slice(usable);
          const view = new DataView(bytes.buffer, 0, usable);
          const samples = new Float32Array(usable / 2);
          for (let i = 0; i < samples.length; i++) samples[i] = view.getInt16(i * 2, true) / 32768;
          pending.push(samples);
          pendingSamples += samples.length;
          if (pendingSamples >= rate * (started ? 0.25 : ONLINE_START_BUFFER)) schedule();
        }
        if (runRef.current !== run) return;
        streamDone = true;
        schedule();
        const last = lastSource as AudioBufferSourceNode | null;
        if (!last) throw new Error("voice_failed");
        last.onended = () => {
          if (runRef.current === run) {
            stopOnline();
            setState("idle");
          }
        };
      } catch (e) {
        if (runRef.current !== run || controller.signal.aborted) return;
        setError(e instanceof Error ? e.message : "voice_failed");
        stopOnline();
        setState("idle");
      }
    },
    [stopOnline],
  );

  const speak = useCallback(
    (text: string) => {
      if (!supported || !text.trim()) return;
      stop();
      setError("");
      const run = runRef.current;
      modeRef.current = deviceVoice ? "device" : "online";
      if (deviceVoice) speakWithDevice(text, run);
      else void speakOnline(text, run);
    },
    [supported, deviceVoice, stop, speakWithDevice, speakOnline],
  );

  const pause = useCallback(() => {
    if (modeRef.current === "device") window.speechSynthesis.pause();
    else {
      userPausedRef.current = true;
      audioRef.current?.suspend().catch(() => {});
    }
    setState("paused");
  }, []);

  const resume = useCallback(() => {
    if (modeRef.current === "device") window.speechSynthesis.resume();
    else {
      userPausedRef.current = false;
      audioRef.current?.resume().catch(() => {});
    }
    setState("speaking");
  }, []);

  return { supported, state, error, speak, prime, pause, resume, stop };
}
