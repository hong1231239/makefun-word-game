// render.js — the forge you see: builds the board once, then paints the game's state onto it.
// Everything a screenshot shows comes from here: the commissions, the molten letter, the
// spelling slots, the tray, the feedback line, and the title and end screens.
import { ROUNDS } from './config.js';
import { bestWord } from './forge.js';
import { rankFor } from './config.js';
import { letterValue } from './letters.js';

const HOW_TO = `
  <p class="tagline">You are the wordsmith. The forge is hot, the tray is full of letters,
  and every word you hammer out spends the letters it is made of.</p>
  <ol class="rules">
    <li><b>Pick a commission.</b> Each card is a clue to a word. Its points are the letters it pays.</li>
    <li><b>Spell it with the tray.</b> Click tiles or type — every letter you use is spent.</li>
    <li><b>Forge it.</b> A right word scores and the tray refills. A wrong one tells you how many
    letters already sit in the right place, and reveals the first letter.</li>
    <li><b>Mind the molten letter.</b> Each round one letter glows — words using it pay double for it.
    Melt a tile (up to 3 a round) or swap the commissions (once) when the tray fights you.</li>
  </ol>
  <p class="twist"><b>The twist:</b> letters are the resource. Forging a big word now can leave you
  short of the letters the next commission needs — so every word is a choice.</p>
  <p class="controls">Controls: click tiles or type letters · Enter forges · Backspace takes a letter back ·
  M melts a tile · R swaps the commissions · 8 rounds, then the forge cools.</p>
`;

function escapeHtml(text) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function createRenderer(root) {
  root.innerHTML = `
    <div id="app">
      <header id="hud">
        <div class="brand">WORDFORGE <span>— the word smithy</span></div>
        <div class="hud-stats">
          <span class="stat">Round <b id="round">1/${ROUNDS}</b></span>
          <span class="stat">Score <b id="score">0</b></span>
          <span class="stat">Best <b id="best">0</b></span>
          <button class="mini" data-action="howto">How to play</button>
        </div>
      </header>
      <main id="board">
        <section id="commissions" aria-label="Commissions"></section>
        <section id="hotbar"></section>
        <section id="anvil">
          <div id="forgeFlash"></div>
          <div id="slots" aria-label="Word you are spelling"></div>
          <div id="feedback" role="status"></div>
          <div id="forgeRow">
            <button class="forge-btn" data-action="forge">FORGE IT</button>
            <button class="mini" data-action="backspace">⌫ Back</button>
            <button class="mini" data-action="clear">Clear</button>
          </div>
        </section>
        <section id="trayWrap">
          <div id="trayLabel">Your letter tray — click a tile to spell, double-click a tile to melt it</div>
          <div id="tray" aria-label="Letter tray"></div>
        </section>
        <section id="rack" aria-label="Words forged"></section>
      </main>
      <div id="titleOverlay" class="overlay">
        <div class="panel">
          <h1>WORDFORGE</h1>
          <div class="subtitle">the word smithy</div>
          ${HOW_TO}
          <button class="big" data-action="start">Light the forge</button>
          <p class="best-line">Best score: <b id="titleBest">0</b></p>
        </div>
      </div>
      <div id="overOverlay" class="overlay hidden">
        <div class="panel">
          <h1>The forge cools.</h1>
          <div id="results"></div>
          <button class="big" data-action="again">Forge again</button>
        </div>
      </div>
      <div id="howtoOverlay" class="overlay hidden">
        <div class="panel">
          <h1>How to play</h1>
          ${HOW_TO}
          <button class="big" data-action="closeHowto">Back to the forge</button>
        </div>
      </div>
      <p id="status" role="status" aria-live="polite"></p>
    </div>`;

  const el = (id) => root.querySelector(`#${id}`);

  function renderCommissions(game) {
    const section = el('commissions');
    section.innerHTML = game.commissions.map((c, i) => {
      const selected = game.selected === i;
      const state = c.forgeable
        ? '<span class="ready">✓ letters ready</span>'
        : `<span class="missing">missing: ${c.missing.join(', ')}</span>`;
      return `<button class="card${selected ? ' selected' : ''}${c.forgeable ? '' : ' dim'}" data-action="commission" data-index="${i}">
        <span class="card-points">${c.points} pts</span>
        <span class="card-def">${escapeHtml(c.def)}</span>
        <span class="card-len">${c.word.length} letters</span>
        <span class="card-state">${state}</span>
      </button>`;
    }).join('');
  }

  function renderHotbar(game, ui) {
    const bar = el('hotbar');
    bar.innerHTML = `
      <span class="molten">Molten letter: <b class="hot-letter">${game.hotLetter}</b> — words using it pay double for it</span>
      <span class="spacer"></span>
      <button class="mini${ui.meltMode ? ' active' : ''}" data-action="meltMode">Melt tiles (${game.meltsLeft} left)</button>
      <button class="mini" data-action="reroll" ${game.rerollsLeft <= 0 ? 'disabled' : ''}>New commissions (${game.rerollsLeft} left)</button>`;
  }

  function renderSlots(game) {
    const slots = el('slots');
    const target = game.selected === null ? null : game.commissions[game.selected];
    if (!target) {
      slots.innerHTML = '<div class="slots-hint">Pick a commission above to see its word take shape here.</div>';
      return;
    }
    const letters = game.spelling.map((s) => s.letter);
    let html = '';
    for (let i = 0; i < target.word.length; i += 1) {
      const letter = letters[i] ?? '';
      const hot = letter === game.hotLetter;
      html += `<button class="slot${letter ? ' filled' : ''}${hot ? ' hot' : ''}" data-action="spelled" data-index="${i}" aria-label="slot ${i + 1}">${letter}</button>`;
    }
    slots.innerHTML = html;
  }

  function renderTray(game, ui) {
    const tray = el('tray');
    tray.innerHTML = game.tray.map((tile, i) => {
      const hot = !tile.spent && tile.letter === game.hotLetter;
      const action = ui.meltMode ? 'melt' : 'tile';
      return `<button class="tile${tile.spent ? ' spent' : ''}${hot ? ' hot' : ''}" data-action="${action}" data-index="${i}" ${tile.spent ? 'disabled' : ''}>${tile.spent ? '' : tile.letter}<span class="tile-value">${tile.spent ? '' : letterValue(tile.letter)}</span></button>`;
    }).join('');
    el('trayLabel').textContent = ui.meltMode
      ? 'Melt mode — click a tile to melt it and draw a fresh one'
      : 'Your letter tray — click a tile to spell, M to melt a tile';
  }

  function renderRack(game) {
    const rack = el('rack');
    if (game.forged.length === 0) {
      rack.innerHTML = '<span class="rack-empty">Nothing forged yet — your finished words will hang here.</span>';
      return;
    }
    rack.innerHTML = `<span class="rack-label">Forged:</span> ` + game.forged.map((f) => `<span class="forged-word">${f.word} <b>+${f.points}</b></span>`).join(' ');
  }

  function renderResults(game) {
    const best = bestWord(game);
    const results = el('results');
    results.innerHTML = `
      <p class="final-score">Final score <b>${game.score}</b></p>
      <p class="final-rank">Rank: <b>${rankFor(game.score)}</b></p>
      <p class="final-words">${game.forged.length === 0 ? 'No words forged this shift.' : 'Words forged: ' + game.forged.map((f) => `${f.word} (+${f.points})`).join(' · ')}</p>
      <p class="final-best">${best ? `Best word: <b>${best.word}</b> for ${best.points} points.` : ''}</p>
      <p class="final-note">Best score: <b>${game.best}</b></p>`;
  }

  function render(game, ui) {
    el('round').textContent = `${Math.min(game.round, ROUNDS)}/${ROUNDS}`;
    el('score').textContent = String(game.score);
    el('best').textContent = String(game.best);
    el('titleBest').textContent = String(game.best);
    renderCommissions(game);
    renderHotbar(game, ui);
    renderSlots(game);
    renderTray(game, ui);
    renderRack(game);
    const feedback = el('feedback');
    feedback.textContent = game.feedback.text;
    feedback.className = `feedback-${game.feedback.kind}`;
    const flash = el('forgeFlash');
    flash.textContent = game.lastForge ? `FORGED! ${game.lastForge.word} — ${game.lastForge.points} points${game.lastForge.clean ? ' · clean forge' : ''}` : '';
    flash.className = game.lastForge ? 'forge-flash' : '';
    el('status').textContent = game.feedback.text;
    const forgeBtn = root.querySelector('[data-action="forge"]');
    const target = game.selected === null ? null : game.commissions[game.selected];
    forgeBtn.disabled = !target || game.spelling.length < target.word.length || game.over;
    el('titleOverlay').classList.toggle('hidden', ui.screen !== 'title');
    el('overOverlay').classList.toggle('hidden', ui.screen !== 'over');
    el('howtoOverlay').classList.toggle('hidden', !ui.showHowto);
    if (ui.screen === 'over') renderResults(game);
    root.querySelector('#app').classList.toggle('melt-mode', ui.meltMode);
  }

  return { render };
}
