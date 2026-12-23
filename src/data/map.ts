import type { PropKind } from './props'

/** Medidas en metros. x crece al este; z crece al sur, hacia la cámara. */
export const WALL_HEIGHT = 2.6
export const WALL_THICKNESS = 0.2

export interface OpeningData {
  kind: 'door' | 'window' | 'gap'
  from: number
  to: number
}

/** Pared recta. axis 'x': corre de oeste a este, en z = at. */
export interface WallData {
  axis: 'x' | 'z'
  at: number
  from: number
  to: number
  openings: OpeningData[]
}

/** [tipo, x mínima, z mínima, x máxima, z máxima] */
export type PropData = [PropKind, number, number, number, number]

export type PlaceKind = 'house' | 'shop' | 'pharmacy'

/** Las medidas de adentro se cuentan desde la esquina noroeste. */
export interface BuildingData {
  id: string
  place: PlaceKind
  x: number
  z: number
  width: number
  depth: number
  /** Invierte el plano de este a oeste. */
  mirror?: boolean
  walls: WallData[]
  props: PropData[]
}

const door = (from: number, to: number): OpeningData => ({ kind: 'door', from, to })
const glass = (from: number, to: number): OpeningData => ({ kind: 'window', from, to })
const gap = (from: number, to: number): OpeningData => ({ kind: 'gap', from, to })
const wall = (
  axis: 'x' | 'z',
  at: number,
  from: number,
  to: number,
  ...openings: OpeningData[]
): WallData => ({ axis, at, from, to, openings })

/** Casa de 9 x 8: sala al frente; cuarto, baño y cocina atrás. */
const HOUSE_WALLS: WallData[] = [
  wall('x', 8, 0, 9, glass(1, 2.3), door(3, 4.2), glass(6, 7.6)),
  wall('x', 0, 0, 9, glass(1.4, 2.6), glass(4.5, 5.1), door(7, 8.2)),
  wall('z', 0, 0, 8, glass(5.3, 6.9)),
  wall('z', 9, 0, 8, glass(1, 2.2), glass(5.3, 6.7)),
  wall('x', 4, 0, 9, door(1.8, 3), door(4.2, 5.4), gap(6.8, 8.1)),
  wall('z', 3.8, 0, 4),
  wall('z', 5.8, 0, 4),
]

const HOUSE_PROPS: PropData[] = [
  ['bed', 0.2, 0.2, 2.2, 1.7],
  ['nightstand', 0.2, 1.9, 0.7, 2.4],
  ['wardrobe', 3.05, 0.2, 3.65, 1.6],
  ['toilet', 4, 0.2, 4.5, 0.9],
  ['sink', 4, 1.5, 4.5, 2.1],
  ['tub', 4.95, 0.2, 5.65, 1.9],
  ['counter', 5.95, 0.2, 6.55, 2.6],
  ['fridge', 8.25, 2.9, 8.85, 3.6],
  ['sofa', 0.2, 4.9, 1.1, 7.1],
  ['table', 1.9, 5.5, 2.6, 6.6],
  ['table', 6, 5.6, 7.6, 6.6],
  ['wardrobe', 5.5, 4.15, 6.6, 4.6],
]

export const MAP = {
  bounds: { minX: -24, maxX: 23, minZ: -23, maxZ: 11 },
  spawn: { x: -16.5, z: 1 },
  buildings: [
    { id: 'house-a', place: 'house', x: -22, z: -9, width: 9, depth: 8, walls: HOUSE_WALLS, props: HOUSE_PROPS },
    {
      id: 'house-b',
      place: 'house',
      x: -9,
      z: -9,
      width: 9,
      depth: 8,
      mirror: true,
      walls: HOUSE_WALLS,
      props: HOUSE_PROPS,
    },
    {
      id: 'shop',
      place: 'shop',
      x: 3,
      z: -9,
      width: 10,
      depth: 8,
      walls: [
        wall('x', 8, 0, 10, glass(0.8, 3.6), door(4.2, 5.5), glass(6.4, 9.2)),
        wall('x', 0, 0, 10, door(1, 2.2)),
        wall('z', 0, 0, 8),
        wall('z', 10, 0, 8, glass(4, 6.6)),
        wall('x', 2.4, 0, 10, door(7.6, 8.8)),
      ],
      props: [
        ['rack', 3, 0.15, 6.6, 0.7],
        ['crate', 9, 0.2, 9.8, 1],
        ['crate', 0.2, 1.4, 0.9, 2.1],
        ['shelf', 1, 3.8, 3.9, 4.4],
        ['shelf', 1, 5.6, 3.9, 6.2],
        ['shelf', 5.7, 3.8, 8.6, 4.4],
        ['counter', 6.4, 5.8, 8.8, 6.4],
        ['fridge', 0.15, 2.6, 0.8, 3.4],
      ],
    },
    {
      id: 'pharmacy',
      place: 'pharmacy',
      x: 5,
      z: -21,
      width: 8,
      depth: 8,
      walls: [
        wall('z', 8, 0, 8, glass(0.8, 2.4), door(3.2, 4.5), glass(5.4, 7.2)),
        wall('z', 0, 0, 8),
        wall('x', 0, 0, 8),
        wall('x', 8, 0, 8, glass(4, 6.4)),
        wall('z', 3, 0, 8, door(5.4, 6.6)),
      ],
      props: [
        ['rack', 0.15, 0.6, 0.7, 4.6],
        ['crate', 1.4, 0.2, 2.2, 1],
        ['rack', 3.6, 0.15, 7.2, 0.65],
        ['counter', 4.2, 1.6, 4.8, 4.4],
        ['shelf', 5, 5.7, 7, 6.3],
      ],
    },
  ] as BuildingData[],
  /** Objetos al aire libre, en coordenadas del mundo. */
  props: [
    ['car', -14, 2.4, -9.8, 4.2],
    ['car', -4.5, 6.4, -0.3, 8.2],
    ['car', 7.4, 3, 9.2, 7.2],
    ['car', 15.3, -14, 17.1, -9.8],
    ['car', 18.9, -6, 20.7, -1.8],
    ['barrier', -24, 2.2, -23.4, 4],
    ['barrier', -24, 4.4, -23.4, 6.2],
    ['barrier', -24, 6.6, -23.4, 8.4],
    ['barrier', 22.4, 2.2, 23, 4],
    ['barrier', 22.4, 4.4, 23, 6.2],
    ['barrier', 22.4, 6.6, 23, 8.4],
    ['barrier', 15.2, -23, 17, -22.4],
    ['barrier', 17.2, -23, 19, -22.4],
    ['barrier', 19.2, -23, 21, -22.4],
    ['fence', -24, -23, -23.9, 2],
    ['fence', -24, -23, 13, -22.9],
    ['fence', -11.1, -22.9, -11, -3],
    ['lamp', -20, 1.6, -19.85, 1.75],
    ['lamp', -5, 1.6, -4.85, 1.75],
    ['lamp', 11, 1.6, 11.15, 1.75],
    ['lamp', 14.6, -12, 14.75, -11.85],
    ['bush', -23, -8, -22.4, -5],
    ['bush', -20.5, -21.5, -18, -20.4],
    ['bush', -2.5, -20, -1, -18.6],
    ['crate', -8.6, -11, -7.8, -10.2],
    ['crate', 3.4, -11.4, 4.3, -10.5],
    ['crate', 4.5, -11, 5.2, -10.3],
  ] as PropData[],
}
