// Small seeded random numbers, so a screenshot seed always deals the same
// rounds. mulberry32 is tiny, fast and good enough for shuffling a word bank.

export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A fresh 32-bit seed from the clock and Math.random, for real play. */
export function randomSeed() {
  return ((Date.now() % 2147483647) ^ (Math.floor(Math.random() * 2147483647) >>> 0)) >>> 0;
}

/** Fisher-Yates shuffle of a copy, driven by `rng`. */
export function shuffle(list, rng) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}
