// shots.js — the screenshot scenes behind ?shot=start|play|forge|end. Each one drives the
// real game forward with a fixed seed, so the frame is what a real game looks like and the
// same seed always gives the same frame.
import { ROUNDS } from './config.js';
import { addTile, backspace, forge, selectCommission, typeLetter } from './forge.js';

/** Play one whole round the obvious way: take the first commission the tray can spell. */
function autoplayRound(game) {
  const index = game.commissions.findIndex((c) => c.forgeable);
  if (index === -1) return false;
  selectCommission(game, index);
  const word = game.commissions[index].word;
  for (const letter of word) typeLetter(game, letter);
  return forge(game).ok;
}

export function stageShot(name, game) {
  if (name === 'play') {
    autoplayRound(game);
    autoplayRound(game);
    // Round 3: a commission half-spelled, after one wrong strike that left a hint behind.
    const index = game.commissions.findIndex((c) => c.forgeable);
    if (index !== -1) {
      selectCommission(game, index);
      const word = game.commissions[index].word;
      for (let i = 0; i < word.length - 1; i += 1) typeLetter(game, word[i]);
      const wrong = game.tray.find((tile) => !tile.spent && tile.letter !== word[word.length - 1]);
      if (wrong) {
        addTile(game, game.tray.indexOf(wrong));
        forge(game);
        backspace(game);
      }
    }
    return { screen: 'play', meltMode: false, showHowto: false };
  }
  if (name === 'forge') {
    autoplayRound(game);
    autoplayRound(game);
    autoplayRound(game);
    return { screen: 'play', meltMode: false, showHowto: false };
  }
  if (name === 'end') {
    for (let round = 0; round < ROUNDS; round += 1) autoplayRound(game);
    return { screen: 'over', meltMode: false, showHowto: false };
  }
  return { screen: 'title', meltMode: false, showHowto: false };
}
