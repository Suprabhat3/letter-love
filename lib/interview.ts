// The memory interview.
//
// A names screen, then three or four small, concrete questions whose answers
// are the raw material the model needs. Shared between the modal that renders
// the questions and the prompt builder that consumes the answers, for the same
// reason as lib/tones.ts. There is nothing secret in a question.
//
// The questions themselves live in lib/interview-questions.ts, one set per
// template: a letter to Papa, an apology and a proposal need different facts,
// and the old per-category sets asked all three "ek pal batao".

import { INTERVIEWS, GENERAL_INTERVIEW } from "@/lib/interview-questions";
import type { Template, TemplateField } from "@/lib/types";

/**
 * What the questions are asked in. It does not decide the language of the
 * letter: that follows whatever the sender writes in.
 */
export const INTERVIEW_LANGS = [
  { id: "hinglish", label: "Hinglish" },
  { id: "english", label: "English" },
] as const;

export type InterviewLang = (typeof INTERVIEW_LANGS)[number]["id"];

export function isInterviewLang(value: unknown): value is InterviewLang {
  return INTERVIEW_LANGS.some((lang) => lang.id === value);
}

export interface QuestionCopy {
  /** The question itself, shown in big type, one per screen. */
  prompt: string;
  /** A nudge under the question for anyone stuck. */
  hint: string;
  /** An answer worth imitating: short, specific, a little funny or a little raw. */
  placeholder: string;
}

export type LocalCopy = Record<InterviewLang, QuestionCopy>;

export interface InterviewQuestion extends LocalCopy {
  /** Stable key for the answer map. Never reuse one for a different question. */
  id: string;
  /**
   * How this answer is labelled when handed to the model. Kept separate from
   * the prompt so a question can be rewritten for humans without changing what
   * the model is told the answer means.
   */
  facet: string;
  /**
   * The card field this answer belongs in, when the card prints it on its own.
   * The letter is then told not to tell the same story twice.
   */
  fills?: string;
}

export interface Interview {
  /** The wording for the recipient's name, per relationship. */
  who: LocalCopy;
  /**
   * Ask who the letter is for. Left out where the template already says it (a
   * letter to Maa, a proposal); elsewhere it decides aap, tum or tu, and
   * whether teasing is welcome.
   */
  asksRelation?: true;
  questions: InterviewQuestion[];
}

/** Long enough for a real memory, short enough to stay a prompt and not a letter. */
export const MAX_ANSWER_CHARS = 300;

export function interviewFor(templateId: string): Interview {
  return INTERVIEWS[templateId] ?? GENERAL_INTERVIEW;
}

// ---------------------------------------------------------------------------
// Who it is for
// ---------------------------------------------------------------------------

export const RELATIONS = [
  { id: "partner", hinglish: "Partner", english: "Partner" },
  { id: "friend", hinglish: "Dost", english: "Friend" },
  { id: "parent", hinglish: "Mummy / Papa", english: "Parent" },
  { id: "sibling", hinglish: "Bhai / Behen", english: "Sibling" },
  { id: "relative", hinglish: "Family", english: "Other family" },
  { id: "colleague", hinglish: "Office wale", english: "Colleague" },
] as const;

export type RelationId = (typeof RELATIONS)[number]["id"];

/** Unknown or missing is a normal answer: the question can be skipped. */
export function readRelation(templateId: string, value: unknown): RelationId | undefined {
  if (!interviewFor(templateId).asksRelation) return undefined;
  return RELATIONS.find((relation) => relation.id === value)?.id;
}

// ---------------------------------------------------------------------------
// Names
// ---------------------------------------------------------------------------

/** Names are short; anything longer is not a name. */
export const MAX_NAME_CHARS = 60;

export interface LetterNames {
  /** What the sender calls the recipient. Fills `recipientName`. */
  to: string;
  /** The sender's own name. Fills `senderName`. */
  from: string;
}

export function pickNames(raw: unknown): LetterNames {
  const source = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const read = (v: unknown) =>
    typeof v === "string" ? v.trim().slice(0, MAX_NAME_CHARS) : "";
  return { to: read(source.to), from: read(source.from) };
}

// ---------------------------------------------------------------------------
// Where the results go on the card
// ---------------------------------------------------------------------------

/** Card fields the interview fills directly from the names screen. */
const NAME_FIELDS = new Set(["recipientName", "senderName"]);

/**
 * Where the streamed letter lands: the first required textarea, falling back
 * to any textarea. `undefined` means this template has no AI letter path.
 */
export function letterFieldFor(template: Template): string | undefined {
  return (
    template.fields.find((f) => f.type === "textarea" && f.required)?.name ??
    template.fields.find((f) => f.type === "textarea")?.name
  );
}

/**
 * Every other field on the card: memory, wish, promise, years and so on.
 * These are filled by the small structured call that runs alongside the
 * stream, so the user is not left typing them by hand afterwards.
 */
export function extraFieldsFor(template: Template): TemplateField[] {
  const letter = letterFieldFor(template);
  return template.fields.filter(
    (f) => !NAME_FIELDS.has(f.name) && f.name !== letter,
  );
}

/**
 * Trim an answer map down to what the prompt builder will accept.
 *
 * Answers arrive over the wire, so the server re-derives the question list from
 * the template id and keeps only ids that actually belong to it. Anything else
 * is a client sending keys we never asked for.
 */
export function pickAnswers(
  questions: InterviewQuestion[],
  raw: unknown,
): Record<string, string> {
  if (!raw || typeof raw !== "object") return {};
  const source = raw as Record<string, unknown>;
  const out: Record<string, string> = {};
  for (const question of questions) {
    const value = source[question.id];
    if (typeof value === "string" && value.trim()) {
      out[question.id] = value.slice(0, MAX_ANSWER_CHARS);
    }
  }
  return out;
}
