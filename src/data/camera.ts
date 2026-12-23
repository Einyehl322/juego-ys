export const CAMERA = {
  /** Inclinación respecto al suelo, en grados (DISENO.md pide 50-55). */
  pitchDegrees: 52,
  /** Giro alrededor del personaje, en grados. */
  yawDegrees: 45,
  /** Metros de mundo visibles de arriba a abajo, sin zoom. */
  viewHeight: 7,
  minZoom: 0.65,
  maxZoom: 1.5,
  /** Suavizado del seguimiento: más alto, más pegada al personaje. */
  followRate: 5,
  /** Metros que se adelanta hacia donde mira el personaje. */
  lookAhead: 0.9,
} as const
