"use client";

import { useEffect, useRef, useState } from "react";
import StoryMachineAnimation from "./components/StoryMachineAnimation";
import StorytellerLogo3D from "./components/StorytellerLogo3D";
import { useReadAloud } from "./components/useReadAloud";

type Spark = {
  character: string;
  place: string;
  mood: string;
  firstLine: string;
};

const EMPTY: Spark = { character: "", place: "", mood: "", firstLine: "" };

const MOODS = ["Cozy", "Silly", "Brave", "Dreamy", "Curious", "Calm"];

const SURPRISES: Spark[] = [
  { character: "a hedgehog who collects buttons", place: "a lighthouse", mood: "Cozy", firstLine: "" },
  { character: "a very small dragon", place: "a bakery after closing time", mood: "Silly", firstLine: "" },
  { character: "a girl named Amara", place: "the bottom of the sea", mood: "Curious", firstLine: "" },
  { character: "a sleepy cloud", place: "", mood: "Dreamy", firstLine: "The cloud was too tired to rain." },
  { character: "a robot who is scared of the dark", place: "a space station", mood: "Brave", firstLine: "" },
  { character: "", place: "a treehouse in the snow", mood: "Calm", firstLine: "Nobody knew the owl could sing." },
];

const WAITING_LINES = [
  "Gathering stardust…",
  "Fluffing the pillows…",
  "Asking the moon for ideas…",
  "Tiptoeing past sleeping words…",
];

type Status = "idle" | "writing" | "done" | "error";

export default function Home() {
  const [spark, setSpark] = useState<Spark>(EMPTY);
  const [story, setStory] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState("");
  const [waitingLine, setWaitingLine] = useState(0);
  const storyRef = useRef<HTMLDivElement>(null);
  const voice = useReadAloud();
  const [autoRead, setAutoRead] = useState(true);

  const hasSpark = Object.values(spark).some((v) => v.trim() !== "");
  const writing = status === "writing";

  // Rotate the "please wait" lines until the first words arrive.
  useEffect(() => {
    if (!writing || story) return;
    const id = setInterval(() => setWaitingLine((n) => (n + 1) % WAITING_LINES.length), 1800);
    return () => clearInterval(id);
  }, [writing, story]);

  function update(field: keyof Spark, value: string) {
    setSpark((s) => ({ ...s, [field]: value }));
  }

  function surprise() {
    const options = SURPRISES.filter((s) => s.character !== spark.character);
    setSpark(options[Math.floor(Math.random() * options.length)]);
  }

  async function writeStory() {
    if (!hasSpark || writing) return;
    voice.stop();
    setStory("");
    setError("");
    setWaitingLine(0);
    setStatus("writing");
    setTimeout(() => storyRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);

    try {
      const res = await fetch("/api/story", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(spark),
      });

      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error ?? "The story machine got stuck. Please try again.");
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let text = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        text += decoder.decode(value, { stream: true });
        setStory(text);
      }
      if (!text.trim()) throw new Error("The story came back empty. Please try again.");
      setStatus("done");
      if (autoRead) voice.speak(text);
    } catch (e) {
      setError(
        e instanceof Error && e.message !== "network error"
          ? e.message
          : "The story got lost on the way. Please try again.",
      );
      setStatus("error");
    }
  }

  function startOver() {
    voice.stop();
    setSpark(EMPTY);
    setStory("");
    setError("");
    setStatus("idle");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const [title, ...paragraphs] = story.trim().split(/\n\s*\n/);

  return (
    <>
      <div className="stars" aria-hidden />
      <main className="relative mx-auto w-full max-w-2xl px-5 py-10 sm:py-16">
        <header className="mb-10 text-center">
          <StorytellerLogo3D className="mx-auto -mb-2 w-64 sm:w-80" />
          <h1 className="font-serif text-4xl font-semibold tracking-tight sm:text-5xl">
            The Sleepy Story Machine
          </h1>
          <p className="mt-3 text-lg text-mist">
            Give it a little spark. It writes a bedtime story for you to read aloud.
          </p>
        </header>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            writeStory();
          }}
          className="rounded-3xl border border-white/10 bg-dusk/70 p-6 shadow-2xl shadow-black/30 backdrop-blur sm:p-8"
        >
          <p className="mb-5 text-mist">Fill in one box or all of them.</p>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field
              label="Who is it about?"
              placeholder="a shy little fox"
              value={spark.character}
              onChange={(v) => update("character", v)}
              disabled={writing}
            />
            <Field
              label="Where does it happen?"
              placeholder="a garden on the moon"
              value={spark.place}
              onChange={(v) => update("place", v)}
              disabled={writing}
            />
          </div>

          <fieldset className="mt-5" disabled={writing}>
            <legend className="mb-2 font-semibold">What kind of feeling?</legend>
            <div className="flex flex-wrap gap-2">
              {MOODS.map((m) => {
                const on = spark.mood === m;
                return (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={on}
                    onClick={() => update("mood", on ? "" : m)}
                    className={`rounded-full border px-4 py-2 transition ${
                      on
                        ? "border-glow bg-glow text-night"
                        : "border-white/20 text-moon hover:border-glow/60"
                    }`}
                  >
                    {m}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className="mt-5">
            <Field
              label="A first line (optional)"
              placeholder="Once, on the quietest night of the year…"
              value={spark.firstLine}
              onChange={(v) => update("firstLine", v)}
              disabled={writing}
            />
          </div>

          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <button
              type="submit"
              disabled={!hasSpark || writing}
              className="flex-1 rounded-2xl bg-glow px-6 py-4 text-lg font-bold text-night shadow-lg shadow-glow/20 transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {writing ? "Writing your story…" : "✨ Tell me a story"}
            </button>
            <button
              type="button"
              onClick={surprise}
              disabled={writing}
              className="rounded-2xl border border-white/20 px-6 py-4 font-semibold transition hover:border-glow/60 disabled:opacity-40"
            >
              🎲 Surprise me
            </button>
          </div>

          {voice.supported && (
            <label className="mt-5 flex cursor-pointer items-center gap-3 text-mist">
              <input
                type="checkbox"
                checked={autoRead}
                onChange={(e) => setAutoRead(e.target.checked)}
                className="h-5 w-5 accent-glow"
              />
              🔊 Read each new story aloud when it&apos;s ready
            </label>
          )}
        </form>

        <section ref={storyRef} aria-live="polite" className="scroll-mt-6">
          {writing && !story && (
            <div className="mt-10 flex flex-col items-center gap-2 text-mist">
              <StoryMachineAnimation className="max-w-56" label="Writing your story" />
              <p className="text-lg">{WAITING_LINES[waitingLine]}</p>
            </div>
          )}

          {status === "error" && (
            <div className="mt-10 rounded-2xl border border-rose-300/30 bg-rose-950/40 p-5 text-rose-100" role="alert">
              <p>{error}</p>
              <button onClick={writeStory} className="mt-3 font-semibold text-glow underline">
                Try again
              </button>
            </div>
          )}

          {story && (
            <article className="mt-10 rounded-3xl bg-moon px-6 py-8 text-night shadow-2xl shadow-black/40 sm:px-10 sm:py-10">
              <h2 className="mb-6 text-center font-serif text-3xl font-semibold leading-tight">
                {title}
              </h2>
              {status === "done" && voice.supported && (
                <div className="-mt-2 mb-6 flex flex-wrap justify-center gap-2 font-sans text-base">
                  {voice.state === "idle" && (
                    <button
                      onClick={() => voice.speak(story)}
                      className="rounded-full bg-night px-5 py-2 font-semibold text-moon transition hover:bg-dusk"
                    >
                      🔊 Read it to me
                    </button>
                  )}
                  {voice.state === "speaking" && (
                    <button
                      onClick={voice.pause}
                      className="rounded-full bg-night px-5 py-2 font-semibold text-moon transition hover:bg-dusk"
                    >
                      ⏸ Pause
                    </button>
                  )}
                  {voice.state === "paused" && (
                    <button
                      onClick={voice.resume}
                      className="rounded-full bg-night px-5 py-2 font-semibold text-moon transition hover:bg-dusk"
                    >
                      ▶ Keep reading
                    </button>
                  )}
                  {voice.state !== "idle" && (
                    <button
                      onClick={voice.stop}
                      className="rounded-full border border-night/30 px-5 py-2 font-semibold transition hover:border-night"
                    >
                      ⏹ Stop
                    </button>
                  )}
                </div>
              )}
              <div className={`space-y-5 font-serif text-xl leading-relaxed ${writing ? "cursor" : ""}`}>
                {paragraphs.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>
              {status === "done" && (
                <p className="mt-8 text-center text-2xl" aria-hidden>
                  💤
                </p>
              )}
            </article>
          )}

          {status === "done" && (
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <button
                onClick={writeStory}
                className="flex-1 rounded-2xl bg-glow px-6 py-4 font-bold text-night transition hover:brightness-105"
              >
                Another story, same spark
              </button>
              <button
                onClick={startOver}
                className="flex-1 rounded-2xl border border-white/20 px-6 py-4 font-semibold transition hover:border-glow/60"
              >
                New spark
              </button>
            </div>
          )}
        </section>
      </main>
    </>
  );
}

function Field(props: {
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
}) {
  return (
    <label className="block">
      <span className="mb-2 block font-semibold">{props.label}</span>
      <input
        type="text"
        maxLength={200}
        value={props.value}
        placeholder={props.placeholder}
        onChange={(e) => props.onChange(e.target.value)}
        disabled={props.disabled}
        className="w-full rounded-xl border border-white/15 bg-night/60 px-4 py-3 text-moon placeholder:text-mist/50 outline-none transition focus:border-glow disabled:opacity-60"
      />
    </label>
  );
}
