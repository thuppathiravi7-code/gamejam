/**
 * TRAITS & SIGNATURE MUTATION ENGINE
 * Combines full Dusk personality dialogues with signature traitor message mutations
 * and automatic diff analysis for clue deduction.
 */
const MAX_MESSAGE_LENGTH = 5000;

function getWords(message) {
  return String(message || '').trim().split(/\s+/).filter(Boolean);
}

function joinWords(words) {
  return words.join(' ');
}

const MORSE = {
  A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.',
  G: '--.', H: '....', I: '..', J: '.---', K: '-.-', L: '.-..',
  M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.',
  S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-',
  Y: '-.--', Z: '--..',
  0: '-----', 1: '.----', 2: '..---', 3: '...--', 4: '....-',
  5: '.....', 6: '-....', 7: '--...', 8: '---..', 9: '----.'
};

export const TRAIT_DEFS = Object.freeze({
  honest: {
    id: 'honest',
    name: 'Honest',
    icon: '😇',
    description: 'Truthful personality; never alters messages.',
    possibleBehaviour: 'Cannot be a traitor — always delivers exact words.',
    dialogue: 'I tell it exactly like I heard it.',
    mutate: msg => msg
  },
  forgetful: {
    id: 'forgetful',
    name: 'Forgetful',
    icon: '🤔',
    description: 'Memory slips near the end of sentences.',
    possibleBehaviour: 'Traitor sign: drops the final word.',
    dialogue: 'Wait, what was the end of that note?',
    mutate: msg => {
      const w = getWords(msg);
      return w.length <= 1 ? msg : joinWords(w.slice(0, -1));
    }
  },
  exaggerator: {
    id: 'exaggerator',
    name: 'Exaggerator',
    icon: '😲',
    description: 'Dramatizes every dispatch as urgent.',
    possibleBehaviour: 'Traitor sign: prepends "Extremely important: ".',
    dialogue: 'This news is monumentally urgent!',
    mutate: msg => (msg.trim() ? `Extremely important: ${msg}` : msg)
  },
  confused: {
    id: 'confused',
    name: 'Confused',
    icon: '😵',
    description: 'Tangles middle words under pressure.',
    possibleBehaviour: 'Traitor sign: swaps two middle words.',
    dialogue: 'Wait... which word came before which?',
    mutate: msg => {
      const w = getWords(msg);
      if (w.length < 2) return msg;
      const idx = Math.floor(w.length / 2);
      [w[idx - 1], w[idx]] = [w[idx], w[idx - 1]];
      return joinWords(w);
    }
  },
  whisperer: {
    id: 'whisperer',
    name: 'Whisperer',
    icon: '🤫',
    description: 'Speaks exclusively in hushed tones.',
    possibleBehaviour: 'Traitor sign: converts entire text to lowercase.',
    dialogue: 'Psst... keep your voice down, listen closely...',
    mutate: msg => msg.toLowerCase()
  },
  repeater: {
    id: 'repeater',
    name: 'Repeater',
    icon: '🔁',
    description: 'Echoes the ending word for emphasis.',
    possibleBehaviour: 'Traitor sign: repeats the last word twice.',
    dialogue: 'Indeed, indeed! Say that last part again!',
    mutate: msg => {
      const w = getWords(msg);
      return w.length ? `${msg} ${w[w.length - 1]}` : msg;
    }
  },
  shortener: {
    id: 'shortener',
    name: 'Shortener',
    icon: '✂️',
    description: 'Cuts long dispatches neatly in half.',
    possibleBehaviour: 'Traitor sign: truncates sentence to first half.',
    dialogue: 'Long story short, here is half of it.',
    mutate: msg => {
      const w = getWords(msg);
      return w.length <= 1 ? msg : joinWords(w.slice(0, Math.ceil(w.length / 2)));
    }
  },
  storyteller: {
    id: 'storyteller',
    name: 'Storyteller',
    icon: '📜',
    description: 'Turns harbor dispatches into bedtime fables.',
    possibleBehaviour: 'Traitor sign: opens with "Once upon a time, ".',
    dialogue: 'Gather round for a proper tale!',
    mutate: msg => (msg.trim() ? `Once upon a time, ${msg}` : msg)
  },
  reverser: {
    id: 'reverser',
    name: 'Reverser',
    icon: '🔄',
    description: 'Reads sequences backwards from end to start.',
    possibleBehaviour: 'Traitor sign: reverses word order completely.',
    dialogue: 'Sometimes reading backwards reveals the truth!',
    mutate: msg => joinWords(getWords(msg).reverse())
  },
  doubter: {
    id: 'doubter',
    name: 'Doubter',
    icon: '🧐',
    description: 'Questions every rumor crossing their doorstep.',
    possibleBehaviour: 'Traitor sign: adds "I am not sure, but ".',
    dialogue: 'Are you certain about that dispatch?',
    mutate: msg => (msg.trim() ? `I am not sure, but ${msg}` : msg)
  },
  optimist: {
    id: 'optimist',
    name: 'Optimist',
    icon: '🌟',
    description: 'Frames every message with relief.',
    possibleBehaviour: 'Traitor sign: prepends "Thankfully, ".',
    dialogue: 'Everything is going to turn out brightly!',
    mutate: msg => (msg.trim() ? `Thankfully, ${msg}` : msg)
  },
  pessimist: {
    id: 'pessimist',
    name: 'Pessimist',
    icon: '🌧️',
    description: 'Assumes ominous trouble in every dispatch.',
    possibleBehaviour: 'Traitor sign: prepends "Unfortunately, ".',
    dialogue: 'Ah, dark clouds are gathering surely...',
    mutate: msg => (msg.trim() ? `Unfortunately, ${msg}` : msg)
  },
  lazy: {
    id: 'lazy',
    name: 'Lazy',
    icon: '😴',
    description: 'Trails off two-thirds through long notes.',
    possibleBehaviour: 'Traitor sign: drops the final third of words.',
    dialogue: 'Too much writing... got the gist of it though.',
    mutate: msg => {
      const w = getWords(msg);
      return w.length <= 2 ? msg : joinWords(w.slice(0, Math.ceil(w.length * 0.67)));
    }
  },
  emotional: {
    id: 'emotional',
    name: 'Emotional',
    icon: '🔥',
    description: 'Shouts dispatches with intense passion.',
    possibleBehaviour: 'Traitor sign: ALL CAPS + "!".',
    dialogue: 'MY HEART RACES HEARING SUCH NEWS!',
    mutate: msg => (msg.trim() ? `${msg.toUpperCase()}!` : msg)
  },
  echo: {
    id: 'echo',
    name: 'Echo',
    icon: '🏔️',
    description: 'Repeats the whole phrase after a pause.',
    possibleBehaviour: 'Traitor sign: duplicates message with " ... ".',
    dialogue: 'Just making sure... just making sure...',
    mutate: msg => (msg.trim() ? `${msg} ... ${msg}` : msg)
  },
  secretKeeper: {
    id: 'secretKeeper',
    name: 'Secret Keeper',
    icon: '🗝️',
    description: 'Blots out sensitive middle details.',
    possibleBehaviour: 'Traitor sign: replaces center word with [REDACTED].',
    dialogue: 'Some words are safer locked away.',
    mutate: msg => {
      const w = getWords(msg);
      if (!w.length) return msg;
      w[Math.floor(w.length / 2)] = '[REDACTED]';
      return joinWords(w);
    }
  },
  trickster: {
    id: 'trickster',
    name: 'Trickster',
    icon: '🃏',
    description: 'Swaps opening and closing words playfully.',
    possibleBehaviour: 'Traitor sign: flips first & last words.',
    dialogue: 'Endings make great beginnings, don’t they?',
    mutate: msg => {
      const w = getWords(msg);
      if (w.length < 2) return msg;
      [w[0], w[w.length - 1]] = [w[w.length - 1], w[0]];
      return joinWords(w);
    }
  },
  translator: {
    id: 'translator',
    name: 'Cipher Clerk',
    icon: '📡',
    description: 'Encodes letters into lantern Morse code.',
    possibleBehaviour: 'Traitor sign: converts text into dots & dashes.',
    dialogue: 'Dots and dashes carry farther in harbor fog.',
    mutate: msg =>
      msg.toUpperCase().split('').map(c => (c === ' ' ? '/' : MORSE[c] || c)).join(' ')
  },
  polite: {
    id: 'polite',
    name: 'Polite',
    icon: '🎩',
    description: 'Prefaces news with courtly courtesy.',
    possibleBehaviour: 'Traitor sign: prepends "Please note that ".',
    dialogue: 'With warmest regards, do pardon the intrusion.',
    mutate: msg => (msg.trim() ? `Please note that ${msg}` : msg)
  },
  hesitant: {
    id: 'hesitant',
    name: 'Hesitant',
    icon: '😬',
    description: 'Stammers nervously before speaking.',
    possibleBehaviour: 'Traitor sign: prepends "Um... ".',
    dialogue: 'Um... well, if I recall properly...',
    mutate: msg => (msg.trim() ? `Um... ${msg}` : msg)
  },
  questioner: {
    id: 'questioner',
    name: 'Questioner',
    icon: '❓',
    description: 'Turns every certainty into a question.',
    possibleBehaviour: 'Traitor sign: changes ending punctuation to "?".',
    dialogue: 'Wait—is that really what it meant?',
    mutate: msg => {
      const cleaned = msg.trim();
      return cleaned ? `${cleaned.replace(/[.!?]+$/, '')}?` : msg;
    }
  },
  dramatic: {
    id: 'dramatic',
    name: 'Dramatic',
    icon: '🎭',
    description: 'Leaves dispatches hanging in suspense.',
    possibleBehaviour: 'Traitor sign: ends sentence with "...".',
    dialogue: 'And nobody ever knows what happens next...',
    mutate: msg => {
      const cleaned = msg.trim();
      return cleaned ? `${cleaned.replace(/[.!?]+$/, '')}...` : msg;
    }
  },
  literalist: {
    id: 'literalist',
    name: 'Literalist',
    icon: '✍️',
    description: 'Quotes informants word-for-word in marks.',
    possibleBehaviour: 'Traitor sign: wraps text inside "quotes".',
    dialogue: 'Every syllable should sit inside quotation marks.',
    mutate: msg => (msg.trim() ? `"${msg}"` : msg)
  },
  rumorMonger: {
    id: 'rumorMonger',
    name: 'Rumor Monger',
    icon: '🗣️',
    description: 'Frames dispatches as town gossip.',
    possibleBehaviour: 'Traitor sign: opens with "I heard a rumour that ".',
    dialogue: 'Word travels fastest down the alleyways!',
    mutate: msg => (msg.trim() ? `I heard a rumour that ${msg}` : msg)
  },
  vowelDropper: {
    id: 'vowelDropper',
    name: 'Vowel Clipper',
    icon: '💨',
    description: 'Swallows vowels in hurried shorthand.',
    possibleBehaviour: 'Traitor sign: strips all vowels (a,e,i,o,u).',
    dialogue: 'Wh nds vwls whn yr n rsh?',
    mutate: msg => msg.replace(/[aeiou]/gi, '')
  },
  scrambler: {
    id: 'scrambler',
    name: 'Scrambler',
    icon: '🌀',
    description: 'Twists inner letters while keeping ends intact.',
    possibleBehaviour: 'Traitor sign: reverses middle letters of words.',
    dialogue: 'First and last letters stay put—mostly!',
    mutate: msg =>
      msg.replace(/\b[\p{L}\p{N}]+\b/gu, word => {
        const chars = Array.from(word);
        if (chars.length <= 3) return word;
        return [chars[0], ...chars.slice(1, -1).reverse(), chars[chars.length - 1]].join('');
      })
  },
  headlineWriter: {
    id: 'headlineWriter',
    name: 'Gazette Editor',
    icon: '📰',
    description: 'Formats notes in formal Title Case.',
    possibleBehaviour: 'Traitor sign: Capitalizes Every Single Word.',
    dialogue: 'Proper Headlines Sell Proper Papers!',
    mutate: msg =>
      msg.replace(/\b[\p{L}][\p{L}\p{N}]*/gu, w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
  },
  censor: {
    id: 'censor',
    name: 'Harbor Censor',
    icon: '⬛',
    description: 'Blacks out every alternate sensitive word.',
    possibleBehaviour: 'Traitor sign: replaces every 2nd word with [CENSORED].',
    dialogue: 'Protocol requires sealing sensitive terms.',
    mutate: msg => joinWords(getWords(msg).map((w, idx) => (idx % 2 === 1 ? '[CENSORED]' : w)))
  },
  bulletizer: {
    id: 'bulletizer',
    name: 'Ledger Clerk',
    icon: '📋',
    description: 'Itemizes dispatches vertically line by line.',
    possibleBehaviour: 'Traitor sign: splits words into bullet list.',
    dialogue: 'Orderly columns prevent harbor confusion.',
    mutate: msg => {
      const w = getWords(msg);
      return w.length ? w.map(item => `• ${item}`).join('\n') : msg;
    }
  }
});

// Backwards-compatible uppercase TRAITS export for existing references
export const TRAITS = Object.freeze({
  ...Object.fromEntries(Object.entries(TRAIT_DEFS).map(([k, v]) => [k.toUpperCase(), v])),
  VILLAIN: {
    id: 'villain',
    name: 'Traitor',
    icon: '😈',
    description: 'Deliberately altered dispatches using their cover trait.',
    possibleBehaviour: 'Masked true intentions under a villager persona.',
    dialogue: 'Every signature was a clue hiding in plain sight!'
  }
});

export const TRAIT_LIST = Object.values(TRAIT_DEFS);

export function getAvailableTraits() {
  return Object.keys(TRAIT_DEFS);
}

export function isValidTrait(traitOrId) {
  const id = typeof traitOrId === 'string' ? traitOrId.trim() : traitOrId?.id;
  return Boolean(id && Object.hasOwn(TRAIT_DEFS, id));
}

export function getTraitObject(traitId) {
  return TRAIT_DEFS[traitId] || TRAIT_DEFS.honest;
}

export function getRandomTrait(excludeIds = []) {
  const pool = TRAIT_LIST.filter(t => !excludeIds.includes(t.id));
  const src = pool.length > 0 ? pool : TRAIT_LIST;
  return src[Math.floor(Math.random() * src.length)];
}

export function applyTrait(message, traitOrId) {
  if (typeof message !== 'string' || message.length > MAX_MESSAGE_LENGTH) {
    return String(message || '');
  }
  const id = typeof traitOrId === 'string' ? traitOrId.trim() : traitOrId?.id;
  const def = TRAIT_DEFS[id];
  return def ? def.mutate(message) : message;
}

export function describeTextDiff(original, received) {
  if (typeof original !== 'string' || typeof received !== 'string') return '';
  if (original === received) return 'Diff: No changes — message arrived intact.';

  if (received.endsWith(original) && received.length > original.length) {
    const prefix = received.slice(0, received.length - original.length).trim();
    return `Clue: Added prefix → "${prefix}"`;
  }
  if (received.startsWith(original) && received.length > original.length) {
    const suffix = received.slice(original.length);
    return `Clue: Added at end → "${suffix}"`;
  }
  if (original.startsWith(received) && original.length > received.length) {
    const dropped = original.slice(received.length).trim();
    return `Clue: Dropped from end → "${dropped}"`;
  }
  if (received.includes('[REDACTED]') || received.includes('[CENSORED]')) {
    const tag = received.includes('[REDACTED]') ? '[REDACTED]' : '[CENSORED]';
    return `Clue: Replaced word(s) with ${tag}`;
  }
  if (received.includes(' ... ') && received.split(' ... ').length === 2) {
    return "Clue: Entire message echoed with ' ... '";
  }
  if (received.includes('\n• ') || received.startsWith('• ')) {
    return 'Clue: Words split into a vertical bullet ledger';
  }
  if (/^[.\-/\s]+$/.test(received)) {
    return 'Clue: Encoded letters into Morse dots & dashes';
  }
  if (received === original.toLowerCase() && received !== original) {
    return 'Clue: Turned all letters lowercase (Whispered)';
  }
  if ((received === original.toUpperCase() || (received.endsWith('!') && received.slice(0, -1) === original.toUpperCase())) && received !== original) {
    return "Clue: Converted to ALL CAPS + '!'";
  }
  if (received.toLowerCase() === original.toLowerCase() && received !== original) {
    return 'Clue: Changed word capitalization (Title Case)';
  }
  if (received.length >= 2 && received.startsWith('"') && received.endsWith('"') && !original.startsWith('"')) {
    return 'Clue: Wrapped dispatch inside "quotes"';
  }
  if (received.replace(/[aeiou]/gi, '') === original.replace(/[aeiou]/gi, '') && received !== original) {
    return 'Clue: Stripped all vowels (a, e, i, o, u)';
  }

  const origTrim = original.replace(/[.!?]+$/, '');
  const recvTrim = received.replace(/[.!?]+$/, '');
  if (origTrim === recvTrim && received !== original) {
    return `Clue: Changed ending punctuation → "${received.slice(recvTrim.length)}"`;
  }

  const origWords = original.trim().split(/\s+/);
  const recvWords = received.trim().split(/\s+/);
  if (origWords.length === recvWords.length) {
    const firstDiff = origWords.findIndex((w, idx) => w !== recvWords[idx]);
    if (firstDiff >= 0) {
      return `Clue: Word order/letters shifted at "${origWords[firstDiff]}" → "${recvWords[firstDiff]}"`;
    }
  }

  return `Clue: Dispatch mutated (${original.length} → ${received.length} chars)`;
}
