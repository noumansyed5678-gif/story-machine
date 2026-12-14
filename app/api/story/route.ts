import Anthropic from "@anthropic-ai/sdk";

// The Claude model that writes the stories: fast and very cheap
// (about 0.05¢ per bedtime story). It's reached through OpenRouter,
// which speaks Anthropic's Messages API at this address.
const MODEL = "anthropic/claude-haiku-5.5";
const OPENROUTER_BASE_URL = "https://openrouter.ai/api";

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
  lang?: unknown;
};

// Extra instruction when the reader picks Arabic.
const ARABIC_INSTRUCTION = `Language: write the whole story, title included, in simple Modern Standard Arabic (فصحى بسيطة) that a young child understands when it is read aloud. Add diacritics (تشكيل) only where a word could be misread. Give new characters Arabic names. Keep every other rule: the shape, the length (about 350 to 450 words), the title on its own first line, and the soft goodnight at the end. The first line is only the title itself: never write a label such as «عنوان القصة:» before it.`;

function clean(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.replace(/\s+/g, " ").trim().slice(0, MAX_FIELD_LENGTH);
}

// Every error carries a short code, so the page can show it in the reader's language.
function errorResponse(code: string, message: string, status: number) {
  return Response.json({ error: message, code }, { status });
}

// Turns an API error into a message a reader can act on.
function friendlyError(error: unknown) {
  if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) {
    return errorResponse("bad_key", "The story machine's key didn't work. Check OPENROUTER_API_KEY.", 500);
  }
  if (error instanceof Anthropic.APIError && error.status === 402) {
    return errorResponse("no_credit", "The story machine is out of credit. Add credit at openrouter.ai.", 500);
  }
  if (error instanceof Anthropic.RateLimitError) {
    return errorResponse("rate_limit", "The story machine is catching its breath. Try again in a minute.", 429);
  }
  if (error instanceof Anthropic.APIError && (error.status === 529 || error.status === 503)) {
    return errorResponse("busy", "The story machine is very busy right now. Please try again in a minute.", 503);
  }
  return errorResponse("stuck", "The story machine got stuck. Please try again.", 502);
}

export async function POST(request: Request) {
  let body: Spark;
  try {
    body = await request.json();
  } catch {
    return errorResponse("bad_request", "That spark didn't arrive. Please try again.", 400);
  }

  const character = clean(body.character);
  const place = clean(body.place);
  const mood = clean(body.mood);
  const firstLine = clean(body.firstLine);

  if (!character && !place && !mood && !firstLine) {
    return errorResponse("no_spark", "Give the machine at least one spark.", 400);
  }

  const arabic = body.lang === "ar";

  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    return errorResponse(
      "no_key",
      "The story machine has no key yet. Add OPENROUTER_API_KEY to .env.local and restart the server.",
      500,
    );
  }

  const sparkLines = [
    character && `Character: ${character}`,
    place && `Place: ${place}`,
    mood && `Mood: ${mood}`,
    firstLine && `First line: ${firstLine}`,
  ].filter(Boolean);

  const input =
    `Here is tonight's spark:\n${sparkLines.join("\n")}\n\n` +
    (arabic ? `${ARABIC_INSTRUCTION}\n\n` : "") +
    "Write the bedtime story.";

  // OpenRouter takes its key as a bearer token, not Anthropic's x-api-key header.
  const client = new Anthropic({ baseURL: OPENROUTER_BASE_URL, apiKey: null, authToken: apiKey });

  const stream = client.messages.stream({
    model: MODEL,
    max_tokens: 16000,
    // A short, gentle story doesn't need deep thinking: low effort keeps it quick.
    output_config: { effort: "low" },
    system: SYSTEM_INSTRUCTION,
    messages: [{ role: "user", content: input }],
  });

  // Wait for the first words before answering, so errors (bad key, no credit,
  // busy) reach the reader as a clear message instead of a broken story.
  const events = stream[Symbol.asyncIterator]();
  let firstText = "";
  try {
    for (let next = await events.next(); !next.done; next = await events.next()) {
      const event = next.value;
      if (event.type === "content_block_delta" && event.delta.type === "text_delta" && event.delta.text) {
        firstText = event.delta.text;
        break;
      }
    }
  } catch (error) {
    console.error(`Story request failed: ${(error as Error).message}`);
    return friendlyError(error);
  }

  if (!firstText) {
    const final = await stream.finalMessage().catch(() => null);
    console.error(`Story came back empty (stop_reason: ${final?.stop_reason})`);
    return final?.stop_reason === "refusal"
      ? errorResponse("refusal", "The story machine couldn't write a story from that spark. Try a different one.", 422)
      : errorResponse("empty", "The story came back empty. Please try again.", 422);
  }

  const encoder = new TextEncoder();
  const body$ = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        controller.enqueue(encoder.encode(firstText));
        for (let next = await events.next(); !next.done; next = await events.next()) {
          const event = next.value;
          if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
            controller.enqueue(encoder.encode(event.delta.text));
          }
        }
        controller.close();
      } catch (error) {
        console.error(`Story stream failed: ${(error as Error).message}`);
        controller.error(error);
      }
    },
    cancel() {
      // The reader left: stop generating.
      stream.abort();
    },
  });

  return new Response(body$, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}
