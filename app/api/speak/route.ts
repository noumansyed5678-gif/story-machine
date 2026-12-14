// Turns a story into speech with an online voice, for devices that have no
// built-in voice for the story's language (for example Arabic in Chrome on Windows).
// The key stays on the server; the browser only ever sees the audio.

/* ============================================================
   EASY SETTINGS
   ============================================================ */

/** OpenRouter text-to-speech model. The ":free" version costs nothing. */
const TTS_MODEL = "heygen/heygen-voice-1-turbo:free";
/** One of the model's voices: nadine, tabitha, noelle, meredith, sabrina, elowen, ... */
const TTS_VOICE = "nadine";
/** Longest text we will read, in characters (a bedtime story is about 2,000). */
const MAX_TEXT_LENGTH = 6000;

/* ============================================================ */

const OPENROUTER_SPEECH_URL = "https://openrouter.ai/api/v1/audio/speech";
/** The model sends 16-bit mono PCM at 44.1 kHz; we halve it to save bandwidth. */
const SOURCE_RATE = 44100;
const OUTPUT_RATE = SOURCE_RATE / 2;

// A story takes about 25 seconds to stream.
export const maxDuration = 120;

function errorResponse(code: string, message: string, status: number) {
  return Response.json({ error: message, code }, { status });
}

/** Averages each pair of 16-bit samples: 44.1 kHz in, 22.05 kHz out. */
function halveSampleRate() {
  let leftover = new Uint8Array(0);
  return new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      const bytes = new Uint8Array(leftover.length + chunk.length);
      bytes.set(leftover);
      bytes.set(chunk, leftover.length);
      const usable = bytes.length - (bytes.length % 4); // 4 bytes = 2 samples
      leftover = bytes.slice(usable);
      if (usable === 0) return;

      const input = new DataView(bytes.buffer, 0, usable);
      const out = new Uint8Array(usable / 2);
      const output = new DataView(out.buffer);
      for (let i = 0, o = 0; i < usable; i += 4, o += 2) {
        const avg = (input.getInt16(i, true) + input.getInt16(i + 2, true)) >> 1;
        output.setInt16(o, avg, true);
      }
      controller.enqueue(out);
    },
  });
}

export async function POST(request: Request) {
  let body: { text?: unknown };
  try {
    body = await request.json();
  } catch {
    return errorResponse("bad_request", "That text didn't arrive. Please try again.", 400);
  }

  const text = typeof body.text === "string" ? body.text.trim().slice(0, MAX_TEXT_LENGTH) : "";
  if (!text) return errorResponse("no_text", "There is nothing to read.", 400);

  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) return errorResponse("no_key", "The story machine has no key yet.", 500);

  let upstream: Response;
  try {
    upstream = await fetch(OPENROUTER_SPEECH_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: TTS_MODEL,
        voice: TTS_VOICE,
        input: text,
        response_format: "pcm",
        stream_format: "audio",
      }),
      signal: request.signal,
    });
  } catch (error) {
    console.error(`Speech request failed: ${(error as Error).message}`);
    return errorResponse("voice_failed", "The reading voice couldn't be reached. Please try again.", 502);
  }

  if (!upstream.ok || !upstream.body) {
    const detail = await upstream.text().catch(() => "");
    console.error(`Speech request failed (${upstream.status}): ${detail.slice(0, 300)}`);
    if (upstream.status === 429) {
      return errorResponse("voice_busy", "The reading voice is resting. Try again in a minute.", 429);
    }
    return errorResponse("voice_failed", "The reading voice got stuck. Please try again.", 502);
  }

  return new Response(upstream.body.pipeThrough(halveSampleRate()), {
    headers: {
      "Content-Type": "audio/pcm",
      "X-Sample-Rate": String(OUTPUT_RATE),
      "Cache-Control": "no-store",
    },
  });
}
