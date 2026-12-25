// What each kind of letter has to do, and what the card already does for it.
//
// Server-side only by convention, like tones.ts. The interview gives the model
// facts; this tells it which letter they are for. Without it the prompt only
// had the template's name to go on, so it asked "Will you be my Valentine?"
// under a card that already asks it, and wrote "Reasons I Love You" as one
// paragraph into a box that numbers lines.
//
// Keep the "card prints" parts in step with lib/theme/themes.

import type { RelationId } from "@/lib/interview";

export interface Brief {
  /** What the letter is, and what is already on the card around it. */
  letter: string;
  /** Replaces the usual length and paragraph rule. */
  shape?: string;
  /** Extra help for the card's smaller fields. */
  fields?: string;
}

export const BRIEFS: Record<string, Brief> = {
  "valentine-ask": {
    letter:
      "The card asks \"Will you be my Valentine?\" in big letters above this text and has a Yes button under it, so never ask the question yourself. This text is only why it is them.",
    shape: "Length: 25 to 60 words, one or two short paragraphs. It is printed as a quote.",
  },
  "mirror-letter": {
    letter:
      "They have just stood in front of a mirror and read one line about themselves next to their own face. The card prints that line above this text, so do not repeat it. This is what the sender sees when they look at them: one thing, one moment, plainly. Do not explain the mirror, and do not turn it into a lesson about loving yourself.",
    shape: "Length: 40 to 90 words, two or three short paragraphs. The line was the event; this is the quiet part after it.",
    fields:
      "mirrorLine is read in a mirror, straight after the words \"Look at the person holding this phone.\" It must finish that thought about them, as in \"That's who I'm in love with.\" or \"Bas, isi se pyaar hai.\" Four to nine plain words, no emoji. Say nothing romantic unless the answers are. If the answers give nothing for it, write \"That's my favourite person.\" instead of leaving it empty.",
  },
  "crush-confession": {
    letter:
      "The sender has never told them. Say it plainly, once, in simple words. No grand claims about love: this is someone they like, not someone they have been with. Leave them room to say no without losing anything, and do not beg or ask for an answer.",
  },
  "love-letter": {
    letter: "A letter to the person they are already with. Private and unhurried, not a declaration to an audience.",
  },
  anniversary: {
    letter:
      "The card prints the number of years above this text. Write about these two people over that time: what they came through, what changed, what did not. It is a letter between equals, not a speech at a party.",
  },
  "reasons-i-love-you": {
    letter:
      "This is a numbered list, not a letter. The card adds the numbers and prints a closing line of its own underneath.",
    shape:
      "Write one reason per line, with no blank lines, no numbers and no bullets. Split the answers into separate reasons, 4 to 10 of them; if the answers only support four, write four and never invent a habit. Each is a fragment under 14 words, about something they do, and no two start the same way. Mix the sweet ones with the annoying ones.",
  },
  "open-when": {
    letter:
      "The card is a pack of four sealed notes. You are writing only the one marked \"Open when you're sad\". They will open it alone, on a bad day, maybe months from now. Talk to them as they are at that moment: do not cheer them up too fast, do not give advice, do not mention the other notes.",
    shape: "Length: 40 to 90 words, short paragraphs separated by a blank line.",
    fields:
      "Each \"Open when\" field is its own sealed note, read alone at that moment. Write it as a note to them, two to five short sentences, from the matching answer.",
  },
  proposal: {
    letter:
      "This is a marriage proposal. The card shows a Yes button right under it, so the last line must be the question itself, asked in the plainest words the sender would use. Nothing comes after the question.",
  },
  "just-because": {
    letter: "There is no occasion, and that is the point. Keep it light and small. Do not turn it into a big statement.",
    shape: "Length: 30 to 90 words. Short paragraphs separated by a blank line.",
  },
  "birthday-wish": {
    letter:
      "A birthday letter. It is about them, not about birthdays. The wish is printed on its own under the letter, so do not end on a list of wishes.",
  },
  congratulations: {
    letter:
      "They just got good news, and the card already says Congratulations and names it. Skip that and write as the person who saw it coming. No career advice, no \"this is only the beginning\".",
  },
  "sorry-card": {
    letter:
      "The card prints \"I'm So Sorry\" and their name above this text, and the promise and a request to forgive under it. So open with the exact thing the sender did, do not start with the word sorry, and do not ask for forgiveness.",
    shape: "Length: 40 to 110 words. Short paragraphs separated by a blank line.",
    fields: "The promise is one plain thing the sender will do, written as a full sentence they would say.",
  },
  "miss-you": {
    letter:
      "Miss them through one ordinary detail, not through how much it hurts. They may read this at work, so it should make them smile before it makes them sad.",
  },
  "long-distance": {
    letter:
      "The card prints the days left above this text. These two talk often, so do not explain the distance to them; write about the small ways they still share a day.",
  },
  diwali: {
    letter:
      "The card already says Shubh Deepavali. Do not write a greeting about light over darkness. If they are apart this year, let that carry the letter.",
  },
  rakhi: {
    letter:
      "To a brother or sister. The usual register is teasing with the love hidden behind it. Do not make it about protection or duty. The promise is printed on its own under the letter.",
  },
  holi: {
    letter: "Loud, messy and short. Threats of colour and revenge are affection here. The card already says Bura na maano.",
    shape: "Length: 40 to 100 words. Short paragraphs separated by a blank line.",
  },
  eid: {
    letter: "The card already says Eid Mubarak. Warm and homely: the food, the house, the people. Do not explain or preach religion.",
  },
  "karwa-chauth": {
    letter:
      "To their spouse on the night of the fast. The card already names the festival. Write it as two people taking care of each other, never as sacrifice or duty, and go easy on the moon.",
  },
  "whole-city": {
    letter:
      "A Christmas letter, read after a drive through a snowy city whose signs carry private jokes about them. The signs are written separately, so do not repeat their wording. Do not assume either of them is religious.",
    fields:
      "The sign fields are painted on signs in a city: a cinema board, a bakery sign, a bus stop poster, a billboard. Each is a short line only these two would understand, made from the places and the joke in the answers. Use a different idea on each sign. Leave a sign empty rather than repeat one.",
  },
  "from-where-i-stood": {
    letter:
      "A New Year letter, read right after they have looked through three photos from this year with short captions. It is about what the sender saw from their side. Do not list resolutions.",
    fields:
      "The three moments are captions under three photos: split the answer about three moments into one caption each, in the sender's words. If the answer has fewer, leave the rest empty.",
  },
  "new-year": {
    letter:
      "The card already says Happy New Year and prints the year. Look back at the year they really had before looking forward. No resolutions, no \"new year, new you\".",
    fields: "The year is the coming one as four digits, only if the answers name it.",
  },
  "best-friend": {
    letter:
      "To a best friend. Tease first, then one line that is completely serious, and no more than one. The card prints the years of friendship above this text.",
  },
  "friendship-day": {
    letter: "To a friend, on the one day a year it is allowed. Light, quick and rude where the answers are rude.",
    shape: "Length: 40 to 110 words. Short paragraphs separated by a blank line.",
  },
  "thank-you": {
    letter:
      "Say exactly what they did and what it led to. They may not even remember it, so tell it as something the sender has carried. Do not make them feel owed, and do not inflate it.",
  },
  "proud-of-you": {
    letter:
      "The card names what they did. Write about the part nobody saw. The sender is standing beside them, not judging from above, so no \"you have proved yourself\" and no advice.",
  },
  "teachers-day": {
    letter:
      "To a teacher, who may read it years later and may not remember the sender. In Hinglish always \"aap\". Respect shows in how exactly they remember, not in praise like \"guru\" or \"guiding light\".",
  },
  "mothers-day": {
    letter:
      "To their mother. Use the form of address the sender uses; if they do not show one, \"aap\" is safe but \"tum\" is fine after \"Maa\". Notice what she does. Do not call her a goddess, a superhero or selfless.",
  },
  "fathers-day": {
    letter:
      "To their father, who says little and will be embarrassed by a lot of feeling. Keep it plain and a bit dry, so that the one warm line is felt. In Hinglish use \"aap\" unless the sender does not.",
  },
};

/** What the sender picked on the first screen, in terms the model can act on. */
export const RELATION_NOTES: Record<RelationId, string> = {
  partner: "This is for the sender's partner. \"Tum\" or \"tu\", as the answers do.",
  friend: "This is for a friend. \"Tu\" or \"tum\", as the answers do. Teasing is welcome, romance is not.",
  parent: "This is for the sender's mother or father. \"Aap\" unless the answers show otherwise. Nothing romantic.",
  sibling: "This is for the sender's brother or sister. Leg-pulling first, warmth underneath. Nothing romantic.",
  relative: "This is for someone in the family. \"Aap\" for anyone older. Nothing romantic.",
  colleague: "This is for someone from work. Warm and light, nothing intimate, nothing they would mind a manager seeing.",
};
