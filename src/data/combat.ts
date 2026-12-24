/** Armas. Distancias en metros, tiempos en segundos. */
export const WEAPONS = {
  crowbar: { damage: 26, reach: 1.35, uses: 90 },
  wrench: { damage: 30, reach: 1.2, uses: 110 },
  bat: { damage: 25, reach: 1.45, uses: 55 },
  hammer: { damage: 24, reach: 1.1, uses: 120 },
  knife: { damage: 20, reach: 1, uses: 40 },
  fists: { damage: 9, reach: 1.05, uses: Infinity },
} as const

export type WeaponId = keyof typeof WEAPONS

/** at: cuándo da el golpe; total: cuándo se puede hacer otra cosa. */
export const ACTIONS = {
  swing: { at: 0.18, total: 0.5, energy: 7 },
  shove: { at: 0.12, total: 0.45, energy: 9 },
  finish: { at: 0.38, total: 0.8, energy: 9 },
} as const

export type ActionKind = keyof typeof ACTIONS

export const COMBAT = {
  /** Segundos manteniendo el botón hasta la carga completa. */
  chargeTime: 0.9,
  /** Un golpe cargado hace hasta este múltiplo de daño y de energía. */
  chargeDamage: 2.3,
  chargeEnergy: 2,
  /** Mitad del arco que alcanza el golpe, en grados. */
  halfArcDegrees: 60,
  /** El personaje se gira solo hacia un zombie que esté a esta distancia. */
  aimDistance: 2.1,
  finishDamage: 90,
  finishReach: 1.45,
  shoveReach: 1.3,
  shoveTargets: 3,
  hitStagger: 0.55,
  shoveStagger: 0.9,
  shoveSpeed: 4.2,
  hitSpeed: 1.8,
  shoveKnockdown: 0.35,
  chargedKnockdown: 0.6,
  downTime: { min: 2.6, max: 4.2 },
  /** Probabilidad de que al caer ya no pueda levantarse y se arrastre. */
  crippleChance: 0.12,
  /** Sin energía se pega más flojo y más lento. */
  tiredDamage: 0.5,
  tiredSpeed: 0.65,
  /** Velocidad al moverse mientras se golpea o se carga. */
  actionMove: 0.45,
  hitNoise: 6,
} as const
