import * as THREE from 'three'
import type { WeaponId } from '../data/combat'

/** Lo que el render necesita de un personaje; un modelo final dará lo mismo. */
export interface CharacterModel {
  root: THREE.Group
  animate(pose: CharacterPose): void
}

export interface CharacterPose {
  /** Avance del paso, en radianes. */
  stride: number
  /** 0 quieto, 1 corriendo a fondo. */
  effort: number
  /** 0 de pie, 1 agachado. */
  crouch: number
  /** Segundos, para la respiración y la cola. */
  time: number
  /** 0 a 1: cuánto se ha cargado el golpe. */
  charge: number
  action: ActionPose | undefined
  weapon: WeaponId
  /** 0 a 1: encogida por un golpe recibido. */
  flinch: number
  /** 0 de pie, 1 tendida en el suelo. */
  fall: number
}

export interface ActionPose {
  kind: 'swing' | 'shove' | 'finish'
  /** 0 a 1 antes del golpe; 1 a 2 después. */
  progress: number
}

const THIGH = 0.38
const SHIN = 0.44

const COLORS = {
  fur: 0xd99aac,
  stripes: 0xa8637a,
  innerEar: 0x9c5468,
  muzzle: 0xeac8cf,
  eyes: 0xc3cf4a,
  dark: 0x1d1a1c,
  jacket: 0x5b6040,
  scarf: 0xc09a3a,
  pants: 0x55585b,
  boots: 0x352d28,
  backpack: 0x3c4a4a,
  metal: 0x6d3a34,
  steel: 0x8b9294,
  wood: 0x94714a,
}

/** Rosa provisional, hecha con formas simples. Mide 1,72 m y mira a +z. */
export function createRosaModel(): CharacterModel {
  const root = new THREE.Group()
  root.rotation.order = 'YXZ'
  const materials = new Map<number, THREE.MeshLambertMaterial>()

  function add(
    parent: THREE.Object3D,
    geometry: THREE.BufferGeometry,
    color: number,
    [x, y, z]: [number, number, number],
    [rx, ry, rz]: [number, number, number] = [0, 0, 0],
  ): THREE.Mesh {
    let material = materials.get(color)
    if (!material) {
      material = new THREE.MeshLambertMaterial({ color, flatShading: true })
      materials.set(color, material)
    }
    const mesh = new THREE.Mesh(geometry, material)
    mesh.position.set(x, y, z)
    mesh.rotation.set(rx, ry, rz)
    mesh.castShadow = true
    parent.add(mesh)
    return mesh
  }

  function pivot(parent: THREE.Object3D, x: number, y: number, z: number): THREE.Group {
    const group = new THREE.Group()
    group.position.set(x, y, z)
    parent.add(group)
    return group
  }

  const legs = [-1, 1].map((side) => {
    const hip = pivot(root, side * 0.1, 0.82, 0)
    add(hip, new THREE.CylinderGeometry(0.09, 0.075, THIGH + 0.04, 7), COLORS.pants, [0, -THIGH / 2, 0])
    const knee = pivot(hip, 0, -THIGH, 0)
    add(knee, new THREE.CylinderGeometry(0.075, 0.065, 0.26, 7), COLORS.pants, [0, -0.11, 0])
    add(knee, new THREE.CylinderGeometry(0.075, 0.085, 0.2, 7), COLORS.boots, [0, -0.29, 0])
    add(knee, new THREE.BoxGeometry(0.13, 0.09, 0.26), COLORS.boots, [0, -0.395, 0.05])
    return { hip, knee }
  })

  const body = pivot(root, 0, 0.82, 0)
  add(body, new THREE.CylinderGeometry(0.2, 0.18, 0.5, 8), COLORS.jacket, [0, 0.25, 0]).scale.z = 0.72
  add(body, new THREE.CylinderGeometry(0.19, 0.205, 0.05, 8), COLORS.boots, [0, 0.02, 0]).scale.z = 0.74
  add(body, new THREE.TorusGeometry(0.11, 0.05, 6, 10), COLORS.scarf, [0, 0.52, 0], [Math.PI / 2, 0, 0])
  add(body, new THREE.ConeGeometry(0.1, 0.18, 4), COLORS.scarf, [0, 0.43, 0.13], [Math.PI, 0, 0]).scale.z = 0.4
  add(body, new THREE.BoxGeometry(0.31, 0.38, 0.17), COLORS.backpack, [0, 0.28, -0.22])
  add(body, new THREE.BoxGeometry(0.22, 0.14, 0.06), COLORS.jacket, [0, 0.2, -0.32])

  const arms = [-1, 1].map((side) => {
    const shoulder = pivot(body, side * 0.235, 0.45, 0)
    shoulder.rotation.z = side * 0.12
    add(shoulder, new THREE.CylinderGeometry(0.065, 0.055, 0.46, 7), COLORS.jacket, [0, -0.2, 0])
    add(shoulder, new THREE.IcosahedronGeometry(0.06, 1), COLORS.fur, [0, -0.47, 0])
    return shoulder
  })

  // Barreta en la mano derecha
  const inHand = () => {
    const weapon = pivot(arms[0]!, 0, -0.47, 0)
    weapon.rotation.x = 0.5
    return weapon
  }
  const crowbar = inHand()
  add(crowbar, new THREE.CylinderGeometry(0.02, 0.02, 0.72, 6), COLORS.metal, [0, 0, 0.26], [Math.PI / 2, 0, 0])
  add(crowbar, new THREE.CylinderGeometry(0.02, 0.014, 0.12, 6), COLORS.metal, [0, 0.045, 0.62], [0.4, 0, 0])
  const bat = inHand()
  add(bat, new THREE.CylinderGeometry(0.042, 0.02, 0.78, 7), COLORS.wood, [0, 0, 0.3], [Math.PI / 2, 0, 0])
  const hammer = inHand()
  add(hammer, new THREE.CylinderGeometry(0.018, 0.018, 0.36, 6), COLORS.wood, [0, 0, 0.12], [Math.PI / 2, 0, 0])
  add(hammer, new THREE.BoxGeometry(0.05, 0.15, 0.055), COLORS.steel, [0, 0, 0.3])
  const wrench = inHand()
  add(wrench, new THREE.BoxGeometry(0.025, 0.04, 0.42), COLORS.steel, [0, 0, 0.16])
  add(wrench, new THREE.BoxGeometry(0.03, 0.1, 0.08), COLORS.steel, [0, 0, 0.38])
  const knife = inHand()
  add(knife, new THREE.BoxGeometry(0.022, 0.03, 0.12), COLORS.dark, [0, 0, 0.03])
  add(knife, new THREE.BoxGeometry(0.008, 0.035, 0.2), COLORS.steel, [0, 0, 0.19])
  const weapons = { crowbar, bat, hammer, wrench, knife }

  const head = pivot(body, 0, 0.71, 0.01)
  add(head, new THREE.IcosahedronGeometry(0.165, 2), COLORS.fur, [0, 0, 0]).scale.set(1.05, 0.98, 0.95)
  add(head, new THREE.IcosahedronGeometry(0.07, 1), COLORS.muzzle, [0, -0.055, 0.125]).scale.set(1.15, 0.75, 0.8)
  add(head, new THREE.BoxGeometry(0.032, 0.022, 0.02), COLORS.innerEar, [0, -0.025, 0.178])
  add(head, new THREE.BoxGeometry(0.06, 0.008, 0.01), COLORS.dark, [0, -0.083, 0.172])
  for (const side of [-1, 1]) {
    add(head, new THREE.IcosahedronGeometry(0.038, 1), COLORS.eyes, [side * 0.07, 0.025, 0.133]).scale.z = 0.5
    add(head, new THREE.BoxGeometry(0.01, 0.05, 0.01), COLORS.dark, [side * 0.07, 0.025, 0.153])
    add(head, new THREE.ConeGeometry(0.068, 0.15, 4), COLORS.fur, [side * 0.1, 0.18, 0], [0, 0, -side * 0.28])
    add(head, new THREE.ConeGeometry(0.042, 0.1, 4), COLORS.innerEar, [side * 0.1, 0.172, 0.028], [0, 0, -side * 0.28])
    // Rayas de las mejillas
    add(head, new THREE.BoxGeometry(0.012, 0.018, 0.1), COLORS.stripes, [side * 0.163, -0.02, 0.03])
    add(head, new THREE.BoxGeometry(0.012, 0.018, 0.08), COLORS.stripes, [side * 0.158, -0.06, 0.02])
  }
  // Rayas de la cabeza y cicatriz
  for (const x of [-0.045, 0, 0.045]) {
    add(head, new THREE.BoxGeometry(0.018, 0.02, 0.15), COLORS.stripes, [x, 0.153, 0.01], [0.1, 0, 0])
  }
  add(head, new THREE.BoxGeometry(0.01, 0.055, 0.01), COLORS.muzzle, [0.105, -0.035, 0.122], [0, 0, 0.5])

  const tail = pivot(root, 0, 0.86, -0.13)
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, -0.16, -0.2),
    new THREE.Vector3(0, -0.12, -0.42),
    new THREE.Vector3(0, 0.12, -0.52),
  ])
  add(tail, new THREE.TubeGeometry(curve, 10, 0.036, 6), COLORS.fur, [0, 0, 0])
  add(tail, new THREE.IcosahedronGeometry(0.046, 1), COLORS.stripes, [0, 0.12, -0.52])

  return {
    root,
    animate({ stride, effort, crouch, time, charge, action, weapon, flinch, fall }) {
      const moving = Math.min(1, effort * 5)
      const swing = Math.sin(stride) * (0.3 + 0.55 * effort) * moving * (1 - 0.35 * crouch)
      const thighBend = 0.95 * crouch
      const kneeBend = 1.5 * crouch
      legs.forEach(({ hip, knee }, index) => {
        const side = index === 0 ? 1 : -1
        hip.rotation.x = swing * side - thighBend
        // La rodilla se dobla mientras la pierna vuelve hacia delante.
        const lift = Math.max(0, -Math.cos(stride) * side) * (0.35 + 0.9 * effort) * moving
        knee.rotation.x = kneeBend + lift
      })
      const height = THIGH * Math.cos(thighBend) + SHIN * Math.cos(kneeBend - thighBend)
      const bounce = Math.abs(Math.cos(stride)) * 0.05 * effort
      const hipHeight = height + bounce
      for (const { hip } of legs) hip.position.y = hipHeight
      body.position.y = hipHeight + Math.sin(time * 1.8) * 0.006
      body.rotation.x = effort * 0.2 + crouch * 0.5
      head.rotation.x = -effort * 0.14 - crouch * 0.4
      arms[0]!.rotation.x = -swing * 0.9 - crouch * 0.6
      arms[1]!.rotation.x = swing * 0.9 - crouch * 0.6

      for (const [id, model] of Object.entries(weapons)) model.visible = id === weapon
      if (charge > 0) {
        arms[0]!.rotation.x = THREE.MathUtils.lerp(-0.8, -2.7, charge)
        body.rotation.y = -0.45 * charge
      } else {
        body.rotation.y = 0
      }
      if (action) {
        const { kind, progress } = action
        const windup = Math.min(1, progress)
        const follow = Math.max(0, progress - 1)
        if (kind === 'shove') {
          const reach = progress < 1 ? windup : 1 - follow
          arms[0]!.rotation.x = arms[1]!.rotation.x = -0.6 - 0.95 * reach
          body.rotation.x += 0.28 * reach
        } else {
          // Sube el arma y la descarga de golpe.
          const drop = Math.min(1, follow * 4)
          const from = progress < 1 ? -1.2 - 1.6 * windup : -2.8 + 2.3 * drop
          arms[0]!.rotation.x = from
          if (kind === 'finish') arms[1]!.rotation.x = from
          body.rotation.y = kind === 'finish' ? 0 : -0.5 * windup + drop * 0.85
          body.rotation.x += (kind === 'finish' ? 0.65 : 0.22) * drop
        }
      }
      body.rotation.x -= flinch * 0.4
      root.rotation.x = -fall * (Math.PI / 2 - 0.05)
      root.position.y = fall * 0.14
      if (fall > 0) {
        arms[0]!.rotation.x = -0.4 * fall
        arms[1]!.rotation.x = -0.9 * fall
      }

      tail.position.y = hipHeight + 0.04
      tail.rotation.y = Math.sin(time * 1.3) * 0.25 + swing * 0.3
      tail.rotation.x = effort * 0.35
    },
  }
}
