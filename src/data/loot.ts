import type { ItemId } from './items'
import type { PlaceKind } from './map'
import type { PropKind } from './props'

export interface LootTable {
  /** Cuántos objetos salen, como mínimo y como máximo. */
  rolls: [number, number]
  /** Objeto y cuántas papeletas tiene en el sorteo. */
  items: [ItemId, number][]
}

export type LootPlace = PlaceKind | 'outdoors'

const KITCHEN: LootTable = {
  rolls: [2, 4],
  items: [['beans', 4], ['tuna', 3], ['soup', 3], ['crackers', 4], ['canOpener', 2], ['knife', 2], ['emptyBottle', 2]],
}
const FRIDGE: LootTable = { rolls: [2, 4], items: [['apple', 4], ['juice', 4], ['water', 4], ['soda', 3]] }
const CLOSET: LootTable = {
  rolls: [0, 2],
  items: [['bandage', 3], ['bat', 2], ['hikingBag', 1], ['chocolate', 2], ['hammer', 1]],
}
const SHOP_SHELF: LootTable = {
  rolls: [1, 4],
  items: [['crackers', 4], ['chocolate', 4], ['peanuts', 4], ['soda', 4], ['beans', 2], ['soup', 2], ['tuna', 2]],
}

/** Qué puede haber en cada mueble según el lugar. Lo que no está, no se registra. */
export const LOOT: Record<LootPlace, Partial<Record<PropKind, LootTable>>> = {
  house: {
    counter: KITCHEN,
    fridge: FRIDGE,
    wardrobe: CLOSET,
    nightstand: { rolls: [0, 2], items: [['chocolate', 2], ['bandage', 3], ['water', 2], ['peanuts', 1]] },
  },
  shop: {
    shelf: SHOP_SHELF,
    rack: SHOP_SHELF,
    fridge: { rolls: [3, 5], items: [['soda', 4], ['juice', 3], ['water', 5]] },
    counter: { rolls: [1, 2], items: [['chocolate', 4], ['bat', 1], ['canOpener', 1], ['peanuts', 2]] },
    crate: { rolls: [1, 3], items: [['beans', 4], ['water', 3], ['soup', 3], ['canOpener', 1]] },
  },
  pharmacy: {
    shelf: { rolls: [1, 3], items: [['bandage', 5], ['water', 1], ['chocolate', 1]] },
    rack: { rolls: [1, 3], items: [['bandage', 6], ['medkit', 1]] },
    counter: { rolls: [1, 2], items: [['bandage', 3], ['medkit', 1], ['chocolate', 2]] },
    crate: { rolls: [1, 2], items: [['bandage', 3], ['medkit', 2]] },
  },
  outdoors: {
    car: { rolls: [0, 2], items: [['water', 2], ['hammer', 1], ['wrench', 1], ['peanuts', 2], ['bandage', 1], ['soda', 2]] },
    crate: { rolls: [0, 2], items: [['hammer', 1], ['emptyBottle', 3], ['beans', 1]] },
  },
}

/** Siempre hay al menos uno, en un mueble de estos al azar. */
export const GUARANTEED: { item: ItemId; place: LootPlace; kind: PropKind }[] = [
  { item: 'canOpener', place: 'house', kind: 'counter' },
  { item: 'water', place: 'house', kind: 'fridge' },
  { item: 'medkit', place: 'pharmacy', kind: 'crate' },
]
