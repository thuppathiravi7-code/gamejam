/**
 * TRAITS CATALOGUE
 * 20 Unique villager personality definitions.
 * Note: Personality traits provide character identity, dialogue flavor, and clues.
 * Deliberate message corruption is exclusively reserved for the Villain status.
 */

export const TRAITS = {
  HONEST: {
    id: 'honest',
    name: 'Honest',
    description: 'Truthful personality, always speaks with sincerity.',
    possibleBehaviour: 'Always transmits information accurately.',
    icon: '😇',
    dialogue: "I tell it exactly like I heard it."
  },
  FORGETFUL: {
    id: 'forgetful',
    name: 'Forgetful',
    description: 'Has a poor memory and frequently misplaces items.',
    possibleBehaviour: 'Scratches head and struggles to recall details.',
    icon: '🤔',
    dialogue: "Wait, what was I saying? Ah yes..."
  },
  EXAGGERATOR: {
    id: 'exaggerator',
    name: 'Exaggerator',
    description: 'Tends to dramatize everyday occurrences.',
    possibleBehaviour: 'Uses dramatic gestures when speaking.',
    icon: '😲',
    dialogue: "You won't BELIEVE what just happened!"
  },
  VILLAIN: {
    id: 'villain',
    name: 'Villain',
    description: 'Deliberately alters messages to create chaos in the village.',
    possibleBehaviour: 'Subtly distorts words to mislead others.',
    icon: '😈',
    dialogue: "Heh heh... passing the word along!"
  },
  CONFUSED: {
    id: 'confused',
    name: 'Confused',
    description: 'Often misinterprets conversations.',
    possibleBehaviour: 'Looks puzzled and asks for clarification.',
    icon: '😵',
    dialogue: "Wait... did you mean that, or something else?"
  },
  WHISPERER: {
    id: 'whisperer',
    name: 'Whisperer',
    description: 'Speaks in low hushed tones.',
    possibleBehaviour: 'Looks around suspiciously before whispering.',
    icon: '🤫',
    dialogue: "Psst... keep your voice down, listen closely..."
  },
  REPEATER: {
    id: 'repeater',
    name: 'Repeater',
    description: 'Repeats what others say for emphasis.',
    possibleBehaviour: 'Re-iterates key phrases multiple times.',
    icon: '🔁',
    dialogue: "Indeed, indeed! That is what was said!"
  },
  TRANSLATOR: {
    id: 'translator',
    name: 'Translator',
    description: 'Uses fancy vocabulary and diverse expressions.',
    possibleBehaviour: 'Appreciates complex sentence structures.',
    icon: '📖',
    dialogue: "To rephrase the vernacular into proper parlance..."
  },
  SHORTENER: {
    id: 'shortener',
    name: 'Shortener',
    description: 'Prefers brief, concise statements.',
    possibleBehaviour: 'Cuts small talk short.',
    icon: '✂️',
    dialogue: "Long story short. Here it is."
  },
  STORYTELLER: {
    id: 'storyteller',
    name: 'Storyteller',
    description: 'Enjoys framing every message like an epic legend.',
    possibleBehaviour: 'Gathers an audience around the campfire.',
    icon: '📜',
    dialogue: "Gather round, for I shall share a tale of news!"
  },
  REVERSER: {
    id: 'reverser',
    name: 'Reverser',
    description: 'Mixes up the chronological order of events.',
    possibleBehaviour: 'Puts the end before the beginning.',
    icon: '🔄',
    dialogue: "Before that happened... wait, after that happened!"
  },
  DOUBTER: {
    id: 'doubter',
    name: 'Doubter',
    description: 'Skeptical of everything heard.',
    possibleBehaviour: 'Crosses arms and squints suspiciously.',
    icon: '🧐',
    dialogue: "Are you sure about that? Sounds questionable."
  },
  OPTIMIST: {
    id: 'optimist',
    name: 'Optimist',
    description: 'Always looks on the bright side of news.',
    possibleBehaviour: 'Smiles warmly and radiates enthusiasm.',
    icon: '🌟',
    dialogue: "Everything is going to turn out wonderfully!"
  },
  PESSIMIST: {
    id: 'pessimist',
    name: 'Pessimist',
    description: 'Always expects the worst possible outcome.',
    possibleBehaviour: 'Sighs heavily and shakes head.',
    icon: '🌧️',
    dialogue: "Ah, disaster is surely looming over us..."
  },
  GRAMMAR_EXPERT: {
    id: 'grammar_expert',
    name: 'Grammar Expert',
    description: 'Obsessed with correct syntax and grammar.',
    possibleBehaviour: 'Corrects minor linguistic flaws.',
    icon: '📝',
    dialogue: "Proper punctuation and phrasing are paramount."
  },
  LAZY: {
    id: 'lazy',
    name: 'Lazy',
    description: 'Avoids spending unnecessary energy in talk.',
    possibleBehaviour: 'Yawns frequently.',
    icon: '😴',
    dialogue: "Yawn... yeah, whatever, pass it on..."
  },
  EMOTIONAL: {
    id: 'emotional',
    name: 'Emotional',
    description: 'Reacts with deep feeling to all news.',
    possibleBehaviour: 'Grasps heart passionately.',
    icon: '💖',
    dialogue: "Oh! That touches my heart so deeply!"
  },
  ECHO: {
    id: 'echo',
    name: 'Echo',
    description: 'Mirrors the tone and words of whoever spoke last.',
    possibleBehaviour: 'Nods in rhythm with the speaker.',
    icon: '🗣️',
    dialogue: "Echoing the exact words passed to me!"
  },
  SECRET_KEEPER: {
    id: 'secret_keeper',
    name: 'Secret Keeper',
    description: 'Guards information as if it were top secret.',
    possibleBehaviour: 'Glances left and right before speaking.',
    icon: '🔐',
    dialogue: "This stays strictly between us, understood?"
  },
  TRICKSTER: {
    id: 'trickster',
    name: 'Trickster',
    description: 'Loves playful banter and harmless pranks.',
    possibleBehaviour: 'Giggles playfully.',
    icon: '🃏',
    dialogue: "Hehe! Isn't life full of curious twists?"
  }
};

export const TRAIT_LIST = Object.values(TRAITS);

export function getRandomTrait(excludeTraitIds = []) {
  const pool = TRAIT_LIST.filter(t => !excludeTraitIds.includes(t.id));
  return pool[Math.floor(Math.random() * pool.length)];
}
