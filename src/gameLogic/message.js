/**
 * DYNAMIC MESSAGE & CORRUPTION ENGINE
 * Handles user-typed custom sentences and intelligent dynamic word corruption.
 */

// Keyword Antonym & Substitution Dictionary
const DYNAMIC_DICTIONARY = {
  "love": "hate",
  "like": "dislike",
  "adore": "despise",
  "protect": "destroy",
  "save": "harm",
  "help": "abandon",
  "peaceful": "hostile",
  "friendly": "hostile",
  "friend": "enemy",
  "unity": "conflict",
  "clean": "dirty",
  "safe": "unsafe",
  "fresh": "spoiled",
  "treasure": "trap",
  "secret": "rumor",
  "golden": "tarnished",
  "gold": "copper",
  "tomorrow": "never",
  "noon": "midnight",
  "today": "yesterday",
  "leader": "traitor",
  "baker": "thief",
  "guard": "spy",
  "brings": "steals",
  "gives": "takes",
  "builds": "dismantles",
  "celebrate": "cancel",
  "free": "forbidden",
  "good": "bad",
  "best": "worst",
  "happy": "angry",
  "beautiful": "hideous",
  "true": "fake",
  "truth": "lie"
};

export const MESSAGE_SUGGESTIONS = [
  "I love my village.",
  "The harvest festival starts tomorrow at noon.",
  "The secret treasure is hidden near the banyan tree.",
  "We must protect our peaceful community from danger.",
  "The baker bakes fresh bread every morning.",
  "The river water is clean and safe to drink.",
  "Our leader brings prosperity to all villagers.",
  "The festival cake is free for everyone today."
];

export function getRandomMessage(levelIndex = 0) {
  const index = Math.min(levelIndex, MESSAGE_SUGGESTIONS.length - 1);
  return {
    id: `m_${index}`,
    original: MESSAGE_SUGGESTIONS[index]
  };
}

/**
 * Creates a message object from a user-entered custom sentence
 */
export function createCustomMessage(userSentence) {
  const cleanText = (userSentence && userSentence.trim())
    ? userSentence.trim()
    : "I love my village.";

  return {
    id: `custom_${Date.now()}`,
    original: cleanText
  };
}

/**
 * Dynamically corrupts ANY custom sentence typed by the user
 */
export function corruptSentence(sentence, messageTemplate = null) {
  if (!sentence) return "Sentence corrupted.";

  const words = sentence.split(/\s+/);
  let altered = false;
  const newWords = [...words];

  // 1. Scan for matching dictionary keywords
  for (let i = 0; i < newWords.length; i++) {
    const cleanWord = newWords[i].toLowerCase().replace(/[.,\/#!$%\^&\*;:{}=\-_`~()]/g, "");
    if (DYNAMIC_DICTIONARY[cleanWord]) {
      const replacement = DYNAMIC_DICTIONARY[cleanWord];
      // Preserve capitalization & punctuation
      const hasCaps = (newWords[i][0] === newWords[i][0].toUpperCase());
      let finalRepl = hasCaps ? replacement.charAt(0).toUpperCase() + replacement.slice(1) : replacement;

      // Retain trailing punctuation
      const punc = newWords[i].match(/[.,\/#!$%\^&\*;:{}=\-_`~()]+$/);
      if (punc) finalRepl += punc[0];

      newWords[i] = finalRepl;
      altered = true;
      break; // Alter exactly one key word!
    }
  }

  // 2. Fallback if no dictionary keyword found: alter middle noun/verb
  if (!altered && words.length > 0) {
    const targetIdx = Math.floor(words.length / 2);
    const orig = words[targetIdx];
    const cleanOrig = orig.replace(/[.,\/#!$%\^&\*;:{}=\-_`~()]/g, "");
    const punc = orig.match(/[.,\/#!$%\^&\*;:{}=\-_`~()]+$/);
    let repl = cleanOrig.length > 3 ? "fake" : "no";
    if (cleanOrig.toLowerCase() === "is") repl = "is not";
    if (cleanOrig.toLowerCase() === "are") repl = "are not";
    if (cleanOrig.toLowerCase() === "will") repl = "won't";
    if (repl.toLowerCase() === cleanOrig.toLowerCase()) {
      repl = cleanOrig.toLowerCase() === "fake" ? "ruined" : "never";
    }

    let finalRepl = (orig[0] === orig[0].toUpperCase()) ? repl.charAt(0).toUpperCase() + repl.slice(1) : repl;
    if (punc) finalRepl += punc[0];

    newWords[targetIdx] = finalRepl;
  }

  return newWords.join(' ');
}

/**
 * Utility to compare two sentences and pinpoint altered words
 */
export function compareSentences(original, current) {
  const words1 = original.replace(/[.,\/#!$%\^&\*;:{}=\-_`~()]/g, "").split(/\s+/);
  const words2 = current.replace(/[.,\/#!$%\^&\*;:{}=\-_`~()]/g, "").split(/\s+/);

  const diffs = [];
  const maxLen = Math.max(words1.length, words2.length);

  for (let i = 0; i < maxLen; i++) {
    if (words1[i] !== words2[i]) {
      diffs.push({
        index: i,
        originalWord: words1[i] || '',
        currentWord: words2[i] || ''
      });
    }
  }
  return {
    isAltered: diffs.length > 0,
    diffs
  };
}
