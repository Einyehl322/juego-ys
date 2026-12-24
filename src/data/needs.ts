/** Todo va de 0 (bien) a 100. Cambios por minuto de juego. */
export const NEEDS = {
  hungerPerMinute: 0.035,
  thirstPerMinute: 0.058,
  fatiguePerMinute: 0.083,
  /** Durmiendo se gasta menos y se descansa. */
  asleepFactor: 0.5,
  restPerMinute: 0.2,
  /** Valor en el que empieza cada nivel de gravedad, del 1 al 4. */
  levels: [40, 60, 80, 95],
  start: { hunger: 15, thirst: 20, fatigue: 5 },
  /** Vida que se pierde por segundo en el nivel 4. */
  starving: 0.05,
  dehydrated: 0.12,
  /** Efectos por nivel, de 0 a 4. */
  hungerStrength: [1, 0.95, 0.85, 0.7, 0.55],
  fatigueStrength: [1, 0.95, 0.85, 0.7, 0.6],
  thirstRecovery: [1, 0.85, 0.65, 0.4, 0.25],
  fatigueRecovery: [1, 0.9, 0.7, 0.5, 0.35],
  /** Con mucho cansancio se cierra el campo de visión. */
  fatigueVision: [1, 1, 0.9, 0.75, 0.6],
  /** Desde este nivel de hambre o sed, las heridas no se curan solas. */
  noHealingLevel: 2,
} as const

export const SLEEP = {
  /** Hace falta algo de cansancio para dormirse. */
  minFatigue: 25,
  /** El reloj corre estas veces más rápido si todos duermen. */
  speed: 40,
  /** Un zombie que persigue a esta distancia no deja dormir. */
  safeDistance: 8,
} as const
