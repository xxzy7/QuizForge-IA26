import type { Question, AnswerOption, GenerationSettings, Difficulty, QuestionType, Language } from '../types';
import { detectLanguage } from './extract';
import { matchLessonQuestion, classifyQuestions, type BloomLevel6 } from './mlApi';

export interface SmartQuestion extends Question {
  bloom?: BloomLevel6;
  bloomConfidence?: number;
  lessonMatchPct?: number;
}

// Deterministic PRNG for reproducible distractors
function mulberry32(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const STOPWORDS = new Set([
  'the','a','an','and','or','but','of','to','in','for','with','on','at','by','from','as','is','are','was','were','be','been','being','have','has','had','do','does','did','will','would','could','should','may','might','can','this','that','these','those','it','its','they','them','their','there','which','who','whom','what','when','where','why','how','all','any','both','each','few','more','most','other','some','such','no','nor','not','only','own','same','so','than','too','very','s','t','if','because','about','into','through','during','before','after','above','below','up','down','out','off','over','under','again','further','then','once','here','he','she','we','you','i','me','my','your','our','his','her',
  'le','la','les','des','une','un','et','de','que','qui','dans','pour','avec','sur','est','sont','ce','cette','nous','vous','il','elle','pas','ne','ou','où','donc','car','mais','aux','du','en','par','se','sa','son','leurs','leur','tout','tous','tres','très','etre','être','avoir','fait','font','aussi','entre','jusqu','puis','ainsi','après','avant',
  'و','في','من','على','إلى','أن','إن','التي','الذي','هذا','هذه','ذلك','تلك','هم','هو','هي','كان','كانت','يكون','تكون','قد','كل','بعض','غير','بين','عن','مع','لا','ما','لم','لن','فيه','فيها','عنه','عنها','له','لها','به','بها','ثم','أو','أي','كل','هؤلاء','هذان','هاتان','كما','حيث','عند','عندما','لكن','بل','قد','كان','يكون','أصبح','أصبحت','ظل','ظلت','صار','صارت',
]);

const VERB_CUES = ['is','are','was','were','be','been','has','have','had','did','does','do','can','will','shall','may','must','represents','describes','consists','contains','includes','produces','forms','creates','causes','leads','results','becomes','lies','exists','occurs','begins','ends','located','found','known','defined','means','refers','called','named','considered','regarded','used','made','composed','built','established','founded','discovered','invented','wrote','born','died','ruled','governed','led','won','lost','defeated','conquered','occupied','settled','migrated','emerged','developed','began','started'];

interface Sentence {
  text: string;
  index: number;
  words: { w: string; lower: string }[];
}

function splitSentences(content: string): Sentence[] {
  const raw = content
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?؟。])\s+(?=[A-Z\u0600-\u06FF\u060C\u061F]|$)/u);
  return raw
    .map((text, index) => {
      const t = text.trim();
      if (t.length < 25) return null;
      const words = t.split(/\s+/).filter(Boolean).map((w) => ({
        w: w.replace(/[.,;:!?؟()"'`«»“”,،]/g, ''),
        lower: w.toLowerCase().replace(/[.,;:!?؟()"'`«»“”,،]/g, ''),
      })).filter((x) => x.lower.length > 1);
      if (words.length < 4) return null;
      return { text: t, index, words };
    })
    .filter((x): x is Sentence => x !== null);
}

function extractKeywords(sentences: Sentence[], topN: number): string[] {
  const freq = new Map<string, number>();
  for (const s of sentences) {
    for (const w of s.words) {
      if (STOPWORDS.has(w.lower) || w.lower.length < 4) continue;
      if (/^\d+$/.test(w.lower)) continue;
      freq.set(w.lower, (freq.get(w.lower) || 0) + 1);
    }
  }
  return [...freq.entries()].sort((a, b) => b[1] - a[1]).slice(0, topN).map((e) => e[0]);
}

function extractDatesAndNumbers(sentences: Sentence[]): { sentence: Sentence; value: string }[] {
  const out: { sentence: Sentence; value: string }[] = [];
  for (const s of sentences) {
    for (const w of s.words) {
      if (/^\d{3,4}$/.test(w.w)) out.push({ sentence: s, value: w.w });
    }
  }
  return out;
}

function pickDifficulty(settings: GenerationSettings, rng: () => number): Difficulty {
  if (settings.difficulty === 'mixed') {
    const r = rng();
    return r < 0.33 ? 'easy' : r < 0.66 ? 'medium' : 'hard';
  }
  return settings.difficulty;
}

function pickType(settings: GenerationSettings, rng: () => number): QuestionType {
  if (settings.type === 'mixed') {
    const r = rng();
    return r < 0.55 ? 'mcq' : r < 0.8 ? 'truefalse' : 'multiselect';
  }
  return settings.type;
}

function shuffle<T>(arr: T[], rng: () => number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function makeId(): string {
  return Math.random().toString(36).slice(2, 10);
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// ─── Question phrase templates per language ────────────────────────────────

interface Templates {
  whoWhat: (term: string, sentence: Sentence) => string;
  whatTerm: (term: string, sentence: Sentence) => string;
  whenQ: (sentence: Sentence, date: string) => string;
  whereQ: (term: string, sentence: Sentence) => string;
  whyQ: (term: string, sentence: Sentence) => string;
  whichDef: (defText: string) => string;
  accordingTo: (sentence: Sentence) => string;
  trueLabel: string; falseLabel: string;
  explainCorrect: (target: string) => string;
  explainTrue: string; explainFalse: string;
  multiSelectPrompt: string;
  multiSelectExpl: string;
  fibExpl: (target: string) => string;
}

const TEMPLATES: Record<Language, Templates> = {
  en: {
    whoWhat: (term, s) => `According to the source, what is associated with "${term}"?`,
    whatTerm: (term, s) => `What does the source say about ${term}?`,
    whenQ: (s, date) => `Which event is associated with the year ${date}, based on the source?`,
    whereQ: (term, s) => `Where is ${term} located or mentioned, according to the source?`,
    whyQ: (term, s) => `Why is ${term} important, according to the source?`,
    whichDef: (defText) => `Which term best fits this description: "${defText}"?`,
    accordingTo: (s) => `Which statement is supported by the following source text?`,
    trueLabel: 'True', falseLabel: 'False',
    explainCorrect: (t) => `The correct answer is "${t}", as stated in the source.`,
    explainTrue: 'The statement is directly supported by the source.',
    explainFalse: 'The statement contradicts the information given in the source.',
    multiSelectPrompt: 'Which of the following are mentioned in the source?',
    multiSelectExpl: 'The selected items are all mentioned in the source material.',
    fibExpl: (t) => `The missing term is "${t}".`,
  },
  fr: {
    whoWhat: (term, s) => `D'après la source, qu'est-ce qui est associé à « ${term} » ?`,
    whatTerm: (term, s) => `Que dit la source à propos de ${term} ?`,
    whenQ: (s, date) => `Quel événement est associé à l'année ${date}, d'après la source ?`,
    whereQ: (term, s) => `Où ${term} est-il situé ou mentionné, selon la source ?`,
    whyQ: (term, s) => `Pourquoi ${term} est-il important, selon la source ?`,
    whichDef: (defText) => `Quel terme correspond le mieux à cette description : « ${defText} » ?`,
    accordingTo: (s) => `Quelle affirmation est soutenue par le texte source suivant ?`,
    trueLabel: 'Vrai', falseLabel: 'Faux',
    explainCorrect: (t) => `La bonne réponse est « ${t} », comme indiqué dans la source.`,
    explainTrue: "L'affirmation est directement soutenue par la source.",
    explainFalse: "L'affirmation contredit les informations de la source.",
    multiSelectPrompt: 'Lesquels des éléments suivants sont mentionnés dans la source ?',
    multiSelectExpl: 'Les éléments sélectionnés sont tous mentionnés dans la source.',
    fibExpl: (t) => `Le terme manquant est « ${t} ».`,
  },
  ar: {
    whoWhat: (term, s) => `وفقًا للمصدر، ما الذي يرتبط بـ«${term}»؟`,
    whatTerm: (term, s) => `ماذا يقول المصدر عن ${term}؟`,
    whenQ: (s, date) => `أي حدث يرتبط بسنة ${date} وفقًا للمصدر؟`,
    whereQ: (term, s) => `أين يقع ${term} أو يُذكر، وفقًا للمصدر؟`,
    whyQ: (term, s) => `لماذا ${term} مهم، وفقًا للمصدر؟`,
    whichDef: (defText) => `أي مصطلح يناسب هذا الوصف: «${defText}»؟`,
    accordingTo: (s) => `أي عبارة التالية مدعومة بنص المصدر؟`,
    trueLabel: 'صحيح', falseLabel: 'خطأ',
    explainCorrect: (t) => `الإجابة الصحيحة هي «${t}» كما ورد في المصدر.`,
    explainTrue: 'العبارة مدعومة مباشرة من المصدر.',
    explainFalse: 'العبارة تخالف المعلومات الواردة في المصدر.',
    multiSelectPrompt: 'أيٌّ مما يلي مذكور في المصدر؟',
    multiSelectExpl: 'العناصر المختارة كلها مذكورة في المصدر.',
    fibExpl: (t) => `المصطلح الناقص هو «${t}».`,
  },
};

// ─── Distractor generation ──────────────────────────────────────────────────

function pickDistractors(
  correct: string,
  pool: string[],
  count: number,
  rng: () => number,
): string[] {
  const correctLower = correct.toLowerCase();
  const filtered = pool.filter((p) => p.toLowerCase() !== correctLower);
  const byLen = [...filtered].sort((a, b) => Math.abs(a.length - correct.length) - Math.abs(b.length - correct.length));
  const picked = shuffle(byLen, rng).slice(0, count);
  const set = new Set<string>([correctLower]);
  const result: string[] = [];
  for (const p of picked) {
    if (set.has(p.toLowerCase())) continue;
    set.add(p.toLowerCase());
    result.push(p);
    if (result.length >= count) break;
  }
  if (result.length < count) {
    for (const p of shuffle(filtered, rng)) {
      if (set.has(p.toLowerCase())) continue;
      set.add(p.toLowerCase());
      result.push(p);
      if (result.length >= count) break;
    }
  }
  return result;
}

// ─── Question builders ──────────────────────────────────────────────────────

function buildTrueFalse(s: Sentence, rng: () => number, lang: Language, templates: Templates): Question {
  const negate = rng() < 0.5;
  let statement = s.text;
  if (negate) statement = insertNegation(statement, lang);
  const correct = !negate;
  const options: AnswerOption[] = [
    { id: makeId(), text: templates.trueLabel, correct },
    { id: makeId(), text: templates.falseLabel, correct: !correct },
  ];
  return {
    id: makeId(),
    text: capitalize(statement),
    options,
    explanation: correct ? templates.explainTrue : templates.explainFalse,
    source: s.text,
    difficulty: 'easy',
    type: 'truefalse',
  };
}

function insertNegation(text: string, lang: Language): string {
  const lower = text.toLowerCase();
  if (lang === 'fr') {
    if (/\best\b/i.test(text)) return text.replace(/\best\b/i, "n'est pas");
    if (/\bsont\b/i.test(text)) return text.replace(/\bsont\b/i, 'ne sont pas');
    if (/\ba\b/i.test(text)) return text.replace(/\ba\b/i, "n'a pas");
    if (/\bont\b/i.test(text)) return text.replace(/\bont\b/i, "n'ont pas");
  }
  if (lang === 'ar') {
    if (/ليس/i.test(text) === false) {
      const m = text.match(/(هو|هي|كان|تكون|يكون)/);
      if (m) return text.replace(m[0], ' ليس ' + m[0]);
    }
    if (/لا/i.test(text) === false && /كل/i.test(text)) return text.replace(/كل/, 'ليس كل');
  }
  if (/\bis\b/i.test(lower)) return text.replace(/\bis\b/i, 'is not');
  if (/\bare\b/i.test(lower)) return text.replace(/\bare\b/i, 'are not');
  if (/\bwas\b/i.test(lower)) return text.replace(/\bwas\b/i, 'was not');
  if (/\bwere\b/i.test(lower)) return text.replace(/\bwere\b/i, 'were not');
  if (/\bcan\b/i.test(lower)) return text.replace(/\bcan\b/i, 'cannot');
  if (/\bwill\b/i.test(lower)) return text.replace(/\bwill\b/i, 'will not');
  if (/\bhas\b/i.test(lower)) return text.replace(/\bhas\b/i, 'has not');
  if (/\bhave\b/i.test(lower)) return text.replace(/\bhave\b/i, 'have not');
  if (lang === 'fr') return "Il n'est pas vrai que " + text.charAt(0).toLowerCase() + text.slice(1);
  if (lang === 'ar') return 'ليس صحيحًا أن ' + text;
  return 'It is not true that ' + text.charAt(0).toLowerCase() + text.slice(1);
}

function buildDefinitionMCQ(
  s: Sentence,
  allKeywords: string[],
  optionsCount: number,
  rng: () => number,
  lang: Language,
  templates: Templates,
): Question | null {
  const defIdx = s.words.findIndex((w) => VERB_CUES.includes(w.lower));
  if (defIdx < 1 || defIdx > 10) return null;
  const subjectWords = s.words.slice(0, defIdx).filter((w) => !STOPWORDS.has(w.lower) && w.lower.length > 2);
  if (subjectWords.length === 0) return null;
  const subject = subjectWords.map((w) => w.w).join(' ');
  const rawDef = s.text.split(/\s+/).slice(defIdx + 1).join(' ');
  const defText = rawDef.replace(/^(a|an|the|le|la|les|un|une)\s+/i, '').replace(/[.,;:]+$/, '');
  if (defText.length < 15) return null;

  const distractors = pickDistractors(subject, allKeywords, optionsCount - 1, rng);
  if (distractors.length < optionsCount - 1) return null;

  const options = shuffle([
    { id: makeId(), text: subject, correct: true },
    ...distractors.map((d) => ({ id: makeId(), text: d, correct: false })),
  ], rng);

  return {
    id: makeId(),
    text: templates.whichDef(defText),
    options,
    explanation: templates.explainCorrect(subject),
    source: s.text,
    difficulty: 'medium',
    type: 'mcq',
  };
}

function buildMCQ(
  s: Sentence,
  keyTerm: string,
  allKeywords: string[],
  optionsCount: number,
  rng: () => number,
  lang: Language,
  templates: Templates,
): Question | null {
  const idx = s.words.findIndex((w) => w.lower === keyTerm);
  if (idx < 0) return null;
  const target = s.words[idx].w;
  if (target.length < 3) return null;

  let questionText: string;
  const isDate = /^\d{3,4}$/.test(target);
  if (isDate) {
    questionText = templates.whenQ(s, target);
  } else if (idx === 0 || (idx <= 2 && !STOPWORDS.has(s.words[0].lower))) {
    questionText = templates.whoWhat(target, s);
  } else if (VERB_CUES.includes(s.words[Math.max(0, idx - 1)].lower)) {
    questionText = templates.whatTerm(target, s);
  } else {
    questionText = templates.whoWhat(target, s);
  }

  const distractors = pickDistractors(target, allKeywords, optionsCount - 1, rng);
  if (distractors.length < optionsCount - 1) return null;

  const options = shuffle([
    { id: makeId(), text: target, correct: true },
    ...distractors.map((d) => ({ id: makeId(), text: d, correct: false })),
  ], rng);

  return {
    id: makeId(),
    text: questionText,
    options,
    explanation: templates.explainCorrect(target),
    source: s.text,
    difficulty: 'medium',
    type: 'mcq',
  };
}

function buildMultiSelect(
  s: Sentence,
  allKeywords: string[],
  optionsCount: number,
  rng: () => number,
  lang: Language,
  templates: Templates,
): Question | null {
  const correctTerms = s.words
    .filter((w) => !STOPWORDS.has(w.lower) && w.lower.length > 3 && !/^\d+$/.test(w.lower))
    .map((w) => w.w)
    .filter((v, i, a) => a.findIndex((x) => x.toLowerCase() === v.toLowerCase()) === i)
    .slice(0, Math.max(2, Math.ceil(optionsCount / 2)));
  if (correctTerms.length < 2) return null;
  const correctLower = new Set(correctTerms.map((c) => c.toLowerCase()));
  const wrongPool = allKeywords.filter((k) => !correctLower.has(k.toLowerCase()));
  const wrongTerms = pickDistractors(correctTerms[0], wrongPool, optionsCount - correctTerms.length, rng);
  if (wrongTerms.length < optionsCount - correctTerms.length) return null;

  const options = shuffle([
    ...correctTerms.map((t) => ({ id: makeId(), text: t, correct: true })),
    ...wrongTerms.map((t) => ({ id: makeId(), text: t, correct: false })),
  ], rng);

  return {
    id: makeId(),
    text: templates.multiSelectPrompt,
    options,
    explanation: templates.multiSelectExpl,
    source: s.text,
    difficulty: 'hard',
    type: 'multiselect',
  };
}

function buildFillBlank(s: Sentence, keyTerm: string, rng: () => number, lang: Language, templates: Templates): Question | null {
  const idx = s.words.findIndex((w) => w.lower === keyTerm);
  if (idx < 0) return null;
  const target = s.words[idx].w;
  if (target.length < 3) return null;
  const re = new RegExp(target.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  const blanked = s.text.replace(re, '_____');
  if (!blanked.includes('_____')) return null;

  const pool = s.words
    .filter((w) => w.lower !== keyTerm && !STOPWORDS.has(w.lower) && w.w.length > 3)
    .map((w) => w.w)
    .filter((v, i, a) => a.findIndex((x) => x.toLowerCase() === v.toLowerCase()) === i);
  if (pool.length < 2) return null;
  const distractors = shuffle(pool, rng).slice(0, 3);
  if (distractors.length < 2) return null;

  const options = shuffle([
    { id: makeId(), text: target, correct: true },
    ...distractors.map((d) => ({ id: makeId(), text: d, correct: false })),
  ], rng);

  return {
    id: makeId(),
    text: capitalize(blanked),
    options,
    explanation: templates.fibExpl(target),
    source: s.text,
    difficulty: 'medium',
    type: 'fillblank',
  };
}

// ─── Validation & Repair ────────────────────────────────────────────────────

function validateQuestion(q: Question, expectedType: QuestionType, expectedOpts: number, lang: Language): boolean {
  if (!q.text || q.text.trim().length < 10) return false;
  if (expectedType !== 'fillblank') {
    if (/_{2,}/.test(q.text)) return false;
    if (/\bblank\b/i.test(q.text)) return false;
  }
  if (expectedType === 'truefalse' && q.options.length !== 2) return false;
  if (expectedType === 'mcq' || expectedType === 'multiselect') {
    if (q.options.length !== expectedOpts) return false;
  }
  if (q.options.length < 2) return false;
  const seen = new Set<string>();
  for (const o of q.options) {
    const k = o.text.trim().toLowerCase();
    if (!k) return false;
    if (seen.has(k)) return false;
    seen.add(k);
  }
  if (expectedType === 'mcq' || expectedType === 'truefalse' || expectedType === 'fillblank') {
    const correctCount = q.options.filter((o) => o.correct).length;
    if (correctCount !== 1) return false;
  } else if (expectedType === 'multiselect') {
    const correctCount = q.options.filter((o) => o.correct).length;
    if (correctCount < 2) return false;
  }
  if (q.source && q.text.trim().toLowerCase() === q.source.trim().toLowerCase()) return false;
  if ((expectedType === 'mcq' || expectedType === 'multiselect') && !/[?؟]$/.test(q.text.trim())) return false;
  return true;
}

function repairQuestion(q: Question, expectedType: QuestionType): Question | null {
  if (expectedType !== 'fillblank') {
    q = { ...q, text: q.text.replace(/_{2,}/g, '').replace(/\s{2,}/g, ' ').trim() };
  }
  if ((expectedType === 'mcq' || expectedType === 'multiselect') && !/[?؟]$/.test(q.text)) {
    q = { ...q, text: q.text.replace(/[.!,]+$/, '') + '?' };
  }
  const seen = new Set<string>();
  const dedup = q.options.filter((o) => {
    const k = o.text.trim().toLowerCase();
    if (seen.has(k) || !k) return false;
    seen.add(k);
    return true;
  });
  if (dedup.length < 2) return null;
  q = { ...q, options: dedup };
  if (expectedType === 'mcq' || expectedType === 'truefalse' || expectedType === 'fillblank') {
    const correctCount = q.options.filter((o) => o.correct).length;
    if (correctCount === 0) {
      q = { ...q, options: q.options.map((o, i) => ({ ...o, correct: i === 0 })) };
    } else if (correctCount > 1) {
      let firstSet = false;
      q = { ...q, options: q.options.map((o) => {
        if (o.correct && !firstSet) { firstSet = true; return o; }
        return { ...o, correct: false };
      }) };
    }
  }
  return q;
}

// ─── Explanation formatter ──────────────────────────────────────────────────

function formatExplanation(question: Question, detail: 'none' | 'brief' | 'detailed', lang: Language): string | undefined {
  if (detail === 'none') return undefined;
  if (!question.explanation) return undefined;
  if (detail === 'brief') return question.explanation;
  const srcSnippet = question.source ? question.source.slice(0, 180) : '';
  const prefix = lang === 'ar' ? 'وفقًا للمصدر' : lang === 'fr' ? 'Selon la source' : 'According to the source';
  return srcSnippet ? `${question.explanation}\n${prefix}: "${srcSnippet}"` : question.explanation;
}

function estimateMaxQuestions(sentences: Sentence[]): number {
  return Math.min(60, Math.max(3, Math.floor(sentences.length / 2)));
}

export function estimateQuestionCapacity(content: string): number {
  return estimateMaxQuestions(splitSentences(content));
}

// ─── Base candidate generator ───────────────────────────────────────────────

function buildBaseCandidateQuestions(
  content: string,
  settings: GenerationSettings,
): { questions: Question[]; language: Language; capacity: number } {
  const lang: Language = settings.language === 'auto' ? detectLanguage(content) : settings.language;
  const templates = TEMPLATES[lang];
  const sentences = splitSentences(content);
  const capacity = estimateMaxQuestions(sentences);

  const keywords = extractKeywords(sentences, Math.min(80, sentences.length * 3));
  const dates = extractDatesAndNumbers(sentences);
  if (keywords.length < 4 || sentences.length < 3) {
    return { questions: [], language: lang, capacity };
  }

  const seed = Math.floor(Math.random() * 1e9);
  const rng = mulberry32(seed);
  const requested = Math.min(settings.count, capacity * 2);
  const questions: Question[] = [];
  const usedSentences = new Set<number>();
  const usedQuestionTexts = new Set<string>();
  const sentenceOrder = shuffle(sentences, rng);
  const dateSentences = new Set(dates.map((d) => d.sentence.index));

  for (const s of sentenceOrder) {
    if (questions.length >= requested) break;
    if (usedSentences.has(s.index)) continue;

    const type = pickType(settings, rng);
    const difficulty = pickDifficulty(settings, rng);
    const optsCount = settings.optionsCount;

    const localKeywords = s.words.map((w) => w.lower).filter((w) => keywords.includes(w));
    const keyTerm = localKeywords[0] ?? s.words.find((w) => !STOPWORDS.has(w.lower))?.lower;
    if (!keyTerm) continue;

    let q: Question | null = null;
    const maxAttempts = 3;

    for (let attempt = 0; attempt < maxAttempts && !q; attempt++) {
      let candidate: Question | null = null;

      if (type === 'truefalse') {
        candidate = buildTrueFalse(s, rng, lang, templates);
      } else if (type === 'fillblank') {
        candidate = buildFillBlank(s, keyTerm, rng, lang, templates);
      } else if (type === 'multiselect') {
        candidate = buildMultiSelect(s, keywords, optsCount, rng, lang, templates);
      } else {
        if (settings.style === 'definition' || settings.style === 'conceptual') {
          candidate = buildDefinitionMCQ(s, keywords, optsCount, rng, lang, templates) ?? buildMCQ(s, keyTerm, keywords, optsCount, rng, lang, templates);
        } else if (dateSentences.has(s.index) && dates.find((d) => d.sentence.index === s.index)) {
          const date = dates.find((d) => d.sentence.index === s.index)!.value;
          candidate = buildMCQ(s, date, keywords, optsCount, rng, lang, templates) ?? buildMCQ(s, keyTerm, keywords, optsCount, rng, lang, templates);
        } else {
          candidate = buildMCQ(s, keyTerm, keywords, optsCount, rng, lang, templates) ?? buildDefinitionMCQ(s, keywords, optsCount, rng, lang, templates);
        }
      }
      if (!candidate) break;

      const repaired = repairQuestion(candidate, type);
      if (!repaired) break;
      if (!validateQuestion(repaired, type, optsCount, lang)) {
        if (attempt < maxAttempts - 1) continue;
        break;
      }
      q = repaired;
    }

    if (!q) continue;
    const norm = q.text.toLowerCase().replace(/[^a-z\u0600-\u06ffàâçéèêëîïôûùü0-9 ]/g, '').trim();
    if (usedQuestionTexts.has(norm)) continue;
    usedQuestionTexts.add(norm);
    usedSentences.add(s.index);

    q.difficulty = difficulty;
    q.explanation = formatExplanation(q, settings.explanations, lang);
    if (settings.coverage === 'concepts' && q.source) {
      q.source = q.source.slice(0, 160);
    }
    questions.push(q);
  }

  return { questions: questions.slice(0, settings.count), language: lang, capacity };
}

// ─── Main AI-Curated Generation Entrypoint (Engine 1 + Engine 4 V18) ─────────

export async function generateQuestions(
  content: string,
  settings: GenerationSettings,
  _sourceName?: string,
): Promise<{ questions: SmartQuestion[]; language: Language; capacity: number }> {
  // 1. توليد مرشحين إضافيين لاختيار الأفضل دلالياً
  const candidateSettings: GenerationSettings = {
    ...settings,
    count: Math.min(settings.count * 2, 60),
  };

  const base = buildBaseCandidateQuestions(content, candidateSettings);
  if (base.questions.length === 0) {
    return { questions: [], language: base.language, capacity: base.capacity };
  }

  let curated: SmartQuestion[] = [...base.questions];

  // 2. التصفية الدلالية عبر المحرك 1 (Cross-Encoder V11)
  try {
    const scored = await Promise.all(
      curated.map(async (q) => {
        const lessonContext = (q.source || content.slice(0, 1200)).slice(0, 1200);
        const res = await matchLessonQuestion(lessonContext, q.text);
        return {
          ...q,
          lessonMatchPct: res.match_percentage,
          _matched: res.is_matched,
        };
      }),
    );

    scored.sort((a, b) => (b.lessonMatchPct ?? 0) - (a.lessonMatchPct ?? 0));
    const strictlyMatched = scored.filter((q) => q._matched);
    curated = (strictlyMatched.length >= settings.count ? strictlyMatched : scored)
      .slice(0, settings.count)
      .map(({ _matched, ...rest }) => rest);
  } catch {
    // في حال عدم توفر الخادم مؤقتاً، نكمل بالنسخة المحلية دون توقف
    curated = curated.slice(0, settings.count);
  }

  // 3. التصنيف المعرفي وضبط الصعوبة عبر المحرك 4 (V18 Bloom & Difficulty)
  try {
    const cls = await classifyQuestions(curated.map((q) => q.text));
    curated = curated.map((q, idx) => {
      const item = cls.items[idx];
      if (!item) return q;
      return {
        ...q,
        difficulty: settings.difficulty === 'mixed' ? item.difficulty : q.difficulty,
        bloom: item.bloom,
        bloomConfidence: item.confidence,
      };
    });
  } catch {
    /* fallback safe */
  }

  return {
    questions: curated,
    language: base.language,
    capacity: base.capacity,
  };
}