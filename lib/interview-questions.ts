// What the interview asks, one set per template.
//
// Rules the questions are written to, so new ones keep the same quality:
// - Ask for a thing you could film: a habit, a place, a line somebody said.
//   "What do you admire about them?" gets an adjective; "What does she always
//   ask you first on the phone?" gets a letter.
// - The set belongs to the occasion. If a question would work just as well on
//   another template, it is probably the wrong question for this one.
// - Three questions, four at most. Every one is skippable.
// - Both languages are written, not translated. The English one has to work for
//   someone who has never been to India, except where the festival itself is
//   the subject.
//
// `fills` names the card field that prints the answer on its own.

import type { Interview, InterviewQuestion, LocalCopy } from "@/lib/interview";

type Lines = [prompt: string, hint: string, placeholder: string];

const copy = ([prompt, hint, placeholder]: Lines) => ({ prompt, hint, placeholder });

const both = (hinglish: Lines, english: Lines): LocalCopy => ({
  hinglish: copy(hinglish),
  english: copy(english),
});

const ask = (
  id: string,
  facet: string,
  hinglish: Lines,
  english: Lines,
  fills?: string,
): InterviewQuestion => ({ id, facet, fills, ...both(hinglish, english) });

// ---------------------------------------------------------------------------
// The names screen
// ---------------------------------------------------------------------------

const WHO_LOVE = both(
  ["Unka naam ya nickname?", "Jo tum sach mein bulate ho, formal naam nahi", "Aarohi, ya 'Jaan' 🫠"],
  ["What do you call them?", "The name you really use, not the formal one", "Aarohi, or 'Bug'"],
);

const WHO_ANYONE = both(
  ["Unka naam ya nickname?", "Jo tum unhe bulate ho", "Riya, ya Rohan bhai"],
  ["What do you call them?", "Their name, or the nickname that stuck", "Riya, or Sam"],
);

const WHO_FRIEND = both(
  ["Usse kya bulate ho?", "Asli naam chhodo, group wala naam batao", "Kabir, ya 'Professor'"],
  ["What do you call them?", "The name from the group chat counts", "Kabir, or 'Professor'"],
);

const WHO_SIBLING = both(
  ["Unhe kya bulate ho?", "Bhai, Didi, ya ghar ka naam", "Didi, ya 'Chintu'"],
  ["What do you call them?", "Whatever you shout across the house", "Didi, or 'Chintu'"],
);

const WHO_TEACHER = both(
  ["Unhe kya bulate ho?", "Sir, Ma'am, ya jo class mein bulate the", "Sharma Sir"],
  ["What do you call them?", "The way you said it in class", "Mrs. Thomas, or Sharma Sir"],
);

const WHO_MOTHER = both(
  ["Tum unhe kya bulate ho?", "Maa, Mummy, Amma, jo bhi sach mein bolte ho", "Maa"],
  ["What do you call her?", "Mum, Maa, Amma, whatever you really say", "Maa"],
);

const WHO_FATHER = both(
  ["Tum unhe kya bulate ho?", "Papa, Baba, Abbu, jo bhi sach mein bolte ho", "Papa"],
  ["What do you call him?", "Dad, Papa, Baba, whatever you really say", "Papa"],
);

// ---------------------------------------------------------------------------
// The questions
// ---------------------------------------------------------------------------

/** For a template added without its own set. Good enough, never as good. */
export const GENERAL_INTERVIEW: Interview = {
  who: WHO_ANYONE,
  asksRelation: true,
  questions: [
    ask("moment", "A moment the sender remembers with them",
      ["Unke saath ka ek pal jo yaad reh gaya?", "Bada ya chhota, jo pehle dimaag mein aaye", "Baarish mein ek hi chhaate ke neeche ghar tak chale the"],
      ["Which moment with them has stayed with you?", "Big or small, the first one that comes to mind", "Walking home under one umbrella, both of us soaked"]),
    ask("habit", "Something they always do",
      ["Unki ek aadat jo sirf tum notice karte ho?", "Jo unhe khud bhi nahi pata", "Phone rakhne se pehle do baar bye bolti hai"],
      ["What do they do that only you notice?", "Something they don't know about themselves", "She says bye twice before hanging up"]),
    ask("unsaid", "What the sender has never said to them",
      ["Kya baat hai jo ab tak boli nahi?", "Seedha likh do, theek hum kar denge", "Ki unki wajah se woh saal nikal gaya"],
      ["What have you never told them?", "Write it plainly, we'll help with the rest", "That they're the reason I got through that year"]),
  ],
};

export const INTERVIEWS: Record<string, Interview> = {
  // ---- Love ---------------------------------------------------------------

  "valentine-ask": {
    who: WHO_LOVE,
    questions: [
      ask("smallthing", "A small thing about them that the sender likes",
        ["Unki kaunsi chhoti si baat sabse zyada achhi lagti hai?", "Jo unhe khud bhi nahi pata", "Hasne se pehle muh chhupa leti hai"],
        ["What small thing about them gets you every time?", "Something they don't know they do", "She covers her mouth before she laughs"]),
      ask("moment", "When the sender knew they wanted to ask",
        ["Kab laga ki inhi se poochhna hai?", "Ek din, ek scene", "Jab canteen mein apni aakhri fries mujhe de di"],
        ["When did you know you wanted to ask them?", "One day, one scene", "He gave me his last fries and acted like he was full"]),
      ask("plan", "What they would do together that day if the answer is yes",
        ["Haan bol diya, toh us din kya karoge?", "Chhota plan bhi chalega", "Momos, phir lamba wala raasta ghar tak"],
        ["If they say yes, what's the plan for the day?", "A small plan is still a plan", "Dumplings, then the long way home"]),
    ],
  },

  "mirror-letter": {
    who: WHO_ANYONE,
    asksRelation: true,
    questions: [
      ask("mirrorhabit", "What they do or say in front of a mirror",
        ["Sheeshe ke saamne woh kya karte hain?", "Ya apne baare mein kya bolte rehte hain", "Dupatta teen baar theek karti hai, phir bolti hai 'rehne do'"],
        ["What do they do in front of a mirror?", "Or what do they always say about themselves", "Fixes his hair for ages, then puts a cap on"]),
      ask("see", "What the sender sees in them that they don't see",
        ["Tumhe unme kya dikhta hai jo unhe nahi dikhta?", "Ek cheez, aur woh kab dikhti hai", "Jab kisi aur ko samjha rahi hoti hai, tab sabse sundar lagti hai"],
        ["What do you see in them that they can't?", "One thing, and when it shows", "How her face changes when she's explaining something she loves"]),
      ask("moment", "A time the sender was looking at them and they didn't know",
        ["Kab tum unhe dekh rahe the aur unhe pata nahi tha?", "Kahan the, woh kya kar rahe the", "Metro mein khidki ke paas, headphones laga ke so gayi thi"],
        ["When were you looking at them and they had no idea?", "Where you were, what they were doing", "On the train, asleep against the window with her headphones on"]),
      ask("line", "The one line the mirror should say, after 'Look at the person holding this phone.'",
        ["'Is phone ko pakde hue insaan ko dekho.' Ab aage kya likhein?", "Yehi line sheeshe mein dikhegi. Chhoti rakho", "Bas, isi se pyaar hai"],
        ["'Look at the person holding this phone.' What comes next?", "This is the line they'll read in the mirror. Keep it short", "That's who got me through this year"], "mirrorLine"),
    ],
  },

  "crush-confession": {
    who: WHO_LOVE,
    questions: [
      ask("since", "How long the sender has liked them, and whether they ever hinted",
        ["Kab se pasand hai?", "Aur kabhi hint diya, ya bilkul nahi?", "Do semester se. Hint diya tha, samjhi nahi"],
        ["How long have you liked them?", "And did you ever drop a hint?", "Two semesters. I dropped a hint, it flew past him"], "since"),
      ask("notice", "What the sender noticed first",
        ["Sabse pehle kya notice kiya tha?", "Woh chhoti si cheez", "Sabki baat khatam hone deta hai, phir bolta hai"],
        ["What did you notice about them first?", "The small thing, not the obvious one", "He waits for people to finish before he talks"]),
      ask("almost", "A time the sender almost said it",
        ["Kab bolte bolte reh gaye?", "Woh ek baar jab almost bol diya tha", "Farewell ki raat message type kiya, phir delete kar diya"],
        ["When did you almost tell them?", "The one time it was right there", "The night of the farewell. I typed it all, then deleted it"]),
      ask("scared", "What the sender is afraid of",
        ["Bolne se darr kis baat ka hai?", "Yehi line letter ko sach banati hai", "Kahin dosti kharab na ho jaaye"],
        ["What scares you about saying it?", "This is the line that makes it real", "That it gets awkward and I lose a friend"]),
    ],
  },

  "love-letter": {
    who: WHO_LOVE,
    questions: [
      ask("first", "The moment the sender knew this was special",
        ["Pehli baar kab laga ki yeh kuch alag hai?", "Ek pal, ek din, ek chhoti si baat", "Jab woh bina bataye station lene aa gayi thi"],
        ["When did you first feel this one was different?", "A moment, a day, something small", "She turned up at the station to get me without saying a word"], "memory"),
      ask("ordinary", "What they do for the sender on an ordinary day",
        ["Ek aam se din mein woh tumhare liye kya karte hain?", "Bade gesture nahi, roz wali cheez", "Mere ghar aane tak khaana nahi khaata"],
        ["What do they do for you on a completely normal day?", "Not the big gestures, the everyday one", "He won't eat dinner until I'm home"]),
      ask("secret", "A detail only the two of them share",
        ["Ek cheez jo sirf tum dono ko pata hai?", "Inside joke, ek naam, ek jagah", "Har ladai ke baad hum maggi banate hain, chup chaap"],
        ["What do only the two of you know about?", "A joke, a name, a place", "After every fight we make noodles and don't talk about it"]),
      ask("unsaid", "What the sender has never managed to say",
        ["Kaunsi baat kabhi seedhe bol nahi paaye?", "Yahan likh do, thoda awkward hoga, chalega", "Ki uske saath main khud ko zyada pasand karta hoon"],
        ["What have you never managed to say out loud?", "It's fine if it's a bit awkward", "That I like myself more when I'm around her"]),
    ],
  },

  anniversary: {
    who: WHO_LOVE,
    questions: [
      ask("years", "How long they have been together, and how it started",
        ["Kitne saal ho gaye, aur shuru kaise hua tha?", "Number, aur woh pehla scene", "5 saal. Ek shaadi mein mile the, dono khaane ki line mein"],
        ["How many years is it, and how did it start?", "The number, and that first scene", "5 years. We met at a wedding, both in the queue for food"], "years"),
      ask("hard", "A hard stretch they got through together",
        ["Kaunsa mushkil waqt saath mein nikaala?", "Jab laga tha yeh theek nahi hoga", "Meri naukri gayi thi. Usne ghar chalaya aur ek baar nahi jataaya"],
        ["Which hard stretch did you get through together?", "The one that could have gone the other way", "I lost my job. She carried us for months and never once brought it up"]),
      ask("changed", "What has changed between them over the years",
        ["In saalon mein kya badal gaya?", "Tum mein, unme, ya ladaai ke tareeke mein", "Pehle do din baat nahi karte the, ab do ghante"],
        ["What has changed between you since the start?", "In you, in them, or in how you argue", "We used to go quiet for two days. Now it's two hours"]),
      ask("same", "What has stayed exactly the same",
        ["Aur kya aaj tak nahi badla?", "Sabse pyaari line yahin se aati hai", "Mere har bekaar joke pe sabse pehle wohi hasti hai"],
        ["And what hasn't changed at all?", "The best line usually comes from here", "She's still the first to laugh at my worst jokes"]),
    ],
  },

  "reasons-i-love-you": {
    who: WHO_LOVE,
    questions: [
      ask("everyday", "Small everyday habits the sender loves",
        ["Unki roz ki kaunsi aadatein achhi lagti hain?", "Do teen likho, comma laga ke", "Chai pe phoonk maarti hai, gaadi mein galat lyrics gaati hai"],
        ["Which of their everyday habits do you love?", "Write two or three, with commas", "Blows on her tea, sings the wrong lyrics in the car"]),
      ask("care", "How they look after the sender",
        ["Woh tumhara khayal kaise rakhte hain?", "Bina bole jo kar dete hain", "Order karte waqt mera wala bina poochhe add kar deta hai"],
        ["How do they look after you without saying so?", "Again, two or three if you can", "He adds my order without asking, and charges my phone at night"]),
      ask("annoying", "Annoying habits the sender secretly loves",
        ["Kaunsi cheez irritate karti hai, par na ho toh miss karoge?", "Yahi list ko sach banati hai", "Har movie ka ending pehle bata deti hai"],
        ["What annoys you that you'd miss if it stopped?", "This is what makes the list believable", "She tells me the ending of every film"]),
      ask("oneline", "The line that should close the list",
        ["List ki aakhri line kya ho?", "Jo sabke baad likhi jaaye", "Aur sau aur, jo maine likhe hi nahi"],
        ["What should the last line say?", "The one that comes after all the reasons", "And a hundred more I haven't written down"], "message"),
    ],
  },

  "open-when": {
    who: WHO_LOVE,
    questions: [
      ask("sad", "What they need to hear when they are sad",
        ["Jab woh udaas hote hain, unhe kya sunna hota hai?", "Jo tum saamne baith ke bolte", "Ki kal tak yeh itna bada nahi lagega, aur main yahin hoon"],
        ["What do they need to hear when they're sad?", "What you'd say if you were sitting next to them", "That it won't look this big tomorrow, and I'm not going anywhere"], "whenSad"),
      ask("missme", "What they should do when they miss the sender",
        ["Tumhari yaad aaye toh woh kya karein?", "Koi cheez, koi jagah, koi voice note", "Meri hoodie pehno, aur woh wala voice note suno"],
        ["What should they do when they miss you?", "A thing, a place, an old voice note", "Put on my hoodie and play that voice note"], "whenMissMe"),
      ask("sleep", "The memory to tell them when they cannot sleep",
        ["Neend na aaye toh kaunsi baat sunaoge?", "Ek shaant sa din, aaraam se", "Kasol wali raat, light chali gayi thi aur saare taare dikh rahe the"],
        ["What would you tell them if they couldn't sleep?", "A quiet day you both remember", "The night the power went out at the cabin and we could see every star"], "whenCantSleep"),
      ask("laugh", "The story that always makes them laugh",
        ["Kaunse kisse pe woh hasi rok nahi paate?", "Tumhari bezzati wala bhi chalega", "Jab maine waiter ko galti se 'love you' bol diya tha"],
        ["Which story always makes them laugh?", "The one where you look bad is fine", "The time I said 'love you' to a waiter by accident"], "whenNeedLaugh"),
    ],
  },

  proposal: {
    who: WHO_LOVE,
    questions: [
      ask("knew", "The moment the sender knew",
        ["Kab pata chala ki bas, yahi hai?", "Aam sa din ho toh aur achha", "Ek Tuesday, woh gaana gaate hue daal jala rahi thi"],
        ["When did you know it was them?", "An ordinary day is even better", "A Tuesday. She was singing and burning the dal"], "memory"),
      ask("ordinary", "What an ordinary day with them looks like",
        ["Unke saath ek normal din kaisa hota hai?", "Kaun chai banata hai, kaun late karta hai", "Woh alarm band karti hai, main chai banata hoon"],
        ["What does an ordinary day with them look like?", "Who makes the tea, who makes you late", "She turns off the alarm, I make the tea, we're late anyway"]),
      ask("future", "Where the sender sees them in ten years",
        ["Das saal baad tum dono kahan ho?", "Sapna nahi, scene batao", "Chhota ghar, ek kutta, aur AC pe wahi purani ladaai"],
        ["Where are you two in ten years?", "Not the dream, the scene", "A small house, one dog, and the same fight about the thermostat"]),
      ask("nerves", "What is going through the sender's head right before asking",
        ["Abhi, poochhne se pehle, kya chal raha hai?", "Jo sach hai wohi", "Ring teen baar check kar li, haath phir bhi kaanp rahe hain"],
        ["What's going through your head right now?", "Whatever is true", "I've checked for the ring three times and my hands still shake"]),
    ],
  },

  "just-because": {
    who: WHO_ANYONE,
    asksRelation: true,
    questions: [
      ask("trigger", "What made the sender think of them just now",
        ["Abhi unki yaad kis baat pe aayi?", "Gaana, khushboo, koi bekaar sa meme", "Metro mein kisi ne wahi perfume lagaya tha"],
        ["What made you think of them just now?", "A song, a smell, a stupid meme", "Someone on the train was wearing the same perfume"]),
      ask("lately", "Something they did lately that stayed with the sender",
        ["Pichhle dino unki kaunsi baat achhi lagi?", "Jo unhone socha bhi nahi hoga", "Meeting ke beech reply kiya, sirf yeh poochhne ki khaana khaya"],
        ["What did they do lately that stayed with you?", "Something they've already forgotten", "Texted in the middle of a meeting just to ask if I'd eaten"]),
      ask("meantto", "What the sender meant to say but the day got busy",
        ["Kya bolna tha jo busy din mein reh gaya?", "Chhoti si baat hi sahi", "Ki uske saath chup baithna bhi achha lagta hai"],
        ["What did you mean to tell them, but the day got busy?", "Small is fine", "That I like just sitting around with him, not talking"]),
    ],
  },

  // ---- Celebration --------------------------------------------------------

  "birthday-wish": {
    who: WHO_ANYONE,
    asksRelation: true,
    questions: [
      ask("story", "A story about them worth telling on their birthday",
        ["Unka kaunsa kissa birthday pe sunana banta hai?", "Jo sunte hi woh bole 'yeh mat batao'", "Apni hi surprise party mein ek ghanta late aayi thi"],
        ["Which story about them has to come out on their birthday?", "The one they'd beg you not to tell", "She was an hour late to her own surprise party"]),
      ask("year", "The age they are turning, and how their last year went",
        ["Kitne saal ke ho rahe hain, aur pichhla saal kaisa gaya?", "Nayi job, naya sheher, jo bhi hua", "26. Pehli baar ghar se door rahi, aur khud khaana banana seekha"],
        ["How old are they turning, and what was their last year like?", "New job, new city, whatever happened", "26. First year away from home, and she learned to cook"], "age"),
      ask("quality", "Something only they do",
        ["Aisa kya karte hain jo aur koi nahi karta?", "Unki khaas aadat", "Sabke birthday yaad rakhti hai, apna bhool jaati hai"],
        ["What do they do that nobody else you know does?", "The thing that is just them", "Remembers everyone's birthday and forgets her own"]),
      ask("wish", "What the sender wants to happen for them this year",
        ["Is saal unke saath kya hona chahiye?", "Ek cheez, jo sirf unpe fit ho", "Woh Ladakh trip, jo teen saal se plan ho rahi hai"],
        ["What should happen for them this year?", "One thing that only fits them", "That trip they've been planning for three years"], "wish"),
    ],
  },

  congratulations: {
    who: WHO_ANYONE,
    asksRelation: true,
    questions: [
      ask("achievement", "The good news",
        ["Khushkhabri kya hai?", "Ek line mein", "Pehli naukri lag gayi, Bangalore mein"],
        ["What's the good news?", "One line is enough", "First job, and in the city she wanted"], "achievement"),
      ask("knew", "When the sender knew they would do it",
        ["Tumhe kab laga ki yeh kar lenge?", "Koi ek din, koi ek aadat", "Jab woh chalti train mein bhi laptop khol ke baithi thi"],
        ["When did you know they'd do it?", "One day, or one habit that gave it away", "When she opened her laptop on a moving train to finish it"]),
      ask("celebrate", "How this will be celebrated, and how they react to good news",
        ["Ab celebration mein kya hoga?", "Kaun royega, kaun naachega, treat kiski", "Treat uski, aur is baar dhaba nahi chalega"],
        ["How is this getting celebrated?", "Who cries, who dances, who pays", "Dinner is on him, and not the cheap place this time"]),
    ],
  },

  // ---- Apology ------------------------------------------------------------

  "sorry-card": {
    who: WHO_ANYONE,
    asksRelation: true,
    questions: [
      ask("what", "What the sender did",
        ["Hua kya tha?", "Seedhe seedhe. Safaai baad mein", "Maine sabke saamne unki baat kaat di"],
        ["What happened?", "Just what you did, no explaining yet", "I talked over her in front of everyone"]),
      ask("feel", "How the sender thinks it made them feel",
        ["Unhe kaisa laga hoga?", "Sabse mushkil sawaal, sabse zaroori", "Laga hoga ki main unki respect nahi karta"],
        ["How do you think it felt for them?", "The hardest question, and the one that matters", "Like I don't take her seriously"]),
      ask("change", "What the sender will do differently",
        ["Ab kya alag karoge?", "Ek cheez, jo tum sach mein kar sakte ho", "Pehle poora sunuga, phir bolunga"],
        ["What will you do differently?", "One thing you can really keep doing", "Let her finish before I open my mouth"], "promise"),
    ],
  },

  // ---- Longing ------------------------------------------------------------

  "miss-you": {
    who: WHO_ANYONE,
    asksRelation: true,
    questions: [
      ask("when", "When the sender misses them most",
        ["Unki yaad sabse zyada kab aati hai?", "Din ka koi time, koi jagah, koi gaana", "Sunday subah, jab aadat se do cup chai ban jaati hai"],
        ["When do you miss them the most?", "A time of day, a place, a song", "Sunday mornings, when I still make two cups of tea"]),
      ask("lastmet", "The last time they were together",
        ["Aakhri baar mile the toh kya hua tha?", "Jo aakhri baat hui, ya jo reh gayi", "Station pe usne bola 'jaldi aana' aur mud gayi"],
        ["What happened the last time you saw them?", "The last thing said, or the thing left unsaid", "She said 'come back soon' and didn't turn around"], "memory"),
      ask("tell", "What the sender would tell them first if they met today",
        ["Aaj milte toh sabse pehle kya batate?", "Koi bekaar si khabar bhi chalegi", "Ki balcony wale plant mein finally phool aa gaya"],
        ["If you saw them today, what would you tell them first?", "Useless news counts", "That the plant on the balcony finally flowered"]),
    ],
  },

  "long-distance": {
    who: WHO_LOVE,
    questions: [
      ask("apart", "How far apart they are, and how many days until they meet",
        ["Kahan kahan ho, aur agli baar kab milna hai?", "Din pata ho toh number likho", "Main Pune, woh Toronto. 42 din baaki"],
        ["Where are you both, and when do you meet next?", "If you know the days, write the number", "I'm in Pune, she's in Toronto. 42 days to go"], "daysLeft"),
      ask("ritual", "What they still do together from far away",
        ["Door reh ke bhi saath mein kya karte ho?", "Call, movie, ek hi time pe chai", "Call pe saath khaate hain. Uska breakfast, mera dinner"],
        ["What do you still do together, from far away?", "Calls, films, tea at the same time", "We eat on a call. Her breakfast, my dinner"]),
      ask("goodbye", "Their last goodbye",
        ["Aakhri baar bye bolte waqt kya hua tha?", "Airport, station, ya ghar ka gate", "Woh security ke andar jaake bhi haath hila rahi thi"],
        ["What happened at the last goodbye?", "Airport, station, or the front door", "She was still waving from the other side of security"], "memory"),
      ask("firstday", "The first thing the sender will do when they meet",
        ["Milte hi sabse pehle kya karoge?", "Bada plan nahi, pehle das minute", "Kuch nahi. Bas ek hi sofe pe baithna hai"],
        ["What's the first thing you'll do when you meet?", "Not the big plan, the first ten minutes", "Nothing. Just sit on the same sofa"]),
    ],
  },

  // ---- Festivals ----------------------------------------------------------

  diwali: {
    who: WHO_ANYONE,
    asksRelation: true,
    questions: [
      ask("ritual", "What they always do together at Diwali",
        ["Diwali pe tum dono ka pakka scene kya hota hai?", "Rangoli, taash, mithai pe haath saaf karna", "Mehmaan aane se pehle kaju katli khatam kar dete the"],
        ["What do you two always end up doing at Diwali?", "Rangoli, cards, stealing the sweets", "Finishing the kaju katli before the guests arrive"]),
      ask("apart", "Whether they are together or apart this Diwali",
        ["Is baar saath ho ya door?", "Door ho toh yeh letter ka sabse zaroori hissa hai", "Is baar chhutti nahi mili, video call pe hi diya jalaunga"],
        ["Are you together this Diwali, or apart?", "If you're apart, this is the heart of the letter", "No leave this year, so I'm lighting my diya on a video call"]),
      ask("wish", "The sender's wish for them",
        ["Unke liye ek wish, sirf unke hisaab ki?", "Woh wali nahi jo sabko bhejte hain", "Naya ghar jaldi mil jaaye, balcony wala"],
        ["What do you wish for them that only fits them?", "Not the one you'd send to everybody", "That they find the new flat soon, the one with a balcony"], "wish"),
    ],
  },

  rakhi: {
    who: WHO_SIBLING,
    questions: [
      ask("fight", "The childhood fight they both remember",
        ["Bachpan ki sabse yaadgaar ladaai kaunsi thi?", "Kis baat pe, aur jeeta kaun", "Remote ke liye. TV gir gaya, remote phir bhi nahi chhoda"],
        ["Which childhood fight do you both still bring up?", "What it was about, and who won", "The remote. The TV fell over and we still didn't let go"]),
      ask("saved", "A time they covered for the sender",
        ["Kab unhone tumhe bachaya tha?", "Papa se, school se, ya khud se", "Glass maine toda tha, daant usne kha li"],
        ["When did they cover for you?", "From your parents, from school, from yourself", "I broke the window and he said it was him"]),
      ask("now", "How often they talk now, and what the sender misses",
        ["Ab kitni baat hoti hai, aur kya miss karte ho?", "Ek hi ghar mein ho toh woh bhi likho", "Hafte mein ek call. Uska bina knock kiye room mein aana miss karta hoon"],
        ["How often do you talk now, and what do you miss?", "Still in the same house? Say that instead", "One call a week. I miss her walking in without knocking"]),
      ask("promise", "What the sender promises them",
        ["Is saal unse kya vaada?", "Ek, jo sach mein nibha sako", "Raat ke do baje bhi phone uthaunga"],
        ["What will you promise them this year?", "One you can keep", "I'll pick up, even at two in the morning"], "promise"),
    ],
  },

  holi: {
    who: WHO_ANYONE,
    asksRelation: true,
    questions: [
      ask("wildest", "Their wildest Holi together",
        ["Unke saath sabse pagal Holi kaunsi thi?", "Kisne kiske saath kya kiya", "Usne poori balti mere upar daali, phone jeb mein tha"],
        ["Which Holi with them was the wildest?", "Who did what to whom", "He emptied a whole bucket on me with my phone in my pocket"], "memory"),
      ask("catch", "How they behave when the colour comes out",
        ["Unhe rang lagana kitna mushkil hai?", "Chhupte hain, bhaagte hain, ya khud shuru karte hain", "Har saal chhat pe chhupta hai, har saal pakda jaata hai"],
        ["How hard is it to get colour on them?", "Do they hide, run, or start it", "Hides on the roof every year, gets caught every year"]),
      ask("thisyear", "Whether they will play together this year",
        ["Is saal saath kheloge ya door se?", "Aur unse kya badla baaki hai", "Is baar hostel mein hoon. Badla agle saal, byaaj ke saath"],
        ["Are you playing together this year, or from far away?", "And is there any revenge pending", "I'm away this time. Revenge is due next year, with interest"]),
    ],
  },

  eid: {
    who: WHO_ANYONE,
    asksRelation: true,
    questions: [
      ask("table", "What always happens when they spend Eid together",
        ["Eid pe unke saath kya pakka hota hai?", "Khaana, Eidi, ya wahi purani behes", "Unki Ammi ki sheer khurma, aur Eidi pe jhagda"],
        ["What always happens when you spend Eid together?", "The food, the Eidi, the same old argument", "His mum's sheer khurma, and a fight over who gets more Eidi"]),
      ask("thisyear", "Whether they are together this Eid",
        ["Is Eid pe saath ho ya door?", "Door ho toh kya miss karoge", "Door. Namaaz ke baad seedha unke ghar jaana miss karunga"],
        ["Are you together this Eid, or apart?", "If apart, what will you miss", "Apart. I'll miss going straight to their house after prayers"]),
      ask("wish", "What the sender prayed for, for them",
        ["Is saal unke liye kya dua maangi?", "Woh ek cheez jo unhe chahiye", "Abbu ki tabiyat theek rahe, aur uska visa aa jaaye"],
        ["What did you pray for, for them?", "The one thing they need this year", "That his father gets well, and the visa comes through"], "wish"),
    ],
  },

  "karwa-chauth": {
    who: WHO_LOVE,
    questions: [
      ask("first", "Their first Karwa Chauth",
        ["Pehla Karwa Chauth kaisa tha?", "Kya gadbad hui, kisne sambhaala", "Chaand do ghante late aaya, aur usne bhi chupke se kuch nahi khaya"],
        ["What was your first Karwa Chauth like?", "What went wrong, who saved it", "The moon was two hours late, and he quietly didn't eat either"], "memory"),
      ask("waiting", "What the two of them do while waiting for the moon",
        ["Chaand nikalne tak tum dono kya karte ho?", "Chhat, balcony, ya video call", "Har paanch minute mein balcony. Woh weather app kholta rehta hai"],
        ["What do you two do while you wait for the moon?", "Roof, balcony, or a video call", "I'm on the balcony every five minutes. He keeps refreshing the weather app"]),
      ask("otherdays", "How they look after each other the rest of the year",
        ["Baaki 364 din woh tumhara khayal kaise rakhte hain?", "Vrat ek din ka, baaki saal ka hisaab", "Subah meri chai pehle banti hai, apni baad mein"],
        ["How do they look after you the other 364 days?", "The fast is one day, what about the rest", "My tea gets made first every morning, his after"]),
    ],
  },

  "whole-city": {
    who: WHO_ANYONE,
    asksRelation: true,
    questions: [
      ask("places", "Places that belong to the two of them",
        ["Kaunsi jagah tum dono ki hai?", "Cinema, bakery, bus stop. Yeh city ke signs pe aa sakta hai", "Woh bakery jo extra jalebi deti hai, aur college ke saamne ka bus stop"],
        ["Which places belong to the two of you?", "A cinema, a bakery, a bus stop. They can end up on the city's signs", "The bakery that gives us extra, and the bus stop outside college"]),
      ask("joke", "A joke only they would laugh at if it were on a billboard",
        ["Billboard pe kya likha ho ki sirf wohi hase?", "Chhota rakhna, sign pe aana hai", "Ab dikha rahe hain: Aanya phir late hai"],
        ["What could a billboard say that only they'd laugh at?", "Keep it short, it has to fit on a sign", "Now showing: Aanya is late again"], "signBillboard"),
      ask("better", "What got better this year because of them",
        ["Is saal unki wajah se kya behtar hua?", "Ek cheez, chhoti bhi chalegi", "Naya sheher tha. Pehle hafte roz call karti thi"],
        ["What got better this year because of them?", "One thing, a small one is fine", "I'd just moved. She called every day that first week"]),
    ],
  },

  "from-where-i-stood": {
    who: WHO_ANYONE,
    asksRelation: true,
    questions: [
      ask("three", "Three moments from this year the sender would keep",
        ["Is saal ke kaunse teen pal rakhna chahoge?", "Chhote chhote, comma laga ke. Yeh photos ke saath aayenge", "7 baje ki train mein so jaana, light jaana aur kisi ka ghar na jaana, beach pe chappal khona"],
        ["Which three moments from this year would you keep?", "Short ones, with commas. They sit next to your photos", "You asleep on the 7 a.m. train, the night the lights went out, losing our shoes at the beach"], "moment1"),
      ask("saw", "What the sender saw that they did not know was seen",
        ["Aisa kya tha jo sirf tumne dekha, unhe pata bhi nahi?", "Letter ka naam hi yahi hai", "Jab sab naach rahe the, woh kone mein sabke jacket sambhaal rahi thi"],
        ["What did you see that they don't know you saw?", "It's what this letter is named after", "Everyone was dancing and she was in the corner minding all our jackets"]),
      ask("next", "What the sender wants to do with them next year",
        ["Agle saal unke saath kya karna hai?", "Ek plan, sach mein karne wala", "Woh road trip, is baar petrol check karke"],
        ["What do you want to do with them next year?", "One plan you mean to keep", "That road trip, but this time we check the fuel"]),
    ],
  },

  "new-year": {
    who: WHO_ANYONE,
    asksRelation: true,
    questions: [
      ask("year", "What kind of year they had",
        ["Yeh saal unke liye kaisa raha?", "Jo tumne dekha, jo unhone bataya", "Mushkil. Do interview gaye, teesra nikal gaya"],
        ["What kind of year did they have?", "What you saw, or what they told you", "A hard one. Two interviews failed, the third worked"]),
      ask("together", "Something from this year neither of them will forget",
        ["Is saal ki kaunsi baat dono nahi bhuloge?", "Trip, ladaai, ya ek random Tuesday", "Raat ke teen baje chhat pe baith ke cake khaya tha"],
        ["What from this year will neither of you forget?", "A trip, a fight, a random Tuesday", "Eating cake on the roof at three in the morning"]),
      ask("wish", "What the new year should bring them",
        ["Naye saal mein unke liye kya hona chahiye?", "Ek cheez, jiska woh wait kar rahe hain", "Ki transfer ho jaaye aur woh ghar ke paas aa jaaye"],
        ["What should the new year bring them?", "The one thing they've been waiting for", "The transfer, so she's finally close to home"], "wish"),
    ],
  },

  // ---- Friendship ---------------------------------------------------------

  "best-friend": {
    who: WHO_FRIEND,
    questions: [
      ask("howmet", "How they became friends, and how many years ago",
        ["Dosti hui kaise, aur kitne saal ho gaye?", "Number bhi likhna", "8 saal. Pehle din dono galat classroom mein baithe the"],
        ["How did you become friends, and how long ago?", "Add the number of years", "8 years. We both sat in the wrong classroom on day one"], "years"),
      ask("showedup", "A time they showed up for the sender",
        ["Tumhare sabse kharab din pe usne kya kiya?", "Jab kisi aur ne poocha bhi nahi", "Papa hospital mein the. Raat bhar baitha raha, kuch bola nahi"],
        ["What did they do on your worst day?", "When nobody else even asked", "Dad was in hospital. He sat there all night and said nothing"]),
      ask("story", "The story they always tell",
        ["Kaunsa kissa har baar sunate ho?", "Jo sabko yaad ho gaya hai", "Jab usne meri jagah viva de diya tha, aur mere se zyada marks aaye"],
        ["Which story do you two tell every single time?", "The one everybody knows by heart", "He took my exam for me and got a better grade than I ever did"], "memory"),
      ask("neversaid", "What the sender has never said out loud",
        ["Kya baat hai jo usse kabhi boli nahi?", "Yahan bol do, woh hasega phir chup ho jaayega", "Ki uske bina main woh saal chhod ke ghar chala jaata"],
        ["What have you never said to them?", "Say it here. They'll laugh, then go quiet", "That without him I'd have packed up and gone home that year"]),
    ],
  },

  "friendship-day": {
    who: WHO_FRIEND,
    questions: [
      ask("badidea", "The worst idea they ever went through with",
        ["Tum dono ka sabse bekaar idea kaunsa tha?", "Jo tab bahut achha lag raha tha", "Goa ke liye nikle the, Lonavala mein petrol khatam"],
        ["What's the worst idea you two went through with?", "The one that seemed brilliant at the time", "We left for the coast at midnight and ran out of fuel in an hour"], "memory"),
      ask("role", "Which one they are in the group",
        ["Group mein woh kaun hai?", "Jo plan banata hai, jo late aata hai, jo bill bhoolta hai", "'Paanch minute mein pahuncha' bolta hai, aur nahaya bhi nahi hota"],
        ["Which one are they in your group?", "The planner, the late one, the one who forgets the bill", "Says 'five minutes away' and hasn't showered yet"]),
      ask("thanks", "What the sender never thanked them for",
        ["Kis baat ke liye kabhi thank you nahi bola?", "Ek din milta hai saal mein, bol do", "Breakup ke baad roz chai pe le jaata tha, wajah kabhi nahi boli"],
        ["What have you never thanked them for?", "You get one day a year, use it", "Taking me out for tea every day after the breakup and never saying why"]),
    ],
  },

  // ---- Gratitude ----------------------------------------------------------

  "thank-you": {
    who: WHO_ANYONE,
    asksRelation: true,
    questions: [
      ask("what", "What they did",
        ["Unhone aisa kya kiya tha?", "Woh din, woh pal", "Raat ke barah baje form bharne mein help ki, deadline se dus minute pehle"],
        ["What did they do?", "That day, that moment", "Helped me fill in the form at midnight, ten minutes before the deadline"], "memory"),
      ask("cost", "What it cost them",
        ["Unhe iske liye kya chhodna pada?", "Neend, chhutti, paisa, ya apna kaam", "Subah unki flight thi, phir bhi baithe rahe"],
        ["What did they give up to do it?", "Sleep, a day off, money, their own work", "They had a flight that morning and stayed up anyway"]),
      ask("changed", "What is different for the sender because of it",
        ["Uski wajah se aaj kya alag hai?", "Yeh hissa unhe pata hi nahi", "Wahi form tha. Aaj usi job mein hoon"],
        ["What is different today because of it?", "The part they don't know", "It was that form. It's the job I have now"]),
    ],
  },

  "proud-of-you": {
    who: WHO_ANYONE,
    asksRelation: true,
    questions: [
      ask("achievement", "What they did",
        ["Unhone kya kar dikhaya?", "Ek line mein", "CA final clear, teesre attempt mein"],
        ["What did they pull off?", "One line is enough", "Passed the finals, on the third attempt"], "achievement"),
      ask("unseen", "The work behind it that nobody saw",
        ["Uske peeche ki kaunsi mehnat kisi ne nahi dekhi?", "Jo sirf tumhe pata hai", "Subah paanch baje padhti thi, phir poora din office"],
        ["What did it take that nobody else saw?", "The part only you know", "Up at five to study, then a full day at work"]),
      ask("doubt", "When it looked like it would not happen",
        ["Kab laga tha ki ab nahi hoga?", "Aur phir unhone kya kiya", "Doosri baar ke baad kitaabein pack kar di thi. Ek hafte baad khol li"],
        ["When did it look like it wouldn't happen?", "And what they did next", "After the second time she boxed up her books. A week later she opened them"]),
      ask("line", "The one line they should keep",
        ["Ek line jo woh hamesha yaad rakhein?", "Jo tum unke phone ke wallpaper pe likh dete", "Isko chhota mat samajhna"],
        ["What's one line you want them to keep?", "What you'd write on their wall", "Don't shrink this. You earned it"], "wish"),
    ],
  },

  "teachers-day": {
    who: WHO_TEACHER,
    questions: [
      ask("subject", "The subject and class they taught",
        ["Kaunsa subject, kaunsi class?", "Aur tum kahan baithte the", "Class 10, Physics. Last bench"],
        ["Which subject, and which class?", "And where you used to sit", "Class 10 Physics. Last bench"], "subject"),
      ask("line", "Something they said that the sender still remembers",
        ["Unki kaunsi baat aaj bhi yaad hai?", "Ek line, ek daant, ek mazaak", "'Galat jawab chalega, khaali page nahi'"],
        ["What did they say that you still remember?", "A line, a telling-off, a joke", "'A wrong answer is fine. A blank page is not'"]),
      ask("extra", "A time they did more than they had to",
        ["Kab unhone tumhare liye kuch extra kiya?", "Jo unki duty nahi thi", "Chhutti ke baad ruk ke wahi chapter teesri baar samjhaya"],
        ["When did they do more than they had to?", "The thing that wasn't their job", "Stayed back to explain the same chapter a third time"], "memory"),
      ask("today", "Where they show up in the sender's life today",
        ["Aaj tumhare kaam mein woh kahan dikhte hain?", "Koi aadat jo unse aayi", "Aaj bhi pehle diagram banata hoon, phir sochta hoon"],
        ["Where do they show up in your life today?", "A habit you got from them", "I still draw the diagram first, then think"]),
    ],
  },

  "mothers-day": {
    who: WHO_MOTHER,
    questions: [
      ask("unseen", "What she does every day that nobody notices",
        ["Woh roz kya karti hain jo kisi ko dikhta nahi?", "Ghar mein sabko aadat ho gayi hai", "Sabke baad khaati hain, aur bolti hain bhookh nahi thi"],
        ["What does she do every day that nobody notices?", "Everyone at home is just used to it", "She eats last and says she wasn't hungry"]),
      ask("asks", "What she always asks first",
        ["Phone pe sabse pehle kya poochhti hain?", "Unke apne shabd", "'Khaana khaya?' Raat ke gyarah baje bhi"],
        ["What does she always ask you first?", "In her own words", "'Have you eaten?' Even at eleven at night"]),
      ask("night", "A day or night with her the sender has not forgotten",
        ["Unke saath ka kaunsa din ya raat nahi bhule?", "Exam, bukhaar, pehla din, koi bhi", "Board exam ki raat. Main padh rahi thi, woh saath jaagi thi"],
        ["Which day or night with her have you never forgotten?", "An exam, a fever, a first day", "The night before my exam. I studied, she stayed up too"], "memory"),
      ask("unsaid", "What the sender has never told her",
        ["Unse kya kabhi bola nahi?", "Isi ke liye yeh letter hai", "Ki main unki awaaz sunne ke liye hi phone karti hoon"],
        ["What have you never told her?", "It's what this letter is for", "That half the time I only call to hear her voice"]),
    ],
  },

  "fathers-day": {
    who: WHO_FATHER,
    questions: [
      ask("shows", "How he shows he cares without saying it",
        ["Papa bina bole pyaar kaise dikhate hain?", "Bolte kam hain, karte kya hain", "Chup chaap scooter mein petrol bharwa dete hain"],
        ["How does he show he cares without saying it?", "What he does instead of telling you", "Fills up my tank and never mentions it"]),
      ask("ride", "A trip or an evening with him the sender remembers",
        ["Unke saath ka kaunsa safar ya shaam yaad hai?", "Zyada baat na hui ho toh bhi", "Station se scooter pe wapsi, baarish mein, dono chup"],
        ["Which trip or evening with him do you still think about?", "Even if nobody said much", "Riding home from the station in the rain, both of us quiet"], "memory"),
      ask("gaveup", "What he gave up and never mentioned",
        ["Unhone kya chhoda, jo kabhi bataya nahi?", "Jo tumhe baad mein pata chala", "Meri fees ke liye apni bike bech di thi"],
        ["What did he give up and never mention?", "The thing you found out later", "He sold his bike for my college fees"]),
      ask("habit", "Which of his habits the sender has now",
        ["Unki kaunsi aadat ab tum mein aa gayi hai?", "Jis pe pehle hasi aati thi", "Main bhi ab gas do baar check karta hoon"],
        ["Which of his habits do you have now?", "Probably one you used to laugh at", "I check the stove twice before leaving, just like him"]),
    ],
  },
};
