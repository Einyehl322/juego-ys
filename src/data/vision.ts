/** Lo que ve el jugador. Distancias en metros. */
export const VISION = {
  range: 18,
  /** Mitad del cono, en grados. */
  halfAngleDegrees: 65,
  /** Muy cerca se percibe todo alrededor, incluso detrás. */
  nearRadius: 1.8,
} as const

/** Altura de los ojos: lo que sea más alto tapa. */
export const BODY_HEIGHT = { standing: 1.5, crouched: 0.75 } as const
