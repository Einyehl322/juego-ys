import type { ItemId } from './items'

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
  /** Se cura despacio si pasa un rato sin recibir golpes. */
  healDelay: 10,
  healPerSecond: 0.15,
  energy: 100,
  runEnergy: 9,
  restEnergy: 13,
  moveEnergy: 7,
  /** Al agotarse, no puede correr hasta recuperar esto. */
  exhaustedUntil: 30,
  /** Distancia máxima al centro de una puerta para usarla. */
  reach: 1.5,
  /** Metros hasta el borde de un mueble para usarlo. */
  useReach: 0.75,
} as const

export const STARTING_ITEMS: ItemId[] = ['water', 'crackers', 'bandage']
