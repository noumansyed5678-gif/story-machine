"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

/* ============================================================
   EASY SETTINGS
   ============================================================ */

/** Slower than normal speech, for bedtime. 1 = normal speed. */
const RATE = 0.88;
/** 1 = normal pitch. */
const PITCH = 1;
/** Voices we like best, in order. The first one the device has is used. */
const PREFERRED_VOICES = [
  /natural/i, // Microsoft "Online (Natural)" voices sound the most human
  /google uk english female/i,
  /samantha/i,
  /serena|karen|moira|tessa/i,
  /google us english/i,
  /aria|jenny|libby|sonia|hazel|zira/i, // Microsoft's female voices on Windows
  /female/i,
];

/* ============================================================ */

export type ReadState = "idle" | "speaking" | "paused";

function pickVoice(voices: SpeechSynthesisVoice[]) {
  const english = voices.filter((v) => v.lang.toLowerCase().startsWith("en"));
  for (const pattern of PREFERRED_VOICES) {
    const match = english.find((v) => pattern.test(v.name));
    if (match) return match;
  }
  return english.find((v) => v.default) ?? english[0] ?? voices[0];
}

const noSubscribe = () => () => {};

/** Reads text aloud with the device's built-in voice. */
export function useReadAloud() {
  // False on the server, true in browsers that can speak.
  const supported = useSyncExternalStore(
    noSubscribe,
    () => "speechSynthesis" in window,
    () => false,
  );
  const [state, setState] = useState<ReadState>("idle");
  const voiceRef = useRef<SpeechSynthesisVoice | undefined>(undefined);
  const runRef = useRef(0);

  useEffect(() => {
    if (!supported) return;
    const load = () => {
      voiceRef.current = pickVoice(window.speechSynthesis.getVoices());
    };
    load();
    window.speechSynthesis.addEventListener("voiceschanged", load);
    return () => {
      window.speechSynthesis.removeEventListener("voiceschanged", load);
      window.speechSynthesis.cancel();
    };
  }, [supported]);

  const stop = useCallback(() => {
    if (!supported) return;
    runRef.current++;
    window.speechSynthesis.cancel();
    setState("idle");
  }, [supported]);

  const speak = useCallback(
    (text: string) => {
      if (!supported || !text.trim()) return;
      window.speechSynthesis.cancel();
      const run = ++runRef.current;

      // One utterance per paragraph: some browsers stop long utterances early,
      // and the short pause between paragraphs sounds natural.
      const parts = text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
      parts.forEach((part, i) => {
        const u = new SpeechSynthesisUtterance(part);
        u.rate = RATE;
        u.pitch = PITCH;
        if (voiceRef.current) {
          u.voice = voiceRef.current;
          u.lang = voiceRef.current.lang;
        }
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
    [supported],
  );

  const pause = useCallback(() => {
    if (!supported) return;
    window.speechSynthesis.pause();
    setState("paused");
  }, [supported]);

  const resume = useCallback(() => {
    if (!supported) return;
    window.speechSynthesis.resume();
    setState("speaking");
  }, [supported]);

  return { supported, state, speak, pause, resume, stop };
}
