import { MAP, WALL_HEIGHT, WALL_THICKNESS, type BuildingData, type PlaceKind } from '../data/map'
import { LOOT, type LootPlace } from '../data/loot'
import { PROP_HEIGHT, type PropKind } from '../data/props'
import type { GameState, Vec2 } from './state'

/** Rectángulo en el suelo, en metros. */
export interface Rect {
  minX: number
  maxX: number
  minZ: number
  maxZ: number
}

export interface WallPiece {
  rect: Rect
  bottom: number
  top: number
  material: 'wall' | 'glass'
}

/** Una pared completa. El render la baja entera cuando estorba la vista. */
export interface Wall {
  axis: 'x' | 'z'
  at: number
  pieces: WallPiece[]
}

export interface Door {
  id: string
  axis: 'x' | 'z'
  at: number
  from: number
  to: number
  center: Vec2
  rect: Rect
}

export interface Prop {
  kind: PropKind
  rect: Rect
}

export interface Building {
  id: string
  place: PlaceKind
  rect: Rect
  walls: Wall[]
  doors: Door[]
  props: Prop[]
}

/** Mueble que se puede registrar. */
export interface MapContainer {
  id: string
  kind: PropKind
  place: LootPlace
  rect: Rect
}

/** Mueble que se usa sin abrirlo. */
export interface Fixture {
  id: string
  kind: 'sink' | 'bed'
  rect: Rect
}

export interface GameMap {
  bounds: Rect
  buildings: Building[]
  props: Prop[]
  doors: Door[]
  /** Todo lo que nunca se mueve y bloquea el paso. */
  colliders: Rect[]
  /** Lo que puede tapar la vista, con su altura. Las ventanas no tapan. */
  sightBlockers: { rect: Rect; top: number }[]
  containers: MapContainer[]
  containersById: Record<string, MapContainer>
  fixtures: Fixture[]
}

const SILL = 0.9
const WINDOW_TOP = 2
const DOOR_TOP = 2.1

/** El plano nunca cambia durante la partida: por eso no va en el estado. */
export const GAME_MAP: GameMap = buildMap()

export function contains(rect: Rect, x: number, z: number, margin = 0): boolean {
  return (
    x >= rect.minX - margin && x <= rect.maxX + margin && z >= rect.minZ - margin && z <= rect.maxZ + margin
  )
}

export function isClosed(state: Readonly<GameState>, doorId: string): boolean {
  return !state.doors[doorId]?.open
}

function buildMap(): GameMap {
  const colliders: Rect[] = []
  const buildings = MAP.buildings.map((data) => buildBuilding(data, colliders))
  const props = MAP.props.map(([kind, minX, minZ, maxX, maxZ]) => ({
    kind,
    rect: { minX, minZ, maxX, maxZ },
  }))
  colliders.push(...props.map((prop) => prop.rect))
  const containers: MapContainer[] = []
  const fixtures: Fixture[] = []
  const register = (owner: string, place: LootPlace, list: Prop[]) => {
    list.forEach(({ kind, rect }, index) => {
      const id = `${owner}-${kind}-${index}`
      if (LOOT[place][kind]) containers.push({ id, kind, place, rect })
      if (kind === 'sink' || kind === 'bed') fixtures.push({ id, kind, rect })
    })
  }
  for (const building of buildings) register(building.id, building.place, building.props)
  register('outdoors', 'outdoors', props)

  const sightBlockers = [
    ...buildings.flatMap((b) => b.walls.flatMap((wall) => wall.pieces)).filter((piece) => piece.bottom === 0),
    ...[...props, ...buildings.flatMap((b) => b.props)]
      // Un poste es demasiado delgado para esconderse.
      .filter((prop) => prop.kind !== 'lamp')
      .map((prop) => ({ rect: prop.rect, top: PROP_HEIGHT[prop.kind] })),
  ]
  return {
    bounds: MAP.bounds,
    buildings,
    props,
    colliders,
    sightBlockers,
    containers,
    containersById: Object.fromEntries(containers.map((container) => [container.id, container])),
    fixtures,
    doors: buildings.flatMap((b) => b.doors),
  }
}

function buildBuilding(data: BuildingData, colliders: Rect[]): Building {
  const { id, place, x, z, width, depth, mirror } = data
  /** Convierte un tramo este-oeste del plano a coordenadas del mundo. */
  const spanX = (from: number, to: number): [number, number] =>
    mirror ? [x + width - to, x + width - from] : [x + from, x + to]
  const spanZ = (from: number, to: number): [number, number] => [z + from, z + to]

  const doors: Door[] = []
  const walls = data.walls.map((wall): Wall => {
    const { axis } = wall
    const span = axis === 'x' ? spanX : spanZ
    const at = axis === 'x' ? z + wall.at : spanX(wall.at, wall.at)[0]
    const pieces: WallPiece[] = []

    const rectOf = (from: number, to: number, thickness: number): Rect => {
      const half = thickness / 2
      return axis === 'x'
        ? { minX: from, maxX: to, minZ: at - half, maxZ: at + half }
        : { minX: at - half, maxX: at + half, minZ: from, maxZ: to }
    }
    const add = (from: number, to: number, bottom: number, top: number, material: 'wall' | 'glass' = 'wall') => {
      if (to - from > 1e-6) pieces.push({ rect: rectOf(from, to, WALL_THICKNESS), bottom, top, material })
    }
    const solid = (from: number, to: number) => {
      if (to - from > 1e-6) colliders.push(rectOf(from, to, WALL_THICKNESS))
    }

    let [start, end] = span(wall.from, wall.to)
    // Las esquinas se solapan para que no queden huecos.
    start -= WALL_THICKNESS / 2
    end += WALL_THICKNESS / 2
    const openings = wall.openings
      .map(({ kind, from, to }) => ({ kind, span: span(from, to) }))
      .sort((a, b) => a.span[0] - b.span[0])

    let cursor = start
    let solidFrom = start
    for (const { kind, span: [from, to] } of openings) {
      add(cursor, from, 0, WALL_HEIGHT)
      cursor = to
      if (kind === 'window') {
        add(from, to, 0, SILL)
        add(from, to, SILL, WINDOW_TOP, 'glass')
        add(from, to, WINDOW_TOP, WALL_HEIGHT)
        continue
      }
      add(from, to, DOOR_TOP, WALL_HEIGHT)
      solid(solidFrom, from)
      solidFrom = to
      if (kind === 'door') {
        const middle = (from + to) / 2
        doors.push({
          id: `${id}-door-${doors.length + 1}`,
          axis,
          at,
          from,
          to,
          center: axis === 'x' ? { x: middle, z: at } : { x: at, z: middle },
          rect: rectOf(from, to, 0.12),
        })
      }
    }
    add(cursor, end, 0, WALL_HEIGHT)
    solid(solidFrom, end)
    return { axis, at, pieces }
  })

  const props = data.props.map(([kind, fromX, fromZ, toX, toZ]): Prop => {
    const [minX, maxX] = spanX(fromX, toX)
    const [minZ, maxZ] = spanZ(fromZ, toZ)
    return { kind, rect: { minX, maxX, minZ, maxZ } }
  })
  colliders.push(...props.map((prop) => prop.rect))

  return { id, place, rect: { minX: x, maxX: x + width, minZ: z, maxZ: z + depth }, walls, doors, props }
}
