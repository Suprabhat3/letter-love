// What search engines and link previews say about the public pages.
//
// Written by hand, one entry per template, for the words people search with.
// Rules for a new entry:
// - The title fits in about 60 characters and the description in about 155,
//   or Google cuts them off.
// - Say only what the letter really does. `letter` describes the template's
//   theme in lib/theme/themes, so read that first. Don't describe a borrowed
//   opening by hand: the page lists them from lib/scenes.ts.
// - No numbers, ratings or promises we can't show.
//
// Letters themselves never appear here: /share/* is kept out of search in
// app/share/[id]/page.tsx and next.config.ts.

import { interviewFor } from "./interview";
import type { Template } from "./types";

export const SITE_URL = "https://letterlove.fun";

export const HOME_TITLE = "Write an Interactive Letter Online | LetterLove";
export const HOME_DESCRIPTION =
  "Write a letter they open by guiding a paper boat, freeing a jar of butterflies or wiping a train window. Send it as one link on WhatsApp. It's free.";

export interface WritingPrompt {
  ask: string;
  /** An answer worth imitating. */
  example: string;
}

export interface TemplateSeo {
  title: string;
  description: string;
  /** The section under the editor. */
  heading: string;
  /** Who it is for, and when. */
  about: string;
  /** What they see once it's open. The openings come from lib/scenes.ts. */
  letter: string;
  /** Template ids. */
  related: string[];
  /** Only where the interview has no questions for this template. */
  prompts?: WritingPrompt[];
}

const TEMPLATE_SEO: Record<string, TemplateSeo> = {
  // ---- Love ---------------------------------------------------------------

  "valentine-ask": {
    title: "Ask “Will You Be My Valentine?” With a Link | LetterLove",
    description:
      "Ask someone to be your Valentine with a link they open on their phone. Give your reason, and the Yes button grows every time they tap No.",
    heading: "Asking someone to be your Valentine",
    about:
      "For the crush you haven't asked yet, or the partner who would still like to be asked. You write one honest reason it's them, and the card asks the question for you.",
    letter:
      "Then comes the question, your reason, and two buttons. Every time they tap No, the Yes button gets bigger.",
    related: ["mirror-letter", "crush-confession", "love-letter", "proposal"],
  },
  "love-letter": {
    title: "Write a Love Letter Online for Her or Him | LetterLove",
    description:
      "Write a love letter that opens with a scene they play: a paper boat to guide, a rose to hold open, stars to join. Send it as a link on WhatsApp.",
    heading: "A love letter they open by hand",
    about:
      "For a girlfriend, boyfriend, wife or husband, on Valentine's Day or on a plain Tuesday. There is room for the letter, the name only you call them, and one memory you both keep.",
    letter:
      "Then your letter, with the name you call them and the memory you chose set apart from the rest.",
    related: ["mirror-letter", "reasons-i-love-you", "long-distance", "anniversary"],
  },
  anniversary: {
    title: "Anniversary Letter for Husband or Wife | LetterLove",
    description:
      "Write an anniversary letter that puts your years together at the top, then says what those years were really like. Send it as a link they can keep.",
    heading: "An anniversary letter, not just a wish",
    about:
      "For a wedding anniversary, or for the day you two started counting from. A card says happy anniversary. A letter can say what the hard year was like, and why you're glad you stayed.",
    letter:
      "Your number of years comes first, large and on its own. Then your letter appears line by line.",
    related: ["love-letter", "reasons-i-love-you", "karwa-chauth", "just-because"],
  },
  "reasons-i-love-you": {
    title: "Reasons I Love You List for Her or Him | LetterLove",
    description:
      "Write your reasons one per line, and they get them as a numbered list. For a girlfriend, boyfriend, wife or husband. Sent as a private link.",
    heading: "Reasons I love you, one per line",
    about:
      "For when a whole letter feels like too much and three words feel like too little. Small true things work best: how they order for you, the lyric they always get wrong.",
    letter:
      "Then your reasons, as a numbered list. If you add a closing line, it comes after the last one.",
    related: ["love-letter", "anniversary", "just-because", "valentine-ask"],
  },
  "open-when": {
    title: "Open When Letters to Send Online | LetterLove",
    description:
      "Write up to four open when letters in one link: for when they're sad, miss you, can't sleep or need a laugh. Each stays closed until they tap it.",
    heading: "Open when letters, all in one link",
    about:
      "For someone you can't always sit next to: a partner in another city, a friend starting hostel, a sister who moved out. Only the first note is required. Write the others if you have them.",
    letter:
      "Then they get a pack of closed notes: open when you're sad, when you miss me, when you can't sleep, when you need a laugh. They open the one they need and come back to the same link for the rest.",
    related: ["long-distance", "miss-you", "love-letter", "best-friend"],
  },
  proposal: {
    title: "Will You Marry Me? Write a Proposal Letter | LetterLove",
    description:
      "Write a marriage proposal letter in your own words. They read it to the end, then answer on the card itself. Sent as a private link.",
    heading: "A proposal letter they can answer",
    about:
      "For proposing across two cities, or for putting it in writing before you say it on one knee. Write about the ordinary day you knew, then ask the question in the words you would use out loud.",
    letter:
      "Then your letter, line by line. Two buttons wait underneath: Yes, with a ring, and Not yet. When they tap Yes, the ring appears and the card tells them to go and call you.",
    related: ["love-letter", "anniversary", "reasons-i-love-you", "valentine-ask"],
  },
  "crush-confession": {
    title: "Confession Letter to Your Crush | LetterLove",
    description:
      "Tell your crush how you feel in a letter. They unfold a café note, catch it from a train window or open a jar of butterflies before they read it.",
    heading: "Telling your crush, finally",
    about:
      "For the message you keep typing and deleting. A letter lets you say it once, properly, and lets them read it alone instead of answering on the spot.",
    letter:
      "Then your letter. Under it there's a Me too button, for the answer you're hoping for.",
    related: ["valentine-ask", "love-letter", "just-because", "reasons-i-love-you"],
  },
  "mirror-letter": {
    title: "Mirror Letter: A Message Only a Mirror Can Read | LetterLove",
    description:
      "Send a line written backwards. They hold their phone up to a mirror and read it beside their own face. Optional photos stay on their phone.",
    heading: "A letter that needs a mirror",
    about:
      "For anyone who should see what you see when you look at them: a partner, your mother, a friend having a bad month. You write one short line for the mirror, and a few more for after.",
    letter:
      "They stand in front of a mirror and hold the screen up to it. The mirror tells them to look at the person holding the phone, then your line writes itself next to their face. If they like, the phone takes three photos while they read, which only they can see. Then they turn the phone around for the rest of your letter.",
    related: ["love-letter", "valentine-ask", "reasons-i-love-you", "best-friend"],
  },
  "just-because": {
    title: "Just Because Letter, No Occasion Needed | LetterLove",
    description:
      "Send someone a letter for no reason at all. No birthday, no festival, no fight. A few lines to say you thought of them, sent as a link.",
    heading: "A letter with no occasion",
    about:
      "For a partner, a friend, or anyone who crossed your mind today. It can be three lines long. Whatever made you think of them is usually enough to start with.",
    letter:
      "Then your message, under the words “No occasion”. That's the whole letter.",
    related: ["love-letter", "best-friend", "miss-you", "thank-you"],
  },

  // ---- Celebration --------------------------------------------------------

  "birthday-wish": {
    title: "Birthday Letter With Candles to Blow Out | LetterLove",
    description:
      "Write a birthday letter for a friend, partner, sister or brother. They light the candles, blow them out and then read your words. Sent as a link.",
    heading: "A birthday letter with the cake included",
    about:
      "For the friend whose phone will be full of HBDs by noon, and for a partner, a parent, a sister or a brother. Add the age they're turning if they won't mind, and one wish that only fits them.",
    letter:
      "Then your letter, and the wish you made for them. If you add their age, it goes on the cake.",
    related: ["best-friend", "thank-you", "congratulations", "love-letter"],
  },
  congratulations: {
    title: "Congratulations Letter for a Job or Result | LetterLove",
    description:
      "Say congratulations properly. A letter for a new job, an exam result, a wedding or a baby, with their good news at the top. Sent as a link.",
    heading: "Congratulations that sound like you",
    about:
      "For a first job, a cleared exam, a wedding, a new home or a baby. Put the good news in one line, then write about the day you knew they would do it.",
    letter:
      "Then confetti, with their good news at the top. Your letter follows, and after it your wish for what comes next.",
    related: ["proud-of-you", "birthday-wish", "thank-you", "best-friend"],
  },

  // ---- Apology ------------------------------------------------------------

  "sorry-card": {
    title: "Sorry Letter to Girlfriend, Boyfriend or Friend | LetterLove",
    description:
      "Write a sorry letter that says what happened and what you'll do differently. At the end they can tap “Yes, I Forgive You”. Sent as a private link.",
    heading: "A sorry letter that says what happened",
    about:
      "For a girlfriend, a boyfriend, a friend or someone at home, when “sorry yaar” on chat isn't enough. It asks you for two things: what you did, and what you promise to do differently.",
    letter:
      "They read your apology while small raindrops and broken hearts fall behind it. Then they choose. If they forgive you, the rain stops and the hearts are whole again.",
    related: ["miss-you", "love-letter", "best-friend", "thank-you"],
  },

  // ---- Longing ------------------------------------------------------------

  "miss-you": {
    title: "Miss You Letter for Someone Far Away | LetterLove",
    description:
      "Write a miss you letter to a partner, a parent or a friend in another city. Your words type themselves out on a quiet card. Send it as a link.",
    heading: "A letter to say you miss them",
    about:
      "For the friend who moved, the parent you left at the station, the person you keep starting messages to. It doesn't need any news in it. When you think of them is enough.",
    letter:
      "The letter itself is quiet, with cool colours and very little moving. Your words type themselves out, as if you were writing them just then.",
    related: ["long-distance", "open-when", "rakhi", "love-letter"],
  },
  "long-distance": {
    title: "Long Distance Love Letter for Her or Him | LetterLove",
    description:
      "Write a long distance love letter with the days until you meet at the top. For couples in two cities, two countries or two time zones.",
    heading: "A letter for the days in between",
    about:
      "For couples in two cities, two countries or two time zones. It's easiest to write on a hard day. Tell them what you do with the hours when they're asleep.",
    letter:
      "If you know when you'll meet, the number of days comes first, in big type. It stays as you typed it, so it marks the day you wrote. Then your letter types itself out.",
    related: ["miss-you", "open-when", "love-letter", "karwa-chauth"],
  },

  // ---- Festivals ----------------------------------------------------------

  diwali: {
    title: "Diwali Wishes Letter With Diyas and Rangoli | LetterLove",
    description:
      "Send Diwali wishes to family and friends as a letter. They light diyas, write with a phuljhari or release sky lanterns, then read your words.",
    heading: "Diwali wishes that aren't a forward",
    about:
      "By evening every phone has the same forwarded messages. This one has their name on it, your own words, and one wish meant only for them. Write it in Hinglish, in English, or however you talk at home.",
    letter:
      "Then your letter, with the wish you made for them set apart below it.",
    related: ["rakhi", "new-year", "holi", "thank-you"],
  },
  rakhi: {
    title: "Rakhi Letter to a Brother or Sister Far Away | LetterLove",
    description:
      "Write a Raksha Bandhan letter to the bhai or didi you can't be with this year. Add your promise and send it as a link on WhatsApp.",
    heading: "A Rakhi letter for the sibling who lives far away",
    about:
      "The rakhi can go by courier. This is the part that usually never gets written: the fights, the times they covered for you, the promise you're making this year. It works just as well if they're in the next room.",
    letter:
      "Then your words appear line by line on brown paper, with your promise set apart below them.",
    related: ["best-friend", "miss-you", "diwali", "thank-you"],
  },
  holi: {
    title: "Holi Wishes for Friends and Family | LetterLove",
    description:
      "Send Holi wishes with a story in them. Write about the year they emptied the whole bucket on you, and share it as a link full of colour.",
    heading: "Holi wishes with a story in them",
    about:
      "For the people you chase around the terrace every year, and the ones you can't reach this time. Say bura na maano, then tell the story they'd rather you forgot.",
    letter:
      "Then colour bursts around the card, and your message appears with the Holi you remember below it.",
    related: ["friendship-day", "best-friend", "diwali", "birthday-wish"],
  },
  eid: {
    title: "Eid Mubarak Wishes as a Letter | LetterLove",
    description:
      "Write an Eid Mubarak letter for family and friends, near or far. Add one wish that is only for them, and send it as a link on WhatsApp.",
    heading: "An Eid letter for someone you'd rather be hugging",
    about:
      "For family in another city, the friend whose house you always go to after prayers, or the neighbour who sends over sheer khurma. Say Eid Mubarak, then the part only you would say.",
    letter:
      "Then your message appears line by line, and the wish you made for them sits below it on its own.",
    related: ["diwali", "thank-you", "miss-you", "best-friend"],
  },
  "karwa-chauth": {
    title: "Karwa Chauth Wishes for Husband or Wife | LetterLove",
    description:
      "Write a Karwa Chauth letter for your husband or wife, to read while you both wait for the moon. Your words type themselves out. Sent as a link.",
    heading: "A Karwa Chauth letter for the wait",
    about:
      "For the one you fast for, or the one who fasts for you. Most Karwa Chauth wishes are about the moon. This one can be about the two of you: your first one together, or the year you did it on a video call.",
    letter:
      "Then your letter types itself out on a deep red page, with a memory below it if you add one.",
    related: ["anniversary", "love-letter", "reasons-i-love-you", "long-distance"],
  },
  "whole-city": {
    title: "Interactive Christmas Letter to Send Online | LetterLove",
    description:
      "A Christmas letter that starts with a drive. They steer through a dark, snowy city that lights up as they pass, and the signs say what you wrote.",
    heading: "A Christmas letter with a whole city around it",
    about:
      "For a friend, your family or your partner. Besides the letter, you write the signs: the cinema board, the bakery, the bus stop, the big billboard. They're a good place for jokes nobody else would get. You can draw the star they drive, too.",
    letter:
      "Your letter is waiting at the end of the drive.",
    related: ["from-where-i-stood", "new-year", "wish-garden", "thank-you"],
  },
  "from-where-i-stood": {
    title: "New Year Letter With Your Photos | LetterLove",
    description:
      "Put three photos from this year into a New Year letter. They look around a party frozen at midnight until a broken mirror ball shows them each one.",
    heading: "Three photos and a New Year letter",
    about:
      "For someone who was there for your year. Pick three moments, give each one a photo and a short line, and write the letter that goes with them. Anyone with the link can see the photos, so choose ones you'd both be happy with.",
    letter:
      "Once they have found the photos, they read your letter.",
    related: ["new-year", "wish-garden", "whole-city", "best-friend"],
  },
  "wish-garden": {
    title: "New Year Wishes 2027 Link for Friends Group | LetterLove",
    description:
      "Make a New Year garden and share one link with the whole group. Each person plants a flower with a wish, and everyone can watch it fill up.",
    heading: "One garden for the whole group",
    about:
      "For the college group, the family group, the office floor: anyone you'd otherwise send the same New Year message to. You name the garden and write one letter to everybody. They bring the wishes.",
    letter:
      "Each person opens the same link and picks a seed: happiness, love, peace, new beginnings, success or healing. They dig, water it and give it sun until it blooms. They can sign their flower or stay anonymous, and anyone with the link can see it.",
    prompts: [
      { ask: "What does your group call itself?", example: "The 3 a.m. chai committee" },
      { ask: "What did you all get through this year?", example: "Two weddings, one breakup and that trip to Gokarna" },
      { ask: "What should happen in 2027?", example: "All of us in the same city for one weekend" },
    ],
    related: ["from-where-i-stood", "new-year", "friendship-day", "best-friend"],
  },
  "new-year": {
    title: "Happy New Year 2027 Wishes in a Letter | LetterLove",
    description:
      "Write a New Year letter they open with fireworks at midnight, with the first sunrise, or by finishing a bridge you began. Add one wish for their year.",
    heading: "A New Year wish for one person",
    about:
      "For the person you want to wish properly, not in a broadcast list. Write about the year they had, then the one thing you hope this one brings them.",
    letter:
      "Then your letter, with the one wish you made for their year.",
    related: ["from-where-i-stood", "wish-garden", "best-friend", "thank-you"],
  },

  // ---- Friendship ---------------------------------------------------------

  "best-friend": {
    title: "Letter to Your Best Friend | LetterLove",
    description:
      "Write a letter to your best friend and say what you never say out loud. Add your years of friendship and one story you both know by heart.",
    heading: "A letter for the friend who knows everything",
    about:
      "For the one you call first. Best friends get birthday stories and memes, and almost never a letter. This one doesn't need an occasion.",
    letter:
      "If you add how many years it's been, that number comes first. Then your letter, line by line on brown paper, and the story you picked.",
    related: ["friendship-day", "birthday-wish", "thank-you", "just-because"],
  },
  "friendship-day": {
    title: "Friendship Day Letter for Your Friends | LetterLove",
    description:
      "Friendship Day wishes that sound like you. Write a short letter to a friend, add the memory you always bring up, and send it as a link.",
    heading: "A Friendship Day letter that means it",
    about:
      "In India it's the first Sunday of August, and it's the one day nobody finds it odd when you say thank you for putting up with me. Write to one friend at a time. It reads better than a group post.",
    letter:
      "Then your message, on a bright card, with the memory you added below it.",
    related: ["best-friend", "holi", "thank-you", "wish-garden"],
  },

  // ---- Gratitude ----------------------------------------------------------

  "thank-you": {
    title: "Thank You Letter for Someone Who Helped | LetterLove",
    description:
      "Write a thank you letter that names what they did and what it changed for you. For a friend, a mentor or family. Send it as a link.",
    heading: "A thank you letter that says what for",
    about:
      "For the person who stayed up with you, lent you the money, or made the one phone call that mattered. They've probably forgotten it. That's a good reason to write it down.",
    letter:
      "The card itself is plain on purpose. Your words appear line by line, and the moment you remember sits below them.",
    related: ["teachers-day", "proud-of-you", "mothers-day", "best-friend"],
  },
  "proud-of-you": {
    title: "Proud of You Letter for a Friend or Family | LetterLove",
    description:
      "Tell someone you're proud of them, and why. Name what they did, write about the work nobody saw, and leave them one line to keep.",
    heading: "Telling someone you're proud of them",
    about:
      "For an exam, a new job, a recovery, or a year they simply got through. It means the most from someone who saw the hard part, so write about the hard part.",
    letter:
      "What they did is named at the top. Your letter follows, and it ends on the one line you want them to remember.",
    related: ["congratulations", "thank-you", "best-friend", "birthday-wish"],
  },
  "teachers-day": {
    title: "Teacher's Day Letter to a Favourite Teacher | LetterLove",
    description:
      "Write a Teacher's Day letter to the sir or ma'am you still think about. Add the subject and what you remember, and send it as a link.",
    heading: "A letter to the teacher you still quote",
    about:
      "For 5 September, or for any day you catch yourself doing something the way they taught you. It's fine if it has been years. They'll like knowing it lasted.",
    letter:
      "Their name and the subject they taught you are at the top. Your letter appears line by line, with the moment you remember below it.",
    related: ["thank-you", "proud-of-you", "mothers-day", "fathers-day"],
  },
  "mothers-day": {
    title: "Letter to Maa for Mother's Day or Any Day | LetterLove",
    description:
      "Write the letter to your mother you keep meaning to write. Maa, Mummy, Amma or Mum, in the words you use at home. Send it as a link.",
    heading: "A letter to Maa, finally",
    about:
      "For Mother's Day, her birthday, or a Sunday when you're far from home. She won't ask for it. Start with something she does every day that everyone has stopped noticing.",
    letter:
      "Then your words appear slowly, line by line, with the memory you chose below them. There's nothing for her to install.",
    related: ["fathers-day", "thank-you", "miss-you", "birthday-wish"],
  },
  "fathers-day": {
    title: "Letter to Papa for Father's Day or Any Day | LetterLove",
    description:
      "Write a letter to your father and say what the two of you never say out loud. Papa, Baba, Abbu or Dad, in your own words, sent as a link.",
    heading: "A letter to Papa, who says less than he feels",
    about:
      "For Father's Day, his birthday or his retirement. Start from something he did: the ride back from the station, the full tank you never asked for, the fees he never mentioned.",
    letter:
      "The letter is as quiet as he is, with no flowers and very little moving. Your words appear line by line.",
    related: ["mothers-day", "thank-you", "proud-of-you", "miss-you"],
  },
};

/** The guide shown under the editor, or undefined until one is written. */
export function templateGuide(templateId: string): TemplateSeo | undefined {
  return TEMPLATE_SEO[templateId];
}

/** A template added without an entry still gets its own title and description. */
export function templateMeta(template: Template): { title: string; description: string } {
  const entry = TEMPLATE_SEO[template.id];
  if (entry) return { title: entry.title, description: entry.description };
  return {
    title: `${template.name} Letter to Send as a Link | LetterLove`,
    description: `${template.description}. Write it in your own words and send it as a link.`,
  };
}

/**
 * Something to answer when the page is blank. These are the questions the AI
 * interview asks for this template, so there is one set to keep good.
 */
export function writingPrompts(templateId: string): WritingPrompt[] {
  return (
    TEMPLATE_SEO[templateId]?.prompts ??
    interviewFor(templateId)
      .questions.slice(0, 3)
      .map(({ english }) => ({ ask: english.prompt, example: english.placeholder }))
  );
}
