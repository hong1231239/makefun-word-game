// input.js — every way a player talks to the game: clicks, taps and keys.
// Clicks are delegated from the root (the renderer rebuilds the board often), keys are
// listened for on the window. Everything arrives as one action object for main.js to route.
export function attachInput(root, dispatch) {
  root.addEventListener('click', (event) => {
    const target = event.target.closest('[data-action]');
    if (!target) return;
    const action = target.dataset.action;
    const index = target.dataset.index === undefined ? undefined : Number(target.dataset.index);
    if (action === 'tile') dispatch({ type: 'tile', index });
    else if (action === 'melt') dispatch({ type: 'melt', index });
    else if (action === 'spelled') dispatch({ type: 'spelled', index });
    else if (action === 'commission') dispatch({ type: 'commission', index });
    else if (action === 'forge') dispatch({ type: 'forge' });
    else if (action === 'backspace') dispatch({ type: 'backspace' });
    else if (action === 'clear') dispatch({ type: 'clear' });
    else if (action === 'meltMode') dispatch({ type: 'meltMode' });
    else if (action === 'reroll') dispatch({ type: 'reroll' });
    else if (action === 'start') dispatch({ type: 'start' });
    else if (action === 'again') dispatch({ type: 'again' });
    else if (action === 'howto') dispatch({ type: 'howto' });
    else if (action === 'closeHowto') dispatch({ type: 'closeHowto' });
  });

  window.addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const key = event.key;
    if (/^[a-zA-Z]$/.test(key)) {
      dispatch({ type: 'letter', letter: key.toUpperCase() });
    } else if (key === 'Backspace') {
      event.preventDefault();
      dispatch({ type: 'backspace' });
    } else if (key === 'Enter') {
      dispatch({ type: 'forge' });
    } else if (key === 'Escape') {
      dispatch({ type: 'closeHowto' });
    } else if (key === 'm' || key === 'M') {
      dispatch({ type: 'meltMode' });
    } else if (key === 'r' || key === 'R') {
      dispatch({ type: 'reroll' });
    }
  });
}
