// All the words on the page, in English and Arabic.

export type Lang = "en" | "ar";

export type Spark = {
  character: string;
  place: string;
  mood: string;
  firstLine: string;
};

// Moods are sent to the story writer in English; only the label changes.
export const MOODS = ["Cozy", "Silly", "Brave", "Dreamy", "Curious", "Calm"] as const;

export const TEXT = {
  en: {
    switchTo: "العربية",
    switchLabel: "اقرأ الصفحة بالعربية",
    title: "The Sleepy Story Machine",
    tagline: "Give it a little spark. It writes a bedtime story for you to read aloud.",
    fillIn: "Fill in one box or all of them.",
    who: "Who is it about?",
    whoHint: "a shy little fox",
    where: "Where does it happen?",
    whereHint: "a garden on the moon",
    feeling: "What kind of feeling?",
    moods: { Cozy: "Cozy", Silly: "Silly", Brave: "Brave", Dreamy: "Dreamy", Curious: "Curious", Calm: "Calm" },
    firstLine: "A first line (optional)",
    firstLineHint: "Once, on the quietest night of the year…",
    tell: "✨ Tell me a story",
    writingButton: "Writing your story…",
    surprise: "🎲 Surprise me",
    autoRead: "🔊 Read each new story aloud when it's ready",
    voiceLoading: "⏳ Getting the voice ready…",
    voiceErrors: {
      voice_busy: "The reading voice is resting. Try again in a minute.",
      voice_failed: "The reading voice got stuck. Please try again.",
    } as Record<string, string>,
    writingLabel: "Writing your story",
    waiting: ["Gathering stardust…", "Fluffing the pillows…", "Asking the moon for ideas…", "Tiptoeing past sleeping words…"],
    tryAgain: "Try again",
    readIt: "🔊 Read it to me",
    pause: "⏸ Pause",
    resume: "▶ Keep reading",
    stop: "⏹ Stop",
    another: "Another story, same spark",
    newSpark: "New spark",
    lost: "The story got lost on the way. Please try again.",
    errors: {} as Record<string, string>,
    surprises: [
      { character: "a hedgehog who collects buttons", place: "a lighthouse", mood: "Cozy", firstLine: "" },
      { character: "a very small dragon", place: "a bakery after closing time", mood: "Silly", firstLine: "" },
      { character: "a girl named Amara", place: "the bottom of the sea", mood: "Curious", firstLine: "" },
      { character: "a sleepy cloud", place: "", mood: "Dreamy", firstLine: "The cloud was too tired to rain." },
      { character: "a robot who is scared of the dark", place: "a space station", mood: "Brave", firstLine: "" },
      { character: "", place: "a treehouse in the snow", mood: "Calm", firstLine: "Nobody knew the owl could sing." },
    ] as Spark[],
  },
  ar: {
    switchTo: "English",
    switchLabel: "Read the page in English",
    title: "آلة الحكايات النعسانة",
    tagline: "أعطِها شرارة صغيرة، فتكتب لك حكاية قبل النوم لتقرأها بصوت عالٍ.",
    fillIn: "املأ خانة واحدة أو كل الخانات.",
    who: "عمّن تدور الحكاية؟",
    whoHint: "ثعلب صغير خجول",
    where: "أين تحدث؟",
    whereHint: "حديقة على سطح القمر",
    feeling: "ما الشعور الذي تريده؟",
    moods: { Cozy: "دافئة", Silly: "مضحكة", Brave: "شجاعة", Dreamy: "حالمة", Curious: "فضولية", Calm: "هادئة" },
    firstLine: "الجملة الأولى (اختياري)",
    firstLineHint: "في أهدأ ليلة من ليالي السنة…",
    tell: "✨ احكِ لي حكاية",
    writingButton: "نكتب حكايتك…",
    surprise: "🎲 فاجئني",
    autoRead: "🔊 اقرأ كل حكاية جديدة بصوت عالٍ عندما تجهز",
    voiceLoading: "⏳ نجهّز الصوت…",
    voiceErrors: {
      voice_busy: "صوت القراءة يستريح. حاول بعد دقيقة.",
      voice_failed: "تعثّر صوت القراءة. حاول مرة أخرى.",
    } as Record<string, string>,
    writingLabel: "نكتب حكايتك",
    waiting: ["نجمع غبار النجوم…", "ننفخ الوسائد…", "نسأل القمر عن فكرة…", "نمشي على أطراف أصابعنا بين الكلمات النائمة…"],
    tryAgain: "حاول مرة أخرى",
    readIt: "🔊 اقرأها لي",
    pause: "⏸ إيقاف مؤقت",
    resume: "▶ تابع القراءة",
    stop: "⏹ توقف",
    another: "حكاية أخرى بنفس الشرارة",
    newSpark: "شرارة جديدة",
    lost: "ضاعت الحكاية في الطريق. حاول مرة أخرى.",
    errors: {
      bad_request: "لم تصل الشرارة. حاول مرة أخرى.",
      no_spark: "أعطِ الآلة شرارة واحدة على الأقل.",
      no_key: "آلة الحكايات ليس لديها مفتاح بعد.",
      bad_key: "مفتاح آلة الحكايات لا يعمل.",
      no_credit: "نفد رصيد آلة الحكايات.",
      rate_limit: "آلة الحكايات تلتقط أنفاسها. حاول بعد دقيقة.",
      busy: "آلة الحكايات مشغولة جدًا الآن. حاول بعد دقيقة.",
      stuck: "علقت آلة الحكايات. حاول مرة أخرى.",
      refusal: "لم تستطع الآلة كتابة حكاية من هذه الشرارة. جرّب شرارة أخرى.",
      empty: "عادت الحكاية فارغة. حاول مرة أخرى.",
    } as Record<string, string>,
    surprises: [
      { character: "قنفذ يجمع الأزرار", place: "منارة على البحر", mood: "Cozy", firstLine: "" },
      { character: "تنين صغير جدًا", place: "مخبز بعد الإغلاق", mood: "Silly", firstLine: "" },
      { character: "فتاة اسمها ليلى", place: "قاع البحر", mood: "Curious", firstLine: "" },
      { character: "غيمة نعسانة", place: "", mood: "Dreamy", firstLine: "كانت الغيمة متعبة جدًا لكي تمطر." },
      { character: "روبوت يخاف من الظلام", place: "محطة فضائية", mood: "Brave", firstLine: "" },
      { character: "جمل صغير", place: "خيمة في الصحراء تحت النجوم", mood: "Calm", firstLine: "لم يعرف أحد أن البومة تستطيع الغناء." },
    ] as Spark[],
  },
};
