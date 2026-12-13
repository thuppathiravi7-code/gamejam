/**
 * Deterministic Seeded PRNG & Array Utilities (Mulberry32)
 */
export function createRng(seed = Date.now()) {
  let state = (Number.isInteger(seed) ? seed : 0x6d2b79f5) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffleArray(items, rng = Math.random) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function dealFromPool(pool, count, rng = Math.random) {
  const result = [];
  while (result.length < count) {
    result.push(...shuffleArray(pool, rng));
  }
  return result.slice(0, count);
}
