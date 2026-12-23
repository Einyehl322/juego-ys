/** Radio en metros al que se oye cada cosa, sin paredes de por medio. */
export const NOISE = {
  crouch: 2,
  walk: 5,
  jog: 8,
  run: 12,
  door: 4,
  /** Cada pared o puerta cerrada deja pasar esta parte del ruido. */
  wallFactor: 0.55,
  maxWalls: 2,
} as const

/** Metros que avanza cada paso. */
export const STEP_LENGTH = { crouch: 0.55, walk: 0.7, jog: 1, run: 1.35 } as const
