// Seeded randomness for HEARSAY v2. Every game is dealt from a seed, so a
// screenshot seed always deals the same rounds and the Daily mode can deal
// the whole world the same ten words from nothing but the date.

/** mulberry32: a tiny, fast PRNG with a 32-bit state. */
export function makeRng(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) | 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t = (t + Math.imul(t ^ (t >>> 7), t | 61)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A fresh 32-bit seed from the clock and Math.random, for real play. */
export function randomSeed() {
  const fromClock = Date.now() % 2147483647;
  const fromMath = Math.floor(Math.random() * 2147483647) >>> 0;
  return (fromClock ^ fromMath) >>> 0;
}

/** Fisher–Yates shuffle of a copy of `list`, driven by `rng`. */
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

/**
 * The Daily seed for a Date: the local calendar day as a YYYYMMDD number,
 * scrambled with a fixed constant so consecutive days deal unrelated
 * rounds. Everyone who opens Daily on the same day gets the same seed —
 * and therefore the same ten words in the same order.
 */
export function dailySeed(date) {
  const y = date.getFullYear();
  const m = date.getMonth() + 1;
  const d = date.getDate();
  const dayNumber = y * 10000 + m * 100 + d;
  return (dayNumber ^ 0x5f3759df) >>> 0;
}

/** "Saturday 5 December 2026" — the label Daily mode shows for its day. */
export function dailyLabel(date) {
  return date.toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}
