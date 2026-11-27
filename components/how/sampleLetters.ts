// Chapter 2's demo: one memory, written six ways.
//
// Pre-written on purpose. The landing page should show what the tones do
// without spending a model call on every visitor who taps a chip. Every
// letter is built from the same example answer (the station surprise) so the
// visitor sees the tone change, not the content.

import type { ToneId } from "@/lib/tones";

/** The example answer to "Pehli baar kab laga ki yeh special hai?" */
export const SAMPLE_MEMORY = "Jab woh mujhe bina bataye station lene aayi thi…";

export const SAMPLE_LETTERS: Record<ToneId, { body: string; signoff: string }> = {
  romantic: {
    body: "Remember the day you came to the station without telling me? I pretended to be calm. I wasn't. That was the moment I knew. Every ordinary day since feels like that platform: me looking up, and you already there.",
    signoff: "Always yours,",
  },
  funny: {
    body: "You turned up at the station unannounced, and I looked exactly like someone who'd spent fourteen hours in a sleeper coach. You hugged me anyway. Bold choice. I've been trying to deserve that hug ever since.",
    signoff: "Your favourite problem,",
  },
  shayari: {
    body: "Bina bataye tum station pe aayi thi,\nmeri thaki aankhon mein roshni laayi thi.\nUs din se har raah bas tum tak jaati hai,\nhar manzil mujhe tumhari yaad dilaati hai.",
    signoff: "Sirf tumhara,",
  },
  poetic: {
    body: "A crowded platform, a late train, and then you. No message, no warning, just your face in the crowd like a light left on for me. I've arrived in many cities since. None of them felt like arriving.",
    signoff: "Still arriving,",
  },
  apologetic: {
    body: "You once came all the way to the station just to surprise me. Lately I haven't shown up for you like that, and I'm sorry. No excuses. This time I want to be the one waiting on the platform, early, every time.",
    signoff: "Trying harder,",
  },
  festive: {
    body: "Remember the station surprise? That's the energy I'm bringing to this festive season. Wishing you a year as warm as that hug, as bright as your smile in a crowd, and full of plans you don't tell me about.",
    signoff: "With all the lights,",
  },
};
