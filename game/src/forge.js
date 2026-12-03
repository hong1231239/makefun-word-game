// forge.js — the game itself: rounds, commissions, the tray, spelling, forging, scoring.
// A round gives three commissions (a clue and a word to forge). The player spells the chosen
// word with the tray's tiles; forging spends those tiles, so every word reshapes the tray.
// One letter runs molten each round and pays double. Eight rounds, then the forge cools.
import {
  BEST_KEY, CLEAN_FORGE_BONUS, COMMISSIONS_PER_ROUND, MELTS_PER_ROUND,
  REROLLS_PER_ROUND, ROUNDS, TRAY_SIZE,
} from './config.js';
import { canSpell, createBag, drawTiles, missingLetters, spendLetters, wordPoints } from './letters.js';
import { lengthBonus } from './config.js';
import { randomWord } from './words.js';
import { WORDS } from './words.js';

export function createGame(random, best = 0) {
  const game = {
    random,
    bag: createBag(random),
    tray: [],
    round: 1,
    score: 0,
    best,
    commissions: [],
    hotLetter: 'E',
    selected: null,
    spelling: [],
    forged: [],
    attempts: 0,
    hintShown: false,
    meltsLeft: MELTS_PER_ROUND,
    rerollsLeft: REROLLS_PER_ROUND,
    over: false,
    lastForge: null,
    feedback: { kind: 'info', text: 'Pick a commission, then spell its word.' },
    usedWords: new Set(),
  };
  game.tray = drawTiles(game.bag, random, TRAY_SIZE).map((letter) => ({ letter, spent: false }));
  newRound(game);
  return game;
}

/** The letters still sitting in the tray, as plain strings. */
export function trayLetters(game) {
  return game.tray.filter((tile) => !tile.spent).map((tile) => tile.letter);
}

function makeCommission(game, entry) {
  const letters = trayLetters(game);
  const missing = missingLetters(entry.w, letters);
  return {
    word: entry.w,
    def: entry.d,
    points: wordPoints(entry.w, game.hotLetter, lengthBonus),
    forgeable: missing.length === 0,
    missing,
  };
}

/** A word from the list the tray can already spell (and the game has not used). */
function findForgeable(game, seen) {
  const letters = trayLetters(game);
  return WORDS.find((entry) => !game.usedWords.has(entry.w) && !seen.has(entry.w) && canSpell(entry.w, letters));
}

/** Top the tray up so `word` can be spelled, swapping out only tiles that neither `word`
 * nor the `protectedWords` need, so a word already guaranteed stays forgeable. The tray
 * always has a surplus tile to swap (it holds 14 tiles, a word at most 9 letters). */
function topUpTrayFor(game, word, protectedWords) {
  const words = [word, ...protectedWords];
  const needCount = {};
  for (const w of words) {
    const counts = {};
    for (const ch of w) counts[ch] = (counts[ch] || 0) + 1;
    for (const [ch, n] of Object.entries(counts)) needCount[ch] = Math.max(needCount[ch] || 0, n);
  }
  for (const letter of missingLetters(word, trayLetters(game))) {
    // Re-count each time: swapping one tile can turn another of its letters from surplus
    // to needed, and a tile must never be swapped twice for the same word.
    const have = {};
    for (const tile of game.tray) {
      if (!tile.spent) have[tile.letter] = (have[tile.letter] || 0) + 1;
    }
    const candidates = [];
    for (let i = 0; i < game.tray.length; i += 1) {
      const tile = game.tray[i];
      if (tile.spent) continue;
      if ((have[tile.letter] || 0) > (needCount[tile.letter] || 0)) candidates.push(i);
    }
    if (candidates.length === 0) break;
    game.random.shuffle(candidates);
    game.tray[candidates[0]].letter = letter;
  }
}

/** Draw three commissions, leaving at least two the tray can spell, so there is a choice. */
function drawCommissions(game) {
  const picked = [];
  const seen = new Set();
  while (picked.length < COMMISSIONS_PER_ROUND) {
    const entry = randomWord(game.random, new Set([...game.usedWords, ...seen]));
    if (seen.has(entry.w)) continue;
    seen.add(entry.w);
    picked.push(entry);
  }
  const build = () => picked.map((entry) => makeCommission(game, entry));
  let commissions = build();
  if (commissions.filter((c) => c.forgeable).length < 2) {
    // First try a different word the tray can already spell, for the longest unforgeable slot.
    const spare = findForgeable(game, seen);
    if (spare) {
      let worst = -1;
      for (let i = 0; i < commissions.length; i += 1) {
        if (!commissions[i].forgeable && (worst === -1 || commissions[i].word.length > commissions[worst].word.length)) worst = i;
      }
      if (worst !== -1) {
        picked[worst] = spare;
        commissions = build();
      }
    }
  }
  if (commissions.filter((c) => c.forgeable).length < 2) {
    // Then top the tray up for the two shortest commissions, shortest first, so the round
    // always offers a real choice and never leaves the player with nothing to forge.
    const sorted = [...picked].sort((a, b) => a.w.length - b.w.length);
    topUpTrayFor(game, sorted[0].w, []);
    topUpTrayFor(game, sorted[1].w, [sorted[0].w]);
    commissions = build();
  }
  for (const entry of picked) game.usedWords.add(entry.w);
  return commissions;
}

export function newRound(game) {
  const letters = trayLetters(game);
  game.hotLetter = game.random.pick(letters.length > 0 ? [...new Set(letters)] : ['E']);
  game.commissions = drawCommissions(game);
  game.selected = null;
  game.spelling = [];
  game.attempts = 0;
  game.hintShown = false;
  game.meltsLeft = MELTS_PER_ROUND;
  game.rerollsLeft = REROLLS_PER_ROUND;
  game.feedback = { kind: 'info', text: `Round ${game.round} of ${ROUNDS} — pick a commission, then spell its word.` };
}

export function targetWord(game) {
  return game.selected === null ? null : game.commissions[game.selected].word;
}

export function spellingWord(game) {
  return game.spelling.map((s) => s.letter).join('');
}

export function selectCommission(game, index) {
  if (game.over || index < 0 || index >= game.commissions.length) return;
  game.selected = index;
  clearSpelling(game);
  game.feedback = { kind: 'info', text: `Forge “${game.commissions[index].word.length} letters” — ${game.commissions[index].def}.` };
  game.lastForge = null;
}

/** Put a tray tile into the spelling, if a slot is free. */
export function addTile(game, tileIndex) {
  const target = targetWord(game);
  if (game.over || target === null) return false;
  if (game.spelling.length >= target.length) return false;
  const tile = game.tray[tileIndex];
  if (!tile || tile.spent) return false;
  tile.spent = true;
  game.spelling.push({ letter: tile.letter, tile: tileIndex });
  game.lastForge = null;
  return true;
}

/** Type a letter: take the first free tray tile that shows it. */
export function typeLetter(game, letter) {
  const target = targetWord(game);
  if (game.over || target === null) return false;
  const upper = letter.toUpperCase();
  const index = game.tray.findIndex((tile) => !tile.spent && tile.letter === upper);
  if (index === -1) return false;
  return addTile(game, index);
}

/** Take a spelled letter back to the tray. */
export function removeSpelled(game, spellIndex) {
  if (spellIndex < 0 || spellIndex >= game.spelling.length) return;
  const slot = game.spelling[spellIndex];
  game.tray[slot.tile].spent = false;
  game.spelling.splice(spellIndex, 1);
}

export function backspace(game) {
  removeSpelled(game, game.spelling.length - 1);
}

export function clearSpelling(game) {
  for (const slot of game.spelling) game.tray[slot.tile].spent = false;
  game.spelling = [];
}

/** Melt a tray tile: discard it and draw a fresh one. At most three melts a round. */
export function meltTile(game, tileIndex) {
  if (game.over || game.meltsLeft <= 0) return false;
  const tile = game.tray[tileIndex];
  if (!tile || tile.spent) return false;
  tile.letter = drawTiles(game.bag, game.random, 1)[0];
  game.meltsLeft -= 1;
  game.commissions = game.commissions.map((c) => {
    const letters = trayLetters(game);
    const missing = missingLetters(c.word, letters);
    return { ...c, forgeable: missing.length === 0, missing };
  });
  game.feedback = { kind: 'info', text: `Melted a tile — ${game.meltsLeft} melt${game.meltsLeft === 1 ? '' : 's'} left this round.` };
  return true;
}

/** Swap the three commissions for fresh ones. Once a round. */
export function rerollCommissions(game) {
  if (game.over || game.rerollsLeft <= 0) return false;
  game.rerollsLeft -= 1;
  game.commissions = drawCommissions(game);
  game.selected = null;
  clearSpelling(game);
  game.lastForge = null;
  game.feedback = { kind: 'info', text: 'Fresh commissions — pick one and spell its word.' };
  return true;
}

/** How many letters of the spelling sit in the right place of the target. */
function rightPlaceCount(spelled, target) {
  let count = 0;
  for (let i = 0; i < Math.min(spelled.length, target.length); i += 1) {
    if (spelled[i] === target[i]) count += 1;
  }
  return count;
}

/**
 * Strike the anvil: forge the spelled word. A match scores and spends the tiles; a miss
 * tells how many letters sit in the right place and, the first time, the first letter.
 */
export function forge(game) {
  const target = targetWord(game);
  if (game.over || target === null) return { ok: false };
  const spelled = spellingWord(game);
  if (spelled.length < target.length) {
    game.feedback = { kind: 'bad', text: `Fill every slot first — ${target.length - spelled.length} letter${target.length - spelled.length === 1 ? '' : 's'} to go.` };
    return { ok: false };
  }
  if (spelled !== target) {
    game.attempts += 1;
    const right = rightPlaceCount(spelled, target);
    let text = `Not the commission — ${right} of ${target.length} letters sit in the right place.`;
    if (!game.hintShown) {
      game.hintShown = true;
      text += ` Hint: it starts with “${target[0]}”.`;
    }
    game.feedback = { kind: 'bad', text };
    return { ok: false };
  }
  const clean = game.attempts === 0;
  const points = wordPoints(target, game.hotLetter, lengthBonus) + (clean ? CLEAN_FORGE_BONUS : 0);
  game.score += points;
  game.forged.push({ word: target, points });
  game.lastForge = { word: target, points, clean };
  game.feedback = {
    kind: 'good',
    text: `FORGED! ${target} — ${points} points${clean ? ' (clean forge +5)' : ''}.`,
  };
  // Spend the spelled tiles, refill the tray, and move on.
  const spent = new Set(game.spelling.map((s) => s.tile));
  game.tray = game.tray.filter((tile, i) => !spent.has(i));
  const fresh = drawTiles(game.bag, game.random, TRAY_SIZE - game.tray.length)
    .map((letter) => ({ letter, spent: false }));
  game.tray = [...game.tray, ...fresh];
  game.spelling = [];
  game.selected = null;
  if (game.round >= ROUNDS) {
    game.over = true;
    if (game.score > game.best) {
      game.best = game.score;
      try { window.localStorage.setItem(BEST_KEY, String(game.best)); } catch { /* storage off */ }
    }
  } else {
    game.round += 1;
    newRound(game);
    // Keep the forge news on top of the new round's line.
    game.feedback = { kind: 'good', text: `FORGED! ${target} — ${points} points. Round ${game.round} of ${ROUNDS}.` };
  }
  return { ok: true, points };
}

export function bestWord(game) {
  if (game.forged.length === 0) return null;
  return game.forged.reduce((best, entry) => (entry.points > best.points ? entry : best), game.forged[0]);
}
