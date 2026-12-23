export const CAMERA = {
  /** Inclinación respecto al suelo, en grados (DISENO.md pide 50-55). */
  pitchDegrees: 52,
  /** Giro alrededor del personaje, en grados. */
  yawDegrees: 45,
  /** Metros de mundo visibles de arriba a abajo. */
  viewHeight: 6.5,
  /** Suavizado del seguimiento: más alto, más pegada al personaje. */
  followRate: 6,
} as const
