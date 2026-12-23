/** Azar con semilla: la misma partida guardada continúa igual. */
export function random(state: { seed: number }): number {
  state.seed = (state.seed + 0x6d2b79f5) | 0
  let t = state.seed
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

export function randomBetween(state: { seed: number }, min: number, max: number): number {
  return min + random(state) * (max - min)
}
