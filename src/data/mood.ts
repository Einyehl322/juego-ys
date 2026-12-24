/** Cuándo se nota cada estado de ánimo. Distancias en metros. */
export const MOOD = {
  /** Un zombie a la vista que la persigue. */
  scaredChased: 9,
  /** Un zombie a la vista que aún no la nota. */
  scaredNear: 5,
  /** Tan cerca que lo siente aunque no lo vea. */
  scaredTouching: 2,
  /** Parte de la energía por debajo de la cual jadea. */
  breathlessBelow: 0.3,
  /** Parte de la vida por debajo de la cual se la ve triste. */
  sadBelow: 0.5,
  /** Segundos que dura como mínimo cada estado, para que no parpadee. */
  holdSeconds: 1.5,
} as const
