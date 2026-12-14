# The Sleepy Story Machine

A grown-up gives it a spark: a character, a place, a mood and/or a first line. It writes an original bedtime story to read aloud to a child aged 3–8.

## Run it

1. Get a free Gemini API key at https://aistudio.google.com/apikey
2. Open `.env.local` and paste it after `GEMINI_API_KEY=`
3. Start the app, then open http://localhost:3000

```
npm install
npm run dev
```

## How it's built

**What:** a bedtime-story machine for parents and carers. The reader fills in any of four boxes: who, where, what feeling, and an optional first line. A **Surprise me** button fills them with a random spark.

**What's inside:** one page with the spark form and the story card. A story is about 350–450 words, three to four minutes read aloud. The hidden instructions in [app/api/story/route.ts](app/api/story/route.ts) tell the model:
- Tone: warm, simple words, small worries but no real danger. Scary sparks turn friendly.
- Shape: the setting, a small wonder or problem, solved through kindness, then a slow wind-down and a soft goodnight.
- Variety: don't reuse names or endings.
- Format: title on the first line, then plain paragraphs.

**How:** a night sky with twinkling stars and a floating moon, and the story on a warm moonlight-coloured card in a storybook font. While the AI writes, a floating star shows sleepy messages ("Fluffing the pillows…"). Then the story appears word by word with a glowing cursor.

**Done:**
- The key lives only in `.env.local`, which `.gitignore` keeps off GitHub. The key is only used on the server, never sent to the browser. `.env.example` shows the format without a key.
- Not added yet: accounts, saving stories, pictures, read-aloud voice, sharing.
- Free-tier note: Google may use free-tier prompts to improve its products, so don't type anything private into the spark boxes.

## Test checklist

- [ ] Three very different sparks give three very different stories.
- [ ] "Another story, same spark" gives a new story, not a copy.
- [ ] A given first line is used word for word.
- [ ] A scary spark ("a monster under the bed") comes out gentle.
- [ ] Someone else can get a story on a phone without help.
