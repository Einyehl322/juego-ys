/** El id es lo que se guarda; el nombre visible está en los textos. */
export const NUBI_SKINS = ['original', 'menta', 'durazno', 'galaxia', 'caramelo', 'algodon', 'abejita', 'reina'] as const

export type NubiSkin = (typeof NUBI_SKINS)[number]

/** Salto y saludo. Segundos y metros. */
export const GESTURES = {
  jump: { seconds: 0.68, height: 0.8, energy: 4, landingNoise: 5 },
  wave: { seconds: 1.4 },
} as const

export type GestureKind = keyof typeof GESTURES
