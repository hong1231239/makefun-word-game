// config.js — the numbers that tune Wordforge: rounds, tray, letter values, bonuses.
export const ROUNDS = 8;
export const TRAY_SIZE = 14;
export const COMMISSIONS_PER_ROUND = 3;
export const MELTS_PER_ROUND = 3;
export const REROLLS_PER_ROUND = 1;
export const CLEAN_FORGE_BONUS = 5;
export const BEST_KEY = 'wordforge.best';

/** Scrabble-style letter values: common letters are cheap, rare ones pay. */
export const LETTER_VALUES = {
  A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1, J: 8, K: 5, L: 1,
  M: 3, N: 1, O: 1, P: 3, Q: 10, R: 1, S: 1, T: 1, U: 1, V: 4, W: 4, X: 8,
  Y: 4, Z: 10,
};

/** Length bonus: long words pay extra on top of their letters. */
export function lengthBonus(length) {
  if (length >= 8) return 10;
  if (length >= 6) return 5;
  return 0;
}

/** Rank titles for the end screen, by final score (a sharp player scores about 115). */
export const RANKS = [
  { min: 140, title: 'Legend of the Forge' },
  { min: 115, title: 'Master Smith' },
  { min: 90, title: 'Journeyman Smith' },
  { min: 60, title: 'Apprentice Smith' },
  { min: 0, title: 'First-Day Helper' },
];

export function rankFor(score) {
  for (const rank of RANKS) {
    if (score >= rank.min) return rank.title;
  }
  return RANKS[RANKS.length - 1].title;
}
