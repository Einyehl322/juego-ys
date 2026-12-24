/** Balance de los zombies. Metros, segundos y puntos de vida. */
export const ZOMBIE = {
  radius: 0.3,
  health: { min: 50, max: 75 },
  wanderSpeed: 0.5,
  investigateSpeed: 0.95,
  chaseSpeed: 1.75,
  crawlSpeed: 0.55,
  /** Cada uno es un poco más lento o más rápido. */
  speedVariation: 0.15,
  turnSpeed: 4,

  sightRange: 11,
  sightRangeCrouched: 5.5,
  /** De noche ven esta parte de lo normal. */
  nightSight: 0.6,
  sightHalfAngleDegrees: 55,
  /** A esta distancia te nota al instante si te ve. */
  instantSight: 2,
  /** Rapidez con la que se da cuenta: de lejos y de cerca, por segundo. */
  noticeFar: 0.5,
  noticeNear: 3,
  forgetRate: 0.3,
  /** Tiempo que sigue buscando sin verte ni oírte. */
  chaseMemory: 7,
  investigateTime: 14,

  attackRange: 0.95,
  attackReach: 1.15,
  attackWindup: 0.55,
  attackRecovery: 0.9,
  damage: { min: 9, max: 14 },
  doorDamage: 8,
  doorHitTime: 1.1,
  /** Tiempo mínimo que insiste con una puerta. */
  doorPatience: 17,
  eatTime: 25,
} as const

export const DOOR_HEALTH = 110

export const ZOMBIE_NOISE = { alert: 7, bang: 10, doorBreak: 15 } as const

export const HORDE = {
  /** Cuántos hay al empezar en la calle y en los patios. */
  start: 11,
  /** Uno solo, esperando dentro de cada uno de estos lugares. */
  indoors: [
    { x: 6, z: -7.9 },
    { x: 11, z: -15 },
    { x: -2.5, z: -7 },
  ],
  /** Metros libres alrededor del inicio de la partida. */
  startDistance: 13,
  /** Después llegan más, cada vez hasta un máximo mayor. */
  arrivalSeconds: 30,
  arrivalDistance: 15,
  growthPerDay: 5,
  max: 40,
} as const
