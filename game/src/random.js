// random.js — a tiny seeded random source so a screenshot seed always stages the same game.
export function createRandom(seed) {
  let state = seed >>> 0;
  if (state === 0) state = 0x9e3779b9;
  function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function int(n) {
    return Math.floor(next() * n);
  }
  function pick(array) {
    return array[int(array.length)];
  }
  function shuffle(array) {
    for (let i = array.length - 1; i > 0; i -= 1) {
      const j = int(i + 1);
      const tmp = array[i];
      array[i] = array[j];
      array[j] = tmp;
    }
    return array;
  }
  return { next, int, pick, shuffle };
}
