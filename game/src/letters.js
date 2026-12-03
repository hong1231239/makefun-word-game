// letters.js — the letter bag, the tray, and the question "can this tray spell that word?"
import { LETTER_VALUES } from './config.js';

/** How many of each letter the bag holds (Scrabble-style counts, 98 tiles). */
const BAG_COUNTS = {
  A: 9, B: 2, C: 2, D: 4, E: 12, F: 2, G: 3, H: 2, I: 9, J: 1, K: 1, L: 4,
  M: 2, N: 6, O: 8, P: 2, Q: 1, R: 6, S: 4, T: 6, U: 4, V: 2, W: 2, X: 1,
  Y: 2, Z: 1,
};

export function letterValue(letter) {
  return LETTER_VALUES[letter] ?? 1;
}

/** A fresh shuffled bag of letter tiles. */
export function createBag(random) {
  const bag = [];
  for (const [letter, count] of Object.entries(BAG_COUNTS)) {
    for (let i = 0; i < count; i += 1) bag.push(letter);
  }
  return random.shuffle(bag);
}

/** Draw `count` tiles from the bag, refilling and reshuffling it when it runs dry. */
export function drawTiles(bag, random, count) {
  const drawn = [];
  for (let i = 0; i < count; i += 1) {
    if (bag.length === 0) bag.push(...createBag(random));
    drawn.push(bag.pop());
  }
  return drawn;
}

/** Points for a word: its letters' values, the hot letter doubled, plus the length bonus. */
export function wordPoints(word, hotLetter, lengthBonus) {
  let points = 0;
  for (const letter of word) {
    let value = letterValue(letter);
    if (letter === hotLetter) value *= 2;
    points += value;
  }
  return points + lengthBonus(word.length);
}

/** True when the tray's tiles can spell the word (each tile used once). */
export function canSpell(word, tray) {
  const left = [...tray];
  for (const letter of word) {
    const index = left.indexOf(letter);
    if (index === -1) return false;
    left.splice(index, 1);
  }
  return true;
}

/** The letters a word still needs from the tray, in order (empty when it can be spelled). */
export function missingLetters(word, tray) {
  const left = [...tray];
  const missing = [];
  for (const letter of word) {
    const index = left.indexOf(letter);
    if (index === -1) missing.push(letter);
    else left.splice(index, 1);
  }
  return missing;
}

/** The tray after the word's letters are spent, each spent tile removed once. */
export function spendLetters(tray, word) {
  const left = [...tray];
  for (const letter of word) {
    const index = left.indexOf(letter);
    if (index !== -1) left.splice(index, 1);
  }
  return left;
}
