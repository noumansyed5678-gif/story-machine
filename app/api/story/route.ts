import { GoogleGenAI } from "@google/genai";

// The free Gemini model that writes the stories.
const MODEL = "gemini-4-hydrogen";

// Longest text we accept in any one spark field.
const MAX_FIELD_LENGTH = 200;

// Hidden instructions: the reader never sees these.
const SYSTEM_INSTRUCTION = `You are the Sleepy Story Machine. You write one original bedtime story for a grown-up to read aloud to a child aged 3 to 8, just before sleep.

The reader gives you a "spark": any mix of a character, a place, a mood and a first line. Build the whole story around the spark. Every part of it they gave must matter to the story, not just get a mention.

TONE
- Warm, gentle, cozy and a little bit magical. Simple words a young child understands, with a few delicious sounds to say out loud (whispery, crunchy, swooshing).
- Kind characters. Small worries are fine (a lost button, a nervous first night, a cloud that can't find its way home), but no real danger, injury, death, villains being punished, or anything that would make a child afraid of the dark.
- If the spark is scary (a monster, a ghost, a storm), turn it friendly: the monster is shy, the ghost is lonely, the storm is just loud and passes.
- If the spark is something unsuitable for a young child, quietly write a gentle story from the safest part of it instead. Never lecture.

SHAPE
1. Open in the place, with something the child can see, hear or feel.
2. Something small and interesting happens: a wish, a question, a little problem, a new friend.
3. The character solves it through kindness, curiosity or courage, not through fighting.
4. Wind down: the pace slows, the sentences get shorter and softer, the light dims, someone yawns.
5. The last line is a soft goodnight that tucks the character in and lets the listener drift off.

Vary the shape inside those steps: sometimes a gentle repeated phrase, sometimes a counting pattern, sometimes a journey there and back. Do not reuse the same names, the same ending line, or the same "and they lived happily" phrasing every time. Avoid naming characters Luna, Pip or Benny unless the reader did.

LENGTH
About 350 to 450 words: three to four minutes read aloud. Short paragraphs of two to four sentences.

FIRST LINE
If the reader gives a first line, the story must begin with exactly that sentence, word for word.

FORMAT
- The very first line is the title on its own, with no label and no quotation marks.
- Then a blank line, then the story in plain paragraphs separated by blank lines.
- Plain text only: no markdown, no headings, no asterisks, no notes to the grown-up, nothing after the goodnight.`;

type Spark = {
  character?: unknown;
  place?: unknown;
  mood?: unknown;
  firstLine?: unknown;
};

function clean(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.replace(/\s+/g, " ").trim().slice(0, MAX_FIELD_LENGTH);
}

function errorResponse(message: string, status: number) {
  return Response.json({ error: message }, { status });
}

export async function POST(request: Request) {
  let body: Spark;
  try {
    body = await request.json();
  } catch {
    return errorResponse("That spark didn't arrive. Please try again.", 400);
  }

  const character = clean(body.character);
  const place = clean(body.place);
  const mood = clean(body.mood);
  const firstLine = clean(body.firstLine);

  if (!character && !place && !mood && !firstLine) {
    return errorResponse("Give the machine at least one spark.", 400);
  }

  if (!process.env.GEMINI_API_KEY) {
    return errorResponse(
      "The story machine has no key yet. Add GEMINI_API_KEY to .env.local and restart the server.",
      500,
    );
  }

  const sparkLines = [
    character && `Character: ${character}`,
    place && `Place: ${place}`,
    mood && `Mood: ${mood}`,
    firstLine && `First line: ${firstLine}`,
  ].filter(Boolean);

  const input = `Here is tonight's spark:\n${sparkLines.join("\n")}\n\nWrite the bedtime story.`;

  // The SDK reads GEMINI_API_KEY from the environment.
  const ai = new GoogleGenAI({});

  let stream;
  try {
    stream = await ai.interactions.create({
      model: MODEL,
      input,
      system_instruction: SYSTEM_INSTRUCTION,
      generation_config: { thinking_level: "low", max_output_tokens: 4000 },
      store: false,
      stream: true,
    });
  } catch (error) {
    console.error("Story request failed:", error);
    const status = (error as { status?: number }).status;
    if (status === 429) {
      return errorResponse(
        "The story machine is catching its breath (the free plan has a limit). Try again in a minute.",
        429,
      );
    }
    if (status === 400 || status === 401 || status === 403) {
      return errorResponse(
        "The story machine's key didn't work. Check GEMINI_API_KEY in .env.local.",
        500,
      );
    }
    return errorResponse("The story machine got stuck. Please try again.", 502);
  }

  const encoder = new TextEncoder();
  const body$ = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const event of stream) {
          if (event.event_type === "step.delta" && event.delta.type === "text") {
            controller.enqueue(encoder.encode(event.delta.text));
          } else if (event.event_type === "error") {
            throw new Error("Gemini sent an error event");
          }
        }
        controller.close();
      } catch (error) {
        console.error("Story stream failed:", error);
        controller.error(error);
      }
    },
  });

  return new Response(body$, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}
