import type { WeaponId } from './combat'

export type ItemCategory = 'food' | 'drink' | 'health' | 'weapon' | 'bag' | 'other'

export interface ItemData {
  category: ItemCategory
  /** Kilos. */
  weight: number
  /** Litros que ocupa. */
  volume: number
  /** Puntos que quita de hambre y de sed. */
  food?: number
  water?: number
  heal?: number
  /** Lata: pide abrelatas, o abrirla a golpes. */
  canned?: boolean
  /** Lo que queda después de usarlo. */
  leaves?: ItemId
  weapon?: Exclude<WeaponId, 'fists'>
  /** Litros que permite cargar si se lleva puesta. */
  capacity?: number
}

export type ItemId =
  | 'beans' | 'tuna' | 'soup' | 'crackers' | 'chocolate' | 'apple' | 'peanuts'
  | 'water' | 'emptyBottle' | 'soda' | 'juice'
  | 'bandage' | 'medkit'
  | 'crowbar' | 'wrench' | 'bat' | 'hammer' | 'knife'
  | 'courierBag' | 'hikingBag'
  | 'canOpener'

export const ITEMS: Record<ItemId, ItemData> = {
  beans: { category: 'food', weight: 0.45, volume: 0.5, food: 38, canned: true },
  tuna: { category: 'food', weight: 0.2, volume: 0.25, food: 24, canned: true },
  soup: { category: 'food', weight: 0.4, volume: 0.45, food: 26, water: 14, canned: true },
  crackers: { category: 'food', weight: 0.2, volume: 0.7, food: 18, water: -4 },
  chocolate: { category: 'food', weight: 0.1, volume: 0.15, food: 14 },
  apple: { category: 'food', weight: 0.2, volume: 0.3, food: 10, water: 7 },
  peanuts: { category: 'food', weight: 0.25, volume: 0.35, food: 22, water: -5 },
  water: { category: 'drink', weight: 0.65, volume: 0.7, water: 45, leaves: 'emptyBottle' },
  emptyBottle: { category: 'other', weight: 0.05, volume: 0.7 },
  soda: { category: 'drink', weight: 0.35, volume: 0.35, water: 24, food: 5 },
  juice: { category: 'drink', weight: 0.5, volume: 0.5, water: 32, food: 5 },
  bandage: { category: 'health', weight: 0.05, volume: 0.15, heal: 30 },
  medkit: { category: 'health', weight: 0.7, volume: 1.8, heal: 75 },
  crowbar: { category: 'weapon', weight: 1.8, volume: 1.5, weapon: 'crowbar' },
  wrench: { category: 'weapon', weight: 1.7, volume: 1.2, weapon: 'wrench' },
  bat: { category: 'weapon', weight: 1, volume: 2, weapon: 'bat' },
  hammer: { category: 'weapon', weight: 0.9, volume: 0.8, weapon: 'hammer' },
  knife: { category: 'weapon', weight: 0.3, volume: 0.3, weapon: 'knife' },
  courierBag: { category: 'bag', weight: 0.8, volume: 6, capacity: 16 },
  hikingBag: { category: 'bag', weight: 1.4, volume: 9, capacity: 26 },
  canOpener: { category: 'other', weight: 0.1, volume: 0.15 },
}

export const CARRY = {
  /** Kilos cómodos; cada personaje lo multiplica. */
  weight: 12.5,
  /** Litros en los bolsillos, sin mochila. */
  pockets: 4,
  /** A partir de esta sobrecarga no se puede correr. */
  noRunAt: 1.25,
  /** A partir de esta, la espalda duele: se pierde vida. */
  hurtsAt: 1.5,
  damagePerSecond: 0.12,
  /** No se puede levantar más. */
  maxAt: 2,
} as const

/** Segundos que toma cada cosa. */
export const TASK_SECONDS = {
  search: 2,
  take: 0.45,
  store: 0.35,
  eat: 2.5,
  drink: 1.6,
  forceCan: 5,
  heal: 3.2,
  equip: 0.7,
  tap: 2.2,
} as const

/** Abrir una lata a golpes desperdicia parte y hace ruido. */
export const FORCED_CAN = { keeps: 0.55, noise: 7 } as const
