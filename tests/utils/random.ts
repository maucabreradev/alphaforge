/**
 * Create a deterministic linear congruential generator.
 *
 * The returned function produces values in [0, 1). The generator is fully
 * deterministic for a given seed, which makes randomized regression tests
 * reproducible without depending on Math.random.
 */
export function createSeededRandom(seed: number): () => number {
  // 32-bit integer state. Classic Numerical Recipes LCG parameters.
  let state = seed >>> 0;

  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}
