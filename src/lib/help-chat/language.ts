/**
 * ORDER 1287, DO 5: the visitor's language, read in the browser from the question itself.
 *
 * His words, 23 December 2026: "asistentul sa fie in orice limba". The chat answers in the visitor's language
 * when a prepared text exists (English, Norwegian, Romanian, Polish, Lithuanian) and in English with one line
 * saying so otherwise. Nothing is sent anywhere to find out: letters and a few common words decide it.
 */

export const CHAT_LANGS = ["en", "no", "ro", "pl", "lt"] as const;
export type ChatLang = (typeof CHAT_LANGS)[number];
/** "other" is a language we have no prepared texts in (German, Spanish, Bulgarian...). */
export type DetectedLang = ChatLang | "other";

/** Lower case, accents taken off, punctuation as spaces: the form keywords are matched in. */
export function fold(text: string): string {
  return text
    .toLowerCase()
    .replace(/ł/g, "l")
    .replace(/ø/g, "o")
    .replace(/æ/g, "ae")
    .replace(/ß/g, "ss")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9Ѐ-ӿ]+/g, " ")
    .trim();
}

const WORDS: Record<ChatLang | "de" | "es" | "fr" | "it", string[]> = {
  en: ["the", "is", "what", "how", "can", "do", "does", "where", "when", "who", "i", "my", "you", "job", "need", "much", "are", "will", "salary", "apply", "housing", "bring", "family", "start", "weather", "like"],
  no: ["jeg", "er", "hva", "hvordan", "kan", "ikke", "det", "og", "hvor", "lonn", "jobben", "bolig", "soke", "trenger", "har", "med", "meg", "vi", "skal", "hvem", "nar", "familie", "norsk"],
  ro: ["pot", "este", "si", "sunt", "cum", "ce", "unde", "cat", "cand", "daca", "doar", "vorbesc", "salariul", "cazare", "aplic", "aplica", "eu", "am", "nu", "la", "pentru", "familia", "cine", "limba", "trebuie", "vreau", "lucru"],
  pl: ["jest", "czy", "jak", "sie", "nie", "ile", "gdzie", "kiedy", "moge", "jestem", "praca", "pracy", "wynagrodzenie", "zakwaterowanie", "kto", "co", "mam", "mowie", "rodzine", "rodzina", "aplikowac", "potrzebuje"],
  lt: ["ar", "kiek", "kaip", "yra", "galiu", "kur", "kada", "kas", "darbas", "darbo", "atlyginimas", "apgyvendinimas", "kalbu", "seima", "seimos", "man", "reikia", "noriu", "ne", "taip", "kalba"],
  de: ["ich", "ist", "wie", "und", "nicht", "kann", "wo", "wann", "gehalt", "arbeit", "unterkunft", "sprache", "bin", "habe"],
  es: ["que", "como", "puedo", "es", "donde", "cuando", "trabajo", "salario", "alojamiento", "tengo", "hablo", "el", "la", "los"],
  fr: ["je", "est", "comment", "peux", "ou", "quand", "travail", "salaire", "logement", "parle", "suis", "le", "les", "une"],
  it: ["posso", "come", "dove", "quando", "lavoro", "stipendio", "alloggio", "sono", "parlo", "il", "che", "di"],
};

/** Letters that only some of our languages write, before the accents are folded away. */
const LETTERS: Array<[RegExp, keyof typeof WORDS | "other"]> = [
  [/[ăâîșşțţ]/i, "ro"],
  [/[ąćęłńśźż]/i, "pl"],
  [/[ąčęėįšųūž]/i, "lt"],
  [/[æøå]/i, "no"],
  [/[äöüß]/i, "de"],
  [/[ñ¿¡]/i, "es"],
  [/[Ѐ-ӿ]/, "other"],
  [/[Ͱ-Ͽ]/, "other"],
  [/[őű]/i, "other"],
];

export function detectLanguage(text: string): DetectedLang {
  const raw = text.trim();
  if (!raw) return "en";
  const score: Record<string, number> = {};
  for (const [re, lang] of LETTERS) if (re.test(raw)) score[lang] = (score[lang] ?? 0) + 3;
  const words = fold(raw).split(" ").filter(Boolean);
  for (const [lang, list] of Object.entries(WORDS)) {
    for (const w of words) if (list.includes(w)) score[lang] = (score[lang] ?? 0) + 1;
  }
  // Lithuanian and Polish share ą and ę; the letters only one of them writes decide.
  if (/[čėįšųūž]/i.test(raw) && !/[ćłńśź]/i.test(raw)) score.pl = Math.max(0, (score.pl ?? 0) - 3);
  if (/[ćłńśźż]/i.test(raw) && !/[čėįšųū]/i.test(raw)) score.lt = Math.max(0, (score.lt ?? 0) - 3);
  let best: string = "en";
  let top = 0;
  for (const [lang, n] of Object.entries(score)) {
    if (n > top) {
      best = lang;
      top = n;
    }
  }
  if (top === 0) return "en";
  return (CHAT_LANGS as readonly string[]).includes(best) ? (best as ChatLang) : "other";
}
