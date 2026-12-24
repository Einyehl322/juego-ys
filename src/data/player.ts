/** Balance del movimiento. Distancias en metros, tiempos en segundos. */
export const PLAYER = {
  crouchSpeed: 1.1,
  walkSpeed: 1.6,
  jogSpeed: 3.4,
  runSpeed: 5,
  /** Inclinación del joystick (0 a 1) a partir de la cual trota. */
  jogThreshold: 0.75,
  acceleration: 14,
  /** Velocidad máxima de giro, en radianes por segundo. */
  turnSpeed: 10,
  radius: 0.3,
  health: 100,
  /** Distancia máxima al centro de una puerta para usarla. */
  reach: 1.5,
} as const
