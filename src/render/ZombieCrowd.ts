import * as THREE from 'three'
import { angleDelta } from '../sim/angles'
import type { GameState, PlayerState, ZombieState } from '../sim/state'
import { playerSees } from '../sim/vision'

const MAX_DRAWN = 60
const SKIN = [0x8d9a80, 0x7f8f7c, 0x9a9b86, 0x76867a]
const SHIRT = [0x3d4f5c, 0x6b4a41, 0x5c5f4b, 0x7a7466, 0x4a4254, 0xa0642f]
const PANTS = [0x3a3d40, 0x4b4436, 0x35414a]
const HAIR = [0x2a2522, 0x4a3b2c, 0x5d5a55]
const SHOES = 0x25221f
const WOUND = 0x5a2320
const HIDDEN = new THREE.Color(0x20282a)

type Shape = 'box' | 'tube' | 'ball'
type Tint = 'skin' | 'shirt' | 'pants' | 'hair' | 'shoes' | 'wound'

interface Part {
  node: THREE.Object3D
  shape: Shape
  tint: Tint
}

interface Visual {
  /** 0 oculto, 1 a la vista. */
  shown: number
  stride: number
  fall: number
  flinch: number
}

/** Todos los zombies con un solo esqueleto que se copia: muy pocas llamadas de dibujo. */
export class ZombieCrowd {
  readonly root = new THREE.Group()
  private readonly rig = createRig()
  private readonly meshes: Record<Shape, THREE.InstancedMesh>
  private readonly visuals = new Map<string, Visual>()
  private readonly color = new THREE.Color()

  constructor() {
    const count = (shape: Shape) => this.rig.parts.filter((part) => part.shape === shape).length * MAX_DRAWN
    const make = (shape: Shape, geometry: THREE.BufferGeometry) => {
      const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshLambertMaterial({ flatShading: true }), count(shape))
      mesh.castShadow = true
      mesh.frustumCulled = false
      mesh.count = 0
      mesh.setColorAt(0, this.color)
      this.root.add(mesh)
      return mesh
    }
    this.meshes = {
      box: make('box', new THREE.BoxGeometry(1, 1, 1)),
      tube: make('tube', new THREE.CylinderGeometry(0.5, 0.42, 1, 7)),
      ball: make('ball', new THREE.IcosahedronGeometry(0.5, 1)),
    }
  }

  reset(): void {
    this.visuals.clear()
  }

  update(
    previous: Readonly<GameState>,
    current: Readonly<GameState>,
    alpha: number,
    viewer: Readonly<PlayerState> | undefined,
    deltaSeconds: number,
    time: number,
  ): void {
    const used: Record<Shape, number> = { box: 0, tube: 0, ball: 0 }
    let drawn = 0
    for (const zombie of Object.values(current.zombies)) {
      const visual = this.visualOf(zombie.id)
      const seen = !viewer || playerSees(current, viewer, zombie.position)
      visual.shown = THREE.MathUtils.damp(visual.shown, seen ? 1 : 0, seen ? 14 : 7, deltaSeconds)
      if (visual.shown < 0.06 || drawn >= MAX_DRAWN) continue
      drawn++
      this.pose(previous.zombies[zombie.id] ?? zombie, zombie, alpha, visual, deltaSeconds, time)
      for (const { node, shape, tint } of this.rig.parts) {
        const index = used[shape]++
        const mesh = this.meshes[shape]
        mesh.setMatrixAt(index, node.matrixWorld)
        mesh.setColorAt(index, this.color.setHex(tintOf(zombie.look, tint)).lerp(HIDDEN, 1 - visual.shown))
      }
    }
    for (const shape of Object.keys(used) as Shape[]) {
      const mesh = this.meshes[shape]
      mesh.count = used[shape]
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }
    if (this.visuals.size > Object.keys(current.zombies).length) {
      for (const id of this.visuals.keys()) if (!current.zombies[id]) this.visuals.delete(id)
    }
  }

  private visualOf(id: string): Visual {
    let visual = this.visuals.get(id)
    if (!visual) {
      visual = { shown: 0, stride: 0, fall: 0, flinch: 0 }
      this.visuals.set(id, visual)
    }
    return visual
  }

  private pose(before: ZombieState, now: ZombieState, alpha: number, visual: Visual, delta: number, time: number): void {
    const { root, body, head, arms, legs } = this.rig
    const { mode, look, crawling } = now
    const lying = mode === 'dead' || mode === 'down' || crawling
    const speed = Math.hypot(now.velocity.x, now.velocity.z)
    visual.stride += speed * 4.2 * delta
    visual.fall = THREE.MathUtils.damp(visual.fall, lying ? 1 : 0, lying ? 11 : 5, delta)
    visual.flinch = THREE.MathUtils.damp(visual.flinch, now.stagger > 0 ? 1 : 0, 16, delta)

    const { fall, flinch, stride } = visual
    const phase = look * 0.7
    const sway = Math.sin(time * 1.4 + phase)
    // Con los que se arrastran boca abajo, los demás caen de espaldas o de frente.
    const faceDown = crawling || look % 2 === 0
    root.position.set(
      THREE.MathUtils.lerp(before.position.x, now.position.x, alpha),
      0.13 * fall,
      THREE.MathUtils.lerp(before.position.z, now.position.z, alpha),
    )
    root.rotation.set(
      fall * (faceDown ? 1 : -1) * (Math.PI / 2 - 0.06),
      before.facing + angleDelta(before.facing, now.facing) * alpha,
      0,
      'YXZ',
    )
    const size = 0.94 + (look % 13) * 0.01
    root.scale.setScalar(size)

    const still = mode === 'dead'
    const walk = Math.min(1, speed * 1.4) * (1 - fall)
    const swing = Math.sin(stride) * 0.42 * walk
    // Arrastra una pierna.
    legs[0]!.rotation.set(-swing, 0, fall * 0.12)
    legs[1]!.rotation.set(swing * 0.45, 0, -fall * 0.2)
    const eating = mode === 'eat' ? 1 : 0
    body.rotation.set(0.12 * (1 - fall) - flinch * 0.55 + eating * 0.8, 0, still ? 0 : sway * 0.06 * (1 - fall))
    head.rotation.set(0.1 - eating * 0.2, still ? 0.6 : sway * 0.15, 0.22 * ((look % 3) - 1))

    // Brazos: colgando, estirados al perseguir, o golpeando.
    const hunting = mode === 'chase' || mode === 'investigate' || mode === 'recover'
    let left = hunting ? -1.15 : -0.2
    let right = hunting ? -1.4 : -0.1
    if (mode === 'attack') left = right = -2.3
    if (mode === 'bang') {
      left = -1.6 + Math.sin(time * 6 + phase) * 0.7
      right = -1.6 - Math.sin(time * 6 + phase) * 0.7
    }
    if (crawling && !still) {
      left = -2.4 + Math.sin(stride * 2.4) * 0.6
      right = -2.4 - Math.sin(stride * 2.4) * 0.6
    }
    if (still || mode === 'down') left = right = -0.5 - (look % 5) * 0.4
    arms[0]!.rotation.set(left + swing * 0.3, 0, -0.12 - fall * 0.4)
    arms[1]!.rotation.set(right - swing * 0.3, 0, 0.12 + fall * 0.4)
    root.updateMatrixWorld(true)
  }
}

function tintOf(look: number, tint: Tint): number {
  if (tint === 'shoes') return SHOES
  if (tint === 'wound') return WOUND
  const palette = { skin: SKIN, shirt: SHIRT, pants: PANTS, hair: HAIR }[tint]
  const step = { skin: 1, shirt: 3, pants: 7, hair: 11 }[tint]
  return palette[Math.floor(look / step) % palette.length]!
}

/** Cuerpo de 1,7 m que mira a +z. Solo se usa para calcular posiciones. */
function createRig() {
  const parts: Part[] = []
  const root = new THREE.Group()
  const pivot = (parent: THREE.Object3D, x: number, y: number, z: number) => {
    const group = new THREE.Group()
    group.position.set(x, y, z)
    parent.add(group)
    return group
  }
  const add = (
    parent: THREE.Object3D,
    shape: Shape,
    tint: Tint,
    [x, y, z]: [number, number, number],
    [sx, sy, sz]: [number, number, number],
  ) => {
    const node = pivot(parent, x, y, z)
    node.scale.set(sx, sy, sz)
    parts.push({ node, shape, tint })
  }

  const legs = [-1, 1].map((side) => {
    const hip = pivot(root, side * 0.1, 0.82, 0)
    add(hip, 'tube', 'pants', [0, -0.37, 0], [0.18, 0.78, 0.18])
    add(hip, 'box', 'shoes', [0, -0.77, 0.05], [0.13, 0.1, 0.27])
    return hip
  })
  const body = pivot(root, 0, 0.8, 0)
  add(body, 'tube', 'shirt', [0, 0.28, 0], [0.42, 0.58, 0.27])
  add(body, 'box', 'wound', [0.07, 0.26, 0.115], [0.13, 0.17, 0.03])
  const arms = [-1, 1].map((side) => {
    const shoulder = pivot(body, side * 0.25, 0.5, 0)
    add(shoulder, 'tube', 'shirt', [0, -0.13, 0], [0.13, 0.3, 0.13])
    add(shoulder, 'tube', 'skin', [0, -0.4, 0], [0.1, 0.32, 0.1])
    return shoulder
  })
  const head = pivot(body, 0, 0.6, 0.03)
  add(head, 'ball', 'skin', [0, 0.12, 0], [0.28, 0.32, 0.3])
  add(head, 'ball', 'hair', [0, 0.19, -0.035], [0.3, 0.24, 0.28])
  add(head, 'box', 'wound', [0, 0.05, 0.135], [0.09, 0.05, 0.03])
  return { root, body, head, arms, legs, parts }
}
