import * as THREE from 'three'
import { WALL_HEIGHT, type PlaceKind } from '../data/map'
import { contains, GAME_MAP, type Building, type Door, type Rect } from '../sim/map'
import type { GameState, Vec2 } from '../sim/state'
import { BoxBatch } from './BoxBatch'
import { drawProp, inset } from './props'
import type { SightShade } from './SightShade'
import { screenToWorldDirection } from './view'

const STYLE: Record<PlaceKind, { walls: number[]; floor: number; roof: number; door: number }> = {
  house: { walls: [0x9a8c76, 0x7d8a84], floor: 0x6b5846, roof: 0x6a4a40, door: 0x5a3e2b },
  shop: { walls: [0x8d8468], floor: 0x72746c, roof: 0x4f5553, door: 0x46606a },
  pharmacy: { walls: [0xa3a89e], floor: 0x868c86, roof: 0x515a56, door: 0x4a6b59 },
}

/** Alto que queda de una pared cuando estorba la vista. */
const CUT_HEIGHT = 0.25
/** Metros detrás de un edificio en los que este tapa al personaje. */
const HIDDEN_REACH = 2.3

interface BuildingView {
  building: Building
  roof: THREE.Group
  roofMaterials: THREE.MeshLambertMaterial[]
  roofOpacity: number
  walls: { axis: 'x' | 'z'; at: number; boxes: number[]; doors: DoorView[]; height: number }[]
}

interface DoorView {
  door: Door
  hinge: THREE.Group
  angle: number
}

/** Dibuja el mapa y abre los edificios cuando tapan al personaje. */
export class WorldView {
  readonly root = new THREE.Group()
  private readonly batch = new BoxBatch()
  private readonly buildings: BuildingView[]
  private readonly towardCamera: Vec2 = screenToWorldDirection({ x: 0, z: 1 })

  private readonly shade: SightShade

  constructor(shade: SightShade) {
    this.shade = shade
    this.drawGround()
    GAME_MAP.props.forEach((prop, index) => drawProp(this.batch, prop, index))
    this.buildings = GAME_MAP.buildings.map((building, index) => this.drawBuilding(building, index))
    const material = new THREE.MeshLambertMaterial()
    shade.apply(material)
    this.root.add(this.batch.build(material))
  }

  update(state: Readonly<GameState>, viewer: Vec2, deltaSeconds: number): void {
    for (const view of this.buildings) {
      const open = this.hides(view.building.rect, viewer)
      this.fadeRoof(view, open, deltaSeconds)
      for (const wall of view.walls) {
        const nearer = wall.axis === 'x' ? wall.at > viewer.z : wall.at > viewer.x
        const target = open && nearer ? CUT_HEIGHT : WALL_HEIGHT
        if (wall.height !== target) {
          wall.height = approach(wall.height, target, 14, deltaSeconds)
          for (const box of wall.boxes) this.batch.cut(box, wall.height)
        }
        for (const doorView of wall.doors) this.moveDoor(doorView, state, wall.height, deltaSeconds)
      }
    }
  }

  /** Si el edificio contiene al personaje o queda entre él y la cámara. */
  private hides(rect: Rect, { x, z }: Vec2): boolean {
    for (let distance = 0; distance <= HIDDEN_REACH; distance += 0.25) {
      if (contains(rect, x + this.towardCamera.x * distance, z + this.towardCamera.z * distance)) return true
    }
    return false
  }

  private fadeRoof(view: BuildingView, open: boolean, deltaSeconds: number): void {
    const target = open ? 0 : 1
    if (view.roofOpacity === target) return
    view.roofOpacity = approach(view.roofOpacity, target, 10, deltaSeconds)
    view.roof.visible = view.roofOpacity > 0
    for (const material of view.roofMaterials) {
      material.opacity = view.roofOpacity
      material.transparent = view.roofOpacity < 1
    }
    for (const part of view.roof.children) part.castShadow = view.roofOpacity > 0.5
  }

  private moveDoor(view: DoorView, state: Readonly<GameState>, height: number, deltaSeconds: number): void {
    const { open, health } = state.doors[view.door.id] ?? { open: false, health: 1 }
    if (health <= 0) {
      // Rota: queda tirada en el suelo.
      const alongX = view.door.axis === 'x'
      view.angle = approach(view.angle, alongX ? -1.52 : 1.52, 9, deltaSeconds)
      view.hinge.rotation.set(alongX ? view.angle : 0, 0, alongX ? 0 : view.angle)
      view.hinge.position.y = 0.06
      view.hinge.scale.y = 1
      return
    }
    const swing = view.door.axis === 'x' ? Math.PI / 2 : -Math.PI / 2
    view.angle = approach(view.angle, open ? swing * 0.95 : 0, 12, deltaSeconds)
    view.hinge.rotation.y = view.angle
    view.hinge.scale.y = Math.min(1, height / 2.1)
  }

  private drawBuilding(building: Building, index: number): BuildingView {
    const style = STYLE[building.place]
    const wallColor = style.walls[index % style.walls.length]!
    this.batch.add(building.rect, -0.1, 0.01, style.floor)
    building.props.forEach((prop, i) => drawProp(this.batch, prop, index * 7 + i))

    const walls = building.walls.map((wall) => ({
      axis: wall.axis,
      at: wall.at,
      height: WALL_HEIGHT,
      boxes: wall.pieces.map(({ rect, bottom, top, material }) =>
        material === 'glass'
          ? this.batch.add(wall.axis === 'x' ? shrinkZ(rect) : shrinkX(rect), bottom, top, 0x3a4c52)
          : this.batch.add(rect, bottom, top, wallColor),
      ),
      doors: building.doors
        .filter((door) => door.axis === wall.axis && door.at === wall.at)
        .map((door) => this.drawDoor(door, style.door)),
    }))

    const { roof, materials } = drawRoof(building, style.roof)
    this.root.add(roof)
    return { building, roof, roofMaterials: materials, roofOpacity: 1, walls }
  }

  private drawDoor(door: Door, color: number): DoorView {
    const length = door.to - door.from
    const alongX = door.axis === 'x'
    const hinge = new THREE.Group()
    hinge.position.set(alongX ? door.from : door.at, 0, alongX ? door.at : door.from)

    const wood = new THREE.MeshLambertMaterial({ color })
    this.shade.apply(wood)
    const panel = new THREE.Mesh(
      new THREE.BoxGeometry(alongX ? length : 0.08, 2.08, alongX ? 0.08 : length),
      wood,
    )
    panel.position.set(alongX ? length / 2 : 0, 1.04, alongX ? 0 : length / 2)
    panel.castShadow = true
    panel.receiveShadow = true
    const handle = new THREE.Mesh(
      new THREE.BoxGeometry(alongX ? 0.06 : 0.2, 0.12, alongX ? 0.2 : 0.06),
      new THREE.MeshLambertMaterial({ color: 0xc7b26a }),
    )
    handle.position.set(alongX ? length - 0.15 : 0, 1, alongX ? 0 : length - 0.15)
    hinge.add(panel, handle)
    this.root.add(hinge)
    return { door, hinge, angle: 0 }
  }

  private drawGround(): void {
    const add = (minX: number, minZ: number, maxX: number, maxZ: number, top: number, color: number) =>
      this.batch.add({ minX, maxX, minZ, maxZ }, top - 0.2, top, color)

    add(-60, -60, 60, 11, -0.06, 0x444c39) // pasto
    add(-60, -1, 15, 2, 0, 0x6a6d66) // aceras
    add(21, -1, 60, 2, 0, 0x6a6d66)
    add(-60, 8.5, 60, 11, 0, 0x6a6d66)
    add(13, -60, 15, -1, 0, 0x6a6d66)
    add(21, -60, 23, -1, 0, 0x6a6d66)
    add(-60, 2, 60, 8.5, -0.03, 0x45494a) // calle del puerto
    add(15, -60, 21, 2, -0.03, 0x45494a) // calle lateral
    for (let x = -57; x < 58; x += 3) if (x < 13 || x > 21) add(x, 5.2, x + 1.4, 5.32, -0.02, 0x9a977f)
    for (let z = -57; z < -1; z += 3) add(17.94, z, 18.06, z + 1.4, -0.02, 0x9a977f)
    for (let x = 15.4; x < 20.6; x += 0.9) add(x, 0.2, x + 0.5, 1.8, -0.02, 0x9a977f)
    add(-60, 11, 60, 11.4, 0.9, 0x7b7e76) // malecón
    add(-60, 11.4, 60, 60, -1.4, 0x34474b) // mar
    add(23, -60, 23.3, -1, 1.2, 0x6f6a5e)

    // Siluetas al fondo, entre la neblina; no se puede llegar.
    const far: [number, number, number, number, number][] = [
      [-36, -20, -28, -3, 5],
      [-20, -36, -8, -27, 6],
      [-5, -38, 4, -28, 4.5],
      [6, -37, 13, -27, 7],
    ]
    for (const [minX, minZ, maxX, maxZ, height] of far) {
      this.batch.add({ minX, maxX, minZ, maxZ }, 0, height, 0x656660)
    }
  }
}

function drawRoof({ rect, place }: Building, color: number) {
  const roof = new THREE.Group()
  const materials: THREE.MeshLambertMaterial[] = []
  const add = (area: Rect, bottom: number, top: number, tint: number) => {
    const material = new THREE.MeshLambertMaterial({ color: tint })
    materials.push(material)
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(area.maxX - area.minX, top - bottom, area.maxZ - area.minZ),
      material,
    )
    mesh.position.set((area.minX + area.maxX) / 2, (top + bottom) / 2, (area.minZ + area.maxZ) / 2)
    mesh.castShadow = true
    mesh.receiveShadow = true
    roof.add(mesh)
  }
  const { minX, minZ, maxX, maxZ } = rect
  add(inset(rect, -0.3), WALL_HEIGHT, WALL_HEIGHT + 0.22, color)
  add({ minX: minX + 1, maxX: minX + 2.2, minZ: minZ + 1, maxZ: minZ + 2 }, WALL_HEIGHT + 0.22, WALL_HEIGHT + 0.9, 0x7c817b)
  // Letrero: verde con cruz en la farmacia, ocre en la tienda
  if (place === 'shop') {
    add({ minX: minX + 1.5, maxX: maxX - 1.5, minZ: maxZ + 0.3, maxZ: maxZ + 0.4 }, 2.2, 3.1, 0xa98545)
  }
  if (place === 'pharmacy') {
    const middle = (minZ + maxZ) / 2
    add({ minX: maxX + 0.3, maxX: maxX + 0.4, minZ: middle - 2.4, maxZ: middle + 2.4 }, 2.2, 3.1, 0x4c7a60)
    add({ minX: maxX + 0.4, maxX: maxX + 0.46, minZ: middle - 0.3, maxZ: middle + 0.3 }, 2.56, 2.74, 0xd8ddd2)
    add({ minX: maxX + 0.4, maxX: maxX + 0.47, minZ: middle - 0.09, maxZ: middle + 0.09 }, 2.35, 2.95, 0xd8ddd2)
  }
  return { roof, materials }
}

/** Se acerca al objetivo con suavidad y termina exactamente en él. */
function approach(value: number, target: number, rate: number, deltaSeconds: number): number {
  const next = THREE.MathUtils.damp(value, target, rate, deltaSeconds)
  return Math.abs(next - target) < 0.005 ? target : next
}

const shrinkX = (rect: Rect): Rect => ({ ...rect, minX: rect.minX + 0.05, maxX: rect.maxX - 0.05 })
const shrinkZ = (rect: Rect): Rect => ({ ...rect, minZ: rect.minZ + 0.05, maxZ: rect.maxZ - 0.05 })
