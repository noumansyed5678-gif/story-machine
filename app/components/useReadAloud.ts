"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

/* ============================================================
   EASY SETTINGS
   ============================================================ */

/** Slower than normal speech, for bedtime. 1 = normal speed. */
const RATE = 0.88;
/** 1 = normal pitch. */
const PITCH = 1;
/** Voices we like best, in order, per language. The first one the device has is used. */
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
    /zariyah|salma|amina|fatima|laila|mariam/i, // female Arabic voices
    /google/i,
    /maged|tarik|hoda|naayf/i,
  ],
};
/** Fallback language tag when a device has no voice for the language. */
const LANG_TAGS: Record<string, string> = { en: "en-US", ar: "ar-SA" };

/* ============================================================ */

export type ReadState = "idle" | "speaking" | "paused";

// The device's voice list, kept in one place so React re-renders when it loads.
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

/** Reads text aloud with the device's built-in voice, in English or Arabic. */
export function useReadAloud(lang: string) {
  // False on the server, true in browsers that can speak.
  const supported = useSyncExternalStore(noSubscribe, () => "speechSynthesis" in window, () => false);
  const loadedVoices = useSyncExternalStore(subscribeVoices, getVoicesKey, () => "");
  const [state, setState] = useState<ReadState>("idle");
  const runRef = useRef(0);

  /** Whether this device has a voice for the current language. */
  const hasVoice = supported && loadedVoices !== "" && voicesFor(lang).length > 0;

  useEffect(() => {
    if (!supported) return;
    return () => window.speechSynthesis.cancel();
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
    [supported, lang],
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

  return { supported, hasVoice, state, speak, pause, resume, stop };
}
