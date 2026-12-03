// main.js — boot and the one loop: read the seed and the shot, wire input to the game,
// and paint. ?seed=N fixes the game. ?shot=start|play|forge|end stages that scene instead
// of running the loop, paints it, and sets window.__shotReady for a screenshot.
import { BEST_KEY } from './config.js';
import { createRandom } from './random.js';
import {
  addTile, backspace, clearSpelling, createGame, forge, meltTile, removeSpelled,
  rerollCommissions, selectCommission, typeLetter,
} from './forge.js';
import { createRenderer } from './render.js';
import { attachInput } from './input.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const root = document.getElementById('root');
const renderer = createRenderer(root);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

let game = createGame(createRandom(seed), readBest());
let ui = { screen: 'title', meltMode: false, showHowto: false };

function paint() {
  renderer.render(game, ui);
}

function dispatch(action) {
  if (ui.screen === 'title') {
    if (action.type === 'start') ui.screen = 'play';
    else if (action.type === 'howto') ui.showHowto = true;
    else if (action.type === 'closeHowto') ui.showHowto = false;
    paint();
    return;
  }
  if (ui.screen === 'over') {
    if (action.type === 'again') {
      game = createGame(createRandom(Math.floor(Math.random() * 4294967296)), game.best);
      ui = { screen: 'play', meltMode: false, showHowto: false };
    } else if (action.type === 'howto') ui.showHowto = true;
    else if (action.type === 'closeHowto') ui.showHowto = false;
    paint();
    return;
  }
  switch (action.type) {
    case 'commission': selectCommission(game, action.index); break;
    case 'tile': addTile(game, action.index); break;
    case 'melt': meltTile(game, action.index); break;
    case 'spelled': removeSpelled(game, action.index); break;
    case 'letter': typeLetter(game, action.letter); break;
    case 'backspace': backspace(game); break;
    case 'clear': clearSpelling(game); break;
    case 'forge': forge(game); break;
    case 'meltMode': ui.meltMode = !ui.meltMode; break;
    case 'reroll': rerollCommissions(game); break;
    case 'howto': ui.showHowto = true; break;
    case 'closeHowto': ui.showHowto = false; ui.meltMode = false; break;
    default: break;
  }
  paint();
}

attachInput(root, dispatch);

if (shot) {
  ui = stageShot(shot, game);
  paint();
  window.__shotReady = true;
} else {
  paint();
}
