import * as THREE from 'three'
import type { Mood } from '../sim/mood'
import type { ActionPose, CharacterModel } from './CharacterModel'

const THIGH = 0.38
const SHIN = 0.44
const UPPER_ARM = 0.24
const TAIL_SEGMENTS = 8
const TAIL_LENGTH = 0.085
const REST_SECONDS = 7
const DARK = 0x1d1a1c
const STEEL = 0x8b9294
const WOOD = 0x94714a
const METAL = 0x6d3a34

type Triple = [number, number, number]

/** Agrega una forma simple a una parte del cuerpo. */
export type AddShape = (
  parent: THREE.Object3D,
  geometry: THREE.BufferGeometry,
  color: number,
  position: Triple,
  rotation?: Triple,
) => THREE.Mesh

export interface CatLook {
  fur: number
  /** La oreja derecha puede ser de otro color. */
  otherEar: number
  innerEar: number
  muzzle: number
  eyes: number
  jacket: number
  sleeves: number
  scarf: number
  pants: number
  boots: number
  backpack: number
  tailTip: number
  /** Radio de la punta de la cola. */
  tailTipSize: number
  /** Altura respecto a 1,72 m. */
  scale: number
  headScale: number
  details(head: THREE.Object3D, body: THREE.Object3D, add: AddShape): void
}

/** Personaje felino de pie, hecho con formas simples. Mira a +z. */
export function createCatModel(look: CatLook): CharacterModel {
  const root = new THREE.Group()
  root.rotation.order = 'YXZ'
  const figure = new THREE.Group()
  figure.scale.setScalar(look.scale)
  root.add(figure)
  const materials = new Map<number, THREE.MeshLambertMaterial>()

  const add: AddShape = (parent, geometry, color, [x, y, z], [rx, ry, rz] = [0, 0, 0]) => {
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
  const pivot = (parent: THREE.Object3D, x: number, y: number, z: number): THREE.Group => {
    const group = new THREE.Group()
    group.position.set(x, y, z)
    parent.add(group)
    return group
  }

  const pelvis = pivot(figure, 0, 0.82, 0)
  const legs = [-1, 1].map((side) => {
    const hip = pivot(pelvis, side * 0.1, 0, 0)
    add(hip, new THREE.CylinderGeometry(0.092, 0.076, THIGH + 0.05, 8), look.pants, [0, -THIGH / 2, 0])
    const knee = pivot(hip, 0, -THIGH, 0)
    add(knee, new THREE.IcosahedronGeometry(0.076, 1), look.pants, [0, 0, 0])
    add(knee, new THREE.CylinderGeometry(0.075, 0.062, 0.26, 8), look.pants, [0, -0.12, 0])
    const ankle = pivot(knee, 0, -0.35, 0)
    add(ankle, new THREE.CylinderGeometry(0.074, 0.08, 0.17, 8), look.boots, [0, 0.03, 0])
    add(ankle, new THREE.BoxGeometry(0.13, 0.085, 0.25), look.boots, [0, -0.047, 0.05])
    return { hip, knee, ankle }
  })

  const body = pivot(pelvis, 0, 0, 0)
  add(body, new THREE.CylinderGeometry(0.195, 0.17, 0.5, 10), look.jacket, [0, 0.25, 0]).scale.z = 0.72
  add(body, new THREE.IcosahedronGeometry(0.17, 1), look.pants, [0, 0, 0]).scale.set(1.05, 0.6, 0.75)
  add(body, new THREE.CylinderGeometry(0.18, 0.185, 0.045, 10), look.boots, [0, 0.03, 0]).scale.z = 0.74
  add(body, new THREE.TorusGeometry(0.11, 0.048, 7, 12), look.scarf, [0, 0.52, 0], [Math.PI / 2, 0, 0])
  add(body, new THREE.BoxGeometry(0.29, 0.36, 0.16), look.backpack, [0, 0.28, -0.21])
  add(body, new THREE.BoxGeometry(0.21, 0.14, 0.06), look.boots, [0, 0.2, -0.31])

  const arms = [-1, 1].map((side) => {
    const shoulder = pivot(body, side * 0.225, 0.45, 0)
    add(shoulder, new THREE.IcosahedronGeometry(0.072, 1), look.sleeves, [0, 0, 0])
    add(shoulder, new THREE.CylinderGeometry(0.063, 0.054, UPPER_ARM, 8), look.sleeves, [0, -UPPER_ARM / 2, 0])
    const elbow = pivot(shoulder, 0, -UPPER_ARM, 0)
    add(elbow, new THREE.IcosahedronGeometry(0.054, 1), look.sleeves, [0, 0, 0])
    add(elbow, new THREE.CylinderGeometry(0.053, 0.046, 0.19, 8), look.sleeves, [0, -0.095, 0])
    add(elbow, new THREE.IcosahedronGeometry(0.056, 1), look.fur, [0, -0.225, 0])
    return { shoulder, elbow, side }
  })
  const [right, left] = arms as [(typeof arms)[number], (typeof arms)[number]]
  const weapons = createWeapons(add, () => {
    const weapon = pivot(right.elbow, 0, -0.225, 0)
    weapon.rotation.x = 0.5
    return weapon
  })

  const head = pivot(body, 0, 0.7, 0.01)
  head.scale.setScalar(look.headScale)
  add(head, new THREE.IcosahedronGeometry(0.165, 2), look.fur, [0, 0, 0]).scale.set(1.06, 0.98, 0.96)
  add(head, new THREE.IcosahedronGeometry(0.07, 1), look.muzzle, [0, -0.055, 0.125]).scale.set(1.15, 0.75, 0.8)
  add(head, new THREE.BoxGeometry(0.032, 0.022, 0.02), look.innerEar, [0, -0.025, 0.178])
  add(head, new THREE.BoxGeometry(0.055, 0.008, 0.01), DARK, [0, -0.083, 0.172])
  const eyes = [-1, 1].map((side) => {
    const eye = pivot(head, side * 0.07, 0.025, 0.133)
    add(eye, new THREE.IcosahedronGeometry(0.038, 1), look.eyes, [0, 0, 0]).scale.z = 0.5
    add(eye, new THREE.BoxGeometry(0.013, 0.05, 0.01), DARK, [0, 0, 0.02])
    return eye
  })
  const ears = [-1, 1].map((side) => {
    const ear = pivot(head, side * 0.095, 0.12, 0)
    add(ear, new THREE.ConeGeometry(0.07, 0.16, 5), side < 0 ? look.fur : look.otherEar, [0, 0.065, 0])
    add(ear, new THREE.ConeGeometry(0.044, 0.11, 5), look.innerEar, [0, 0.056, 0.028])
    return { ear, side }
  })

  // La cola es una cadena: cada tramo sigue al anterior con retraso.
  const tail: THREE.Group[] = []
  let link: THREE.Object3D = pivot(pelvis, 0, 0.04, -0.13)
  for (let i = 0; i < TAIL_SEGMENTS; i++) {
    const segment = pivot(link, 0, 0, i === 0 ? 0 : -TAIL_LENGTH)
    const radius = 0.04 - i * 0.0012
    add(segment, new THREE.CylinderGeometry(radius, radius, TAIL_LENGTH, 7), look.fur, [0, 0, -TAIL_LENGTH / 2], [Math.PI / 2, 0, 0])
    add(segment, new THREE.IcosahedronGeometry(radius, 1), look.fur, [0, 0, -TAIL_LENGTH])
    tail.push(segment)
    link = segment
  }
  add(link, new THREE.IcosahedronGeometry(look.tailTipSize, 1), look.tailTip, [0, 0, -TAIL_LENGTH])
  look.details(head, body, add)

  const { damp, lerp, clamp } = THREE.MathUtils
  /** Cuánto pesa cada postura, de 0 a 1. Cambian poco a poco: por eso no hay saltos. */
  const weight = { moving: 0, rest: 0, scared: 0, breathless: 0, sad: 0, hungry: 0, thirsty: 0, sleepy: 0, wave: 0, air: 0, act: 0, charge: 0, busy: 0 }
  const strike = { right: 0, rightElbow: 0, left: 0, leftElbow: 0, twist: 0, lean: 0 }
  let idle = 0
  let lastTime = 0
  let lookAround = 0

  return {
    root,
    dispose() {
      root.traverse((object) => {
        if (object instanceof THREE.Mesh) object.geometry.dispose()
      })
      for (const material of materials.values()) material.dispose()
    },
    animate({ stride, effort, crouch, time, charge, action, weapon, flinch, fall, jump, waving, asleep, busy, mood }) {
      const delta = clamp(time - lastTime, 0, 0.1)
      lastTime = time
      const alive = fall < 0.05
      const active = effort > 0.05 || jump > 0 || waving || busy || action || charge > 0 || flinch > 0.1 || crouch > 0.1 || mood === 'scared' || mood === 'breathless'
      idle = active ? 0 : idle + delta
      const ease = (key: keyof typeof weight, on: boolean | number, rate = 8) => {
        weight[key] = damp(weight[key], Number(on), rate, delta)
        return weight[key]
      }
      const feels = (kind: Mood) => alive && mood === kind
      const moving = ease('moving', Math.min(1, effort * 5), 14)
      const still = 1 - moving
      const rest = ease('rest', alive && (asleep || idle > REST_SECONDS), 4)
      const scared = ease('scared', feels('scared'), 10)
      const breathless = ease('breathless', feels('breathless'), 6)
      const sad = ease('sad', feels('sad'), 5)
      const hungry = ease('hungry', feels('hungry'), 5)
      const thirsty = ease('thirsty', feels('thirsty'), 5)
      const sleepy = ease('sleepy', feels('sleepy'), 5)
      const wave = ease('wave', waving, 14)
      const air = ease('air', jump > 0.02, 16)
      const working = ease('busy', busy, 8)

      // Piernas. El ángulo positivo lleva el pie hacia atrás.
      const phase = stride / look.scale
      const reach = (0.26 + 0.5 * effort) * moving * (1 - 0.35 * crouch)
      const bend = Math.max(crouch * 0.95, scared * 0.3 * still, working * 0.7 * still)
      let ground = 0
      legs.forEach(({ hip, knee, ankle }, index) => {
        const angle = phase + index * Math.PI
        // Adelanta un poco más de lo que atrasa, como al andar de verdad.
        const swing = Math.sin(angle) * reach - 0.12 * reach
        // La rodilla se recoge al inicio del vuelo y cede un poco al apoyar.
        const lift = Math.max(0, -Math.cos(angle + 0.5)) ** 1.3 * (0.55 + 1.05 * effort) * moving
        const cushion = Math.max(0, Math.cos(angle + 0.9)) * (0.12 + 0.22 * effort) * moving
        let thigh = swing - bend - lift * 0.22 - cushion * 0.5
        let shin = bend * 1.58 + lift + cushion
        thigh = lerp(thigh, index === 0 ? -0.95 : -0.35, air)
        shin = lerp(shin, index === 0 ? 1.35 : 0.95, air)
        thigh = lerp(thigh, -1.52, rest)
        shin = lerp(shin, 0.25, rest)
        hip.rotation.x = thigh
        knee.rotation.x = shin
        // Abre las piernas al sentarse o al apoyarse para respirar.
        hip.rotation.z = (index === 0 ? -1 : 1) * (0.03 + 0.12 * rest + 0.1 * breathless * still)
        // Planta apoyada al pisar; punta hacia abajo en el aire.
        const swingFoot = Math.max(0, -Math.cos(angle)) * moving
        ankle.rotation.x = clamp(lerp(-(thigh + shin), 0.35, Math.max(swingFoot * 0.75, air)), -0.9, 0.9) * (1 - rest * 0.8)
        ground = Math.max(ground, THIGH * Math.cos(thigh) + SHIN * Math.cos(thigh + shin))
      })
      // La cadera se apoya en el pie más bajo: así nunca flota ni se hunde.
      const flight = Math.abs(Math.cos(phase)) * 0.045 * Math.max(0, effort - 0.45) * moving
      pelvis.position.y = lerp(ground, 0.13, rest) + flight
      pelvis.position.x = Math.cos(phase) * 0.022 * moving * (1 - effort * 0.5) + Math.sin(time * 0.7) * 0.012 * still * (1 - rest)
      pelvis.rotation.y = -Math.sin(phase) * 0.14 * moving
      pelvis.rotation.z = Math.cos(phase) * 0.045 * moving

      // Torso: inclina con el esfuerzo y gira al contrario que la cadera.
      const breathRate = lerp(lerp(1.9, 7.5, breathless), 6, scared)
      const breath = Math.sin(time * breathRate) * lerp(0.012, 0.055, breathless)
      body.rotation.x =
        effort * 0.22 + crouch * 0.5 + breath + working * 0.35 * still +
        still * (breathless * 0.62 - scared * 0.12 + sad * 0.2 + hungry * 0.26 + sleepy * 0.1) +
        moving * (breathless * 0.16 + sad * 0.1) - rest * 0.1 - flinch * 0.4 - air * 0.08
      body.rotation.y = Math.sin(phase) * (0.2 + effort * 0.12) * moving
      body.rotation.z = -pelvis.rotation.z * 0.8 + Math.sin(time * 0.7) * 0.014 * still

      // Cabeza: compensa al torso y curiosea cuando está quieta.
      const glance = scared > 0.5 ? Math.sign(Math.sin(time * 2.7)) * 0.5 : Math.sin(time * 0.61) * Math.sin(time * 0.23 + 1) * 0.75
      lookAround = damp(lookAround, glance * still * (1 - rest) * (1 - sad * 0.7) * (action || charge > 0 ? 0 : 1), scared > 0.5 ? 12 : 4, delta)
      const nod = sleepy * Math.max(0, Math.sin(time * 0.8)) * 0.45
      head.rotation.y = lookAround - (body.rotation.y + pelvis.rotation.y) * 0.7
      head.rotation.x = -body.rotation.x * 0.62 + Math.sin(phase * 2 - 0.6) * 0.03 * moving + sad * 0.42 + hungry * 0.3 + nod + rest * 0.42 - thirsty * 0.16 * still
      head.rotation.z = -body.rotation.z * 0.6 + sad * 0.08 + rest * 0.12
      const blink = time % 3.7 < 0.12 || time % 8.3 < 0.12
      const closed = rest > 0.5 || !alive || (blink && scared < 0.5) || nod > 0.2
      const lids = closed ? 0.1 : 1 + scared * 0.25 - sad * 0.3 - sleepy * 0.4 - breathless * 0.3
      for (const eye of eyes) eye.scale.y = damp(eye.scale.y, lids, 38, delta)
      for (const { ear, side } of ears) {
        const twitch = Math.max(0, Math.sin(time * 1.3 + side * 2) - 0.96) * 6 * Math.sin(time * 40)
        ear.rotation.z = -side * (0.24 + scared * 0.6 + sad * 0.62 + breathless * 0.25 + rest * 0.2 + twitch * 0.3)
        ear.rotation.x = -effort * 0.25 - scared * 0.5
      }

      // Brazos: se balancean con la pierna contraria y el codo se cierra al correr.
      const armSwing = Math.sin(phase) * (0.32 + 0.62 * effort) * moving
      const bent = -(0.22 + effort * 1.25 * moving)
      let rightArm = -armSwing - crouch * 0.5 + 0.05
      let leftArm = armSwing - crouch * 0.5 + 0.05
      let rightElbow = bent - Math.max(0, armSwing) * 0.35 - crouch * 0.4
      let leftElbow = bent - Math.max(0, -armSwing) * 0.35 - crouch * 0.4
      let rightOut = 0.12 + Math.sin(time * 1.9) * 0.012
      let leftOut = rightOut
      const mix = (amount: number, r: number, re: number, l: number, le: number, out: number) => {
        rightArm = lerp(rightArm, r, amount)
        rightElbow = lerp(rightElbow, re, amount)
        leftArm = lerp(leftArm, l, amount)
        leftElbow = lerp(leftElbow, le, amount)
        rightOut = lerp(rightOut, out, amount)
        leftOut = lerp(leftOut, out, amount)
      }
      mix(sad * still, 0.1, -0.08, 0.1, -0.08, 0.05)
      mix(breathless * still, -0.95, -0.12, -0.95, -0.12, 0.16) // manos en las rodillas
      mix(scared * still, -0.55, -1.75, -0.6, -2, -0.12)
      mix(working * still, -0.9 + Math.sin(time * 6) * 0.18, -0.7, -0.9 - Math.sin(time * 6) * 0.18, -0.7, 0.02)
      mix(rest, -0.35, -0.75, -0.35, -0.75, 0.06)
      mix(air, -0.5, -0.9, -0.7, -0.7, 0.75)
      // Una mano a la barriga o a la garganta; la otra sostiene el arma.
      const touch = Math.max(hungry, thirsty) * still * (1 - rest)
      leftArm = lerp(leftArm, thirsty > hungry ? -0.75 : -0.12, touch)
      leftElbow = lerp(leftElbow, thirsty > hungry ? -2.25 : -1.55, touch)
      leftOut = lerp(leftOut, -0.5, touch)
      leftArm = lerp(leftArm, -2.55, wave)
      leftElbow = lerp(leftElbow, -0.35, wave)
      leftOut = lerp(leftOut, 0.3 + Math.sin(time * 10) * 0.32, wave)

      // Golpes: siguen a la simulación y se sueltan con suavidad al acabar.
      const winding = ease('charge', charge, 22)
      if (action) setStrike(strike, action)
      const acting = ease('act', action !== undefined, action ? 32 : 11)
      rightArm = lerp(rightArm, lerp(-0.8, -2.6, charge), Math.min(1, winding * 4))
      rightElbow = lerp(rightElbow, -0.8, Math.min(1, winding * 4))
      body.rotation.y -= 0.45 * winding
      rightArm = lerp(rightArm, strike.right, acting)
      rightElbow = lerp(rightElbow, strike.rightElbow, acting)
      leftArm = lerp(leftArm, strike.left, acting)
      leftElbow = lerp(leftElbow, strike.leftElbow, acting)
      body.rotation.y += strike.twist * acting
      body.rotation.x += strike.lean * acting

      const loose = 1 - fall
      right.shoulder.rotation.set(lerp(-0.4, rightArm, loose), 0, -lerp(0.7, rightOut, loose))
      left.shoulder.rotation.set(lerp(-0.9, leftArm, loose), 0, lerp(0.5, leftOut, loose))
      right.elbow.rotation.x = rightElbow * loose
      left.elbow.rotation.x = leftElbow * loose
      for (const [id, model] of Object.entries(weapons)) model.visible = id === weapon

      // Cola: una onda que viaja hacia la punta.
      const curl = lerp(0.17, 0.05, effort) - sad * 0.13 - scared * 0.24 + breathless * 0.02
      const wagSpeed = lerp(1.6, 9, scared * 0.8)
      tail.forEach((segment, index) => {
        const along = index / (TAIL_SEGMENTS - 1)
        const first = index === 0
        segment.rotation.x = first ? -0.75 + effort * 0.5 - sad * 0.25 + rest * 0.7 : curl * (0.6 + along) + Math.sin(phase * 2 - index * 0.7) * 0.05 * moving
        segment.rotation.y =
          Math.sin(time * wagSpeed - index * 0.55) * (0.07 + along * 0.06) * (1 - scared * 0.5) +
          Math.sin(phase - index * 0.6) * 0.1 * moving + rest * 0.24
      })

      figure.position.x = scared * still * Math.sin(time * 55) * 0.006
      root.rotation.x = -fall * (Math.PI / 2 - 0.05)
      root.position.y = fall * 0.14 + jump
    },
  }
}

/** Postura de cada golpe. progress: 0 a 1 antes del impacto, 1 a 2 después. */
function setStrike(strike: Record<'right' | 'rightElbow' | 'left' | 'leftElbow' | 'twist' | 'lean', number>, { kind, progress }: ActionPose): void {
  const windup = THREE.MathUtils.smoothstep(progress, 0, 1)
  const follow = Math.max(0, progress - 1)
  if (kind === 'shove') {
    const reach = progress < 1 ? windup : 1 - THREE.MathUtils.smoothstep(follow, 0.2, 1)
    strike.right = strike.left = -0.7 - 0.85 * reach
    strike.rightElbow = strike.leftElbow = -1.7 + 1.55 * reach
    strike.twist = 0
    strike.lean = 0.3 * reach
    return
  }
  // Sube el arma y la descarga de golpe; luego frena.
  const drop = 1 - (1 - Math.min(1, follow * 3)) ** 3
  const heavy = kind === 'finish'
  strike.right = progress < 1 ? -1.2 - 1.5 * windup : -2.7 + 2.2 * drop
  strike.rightElbow = progress < 1 ? -0.5 - 0.7 * windup : -1.2 + 1.05 * drop
  strike.left = heavy ? strike.right : -0.5 + 0.6 * drop
  strike.leftElbow = heavy ? strike.rightElbow : -1.1
  strike.twist = heavy ? 0 : -0.55 * windup + drop * 1
  strike.lean = (heavy ? 0.65 : 0.26) * drop
}

function createWeapons(add: AddShape, inHand: () => THREE.Group) {
  const crowbar = inHand()
  add(crowbar, new THREE.CylinderGeometry(0.02, 0.02, 0.72, 6), METAL, [0, 0, 0.26], [Math.PI / 2, 0, 0])
  add(crowbar, new THREE.CylinderGeometry(0.02, 0.014, 0.12, 6), METAL, [0, 0.045, 0.62], [0.4, 0, 0])
  const bat = inHand()
  add(bat, new THREE.CylinderGeometry(0.042, 0.02, 0.78, 7), WOOD, [0, 0, 0.3], [Math.PI / 2, 0, 0])
  const hammer = inHand()
  add(hammer, new THREE.CylinderGeometry(0.018, 0.018, 0.36, 6), WOOD, [0, 0, 0.12], [Math.PI / 2, 0, 0])
  add(hammer, new THREE.BoxGeometry(0.05, 0.15, 0.055), STEEL, [0, 0, 0.3])
  const wrench = inHand()
  add(wrench, new THREE.BoxGeometry(0.025, 0.04, 0.42), STEEL, [0, 0, 0.16])
  add(wrench, new THREE.BoxGeometry(0.03, 0.1, 0.08), STEEL, [0, 0, 0.38])
  const knife = inHand()
  add(knife, new THREE.BoxGeometry(0.022, 0.03, 0.12), DARK, [0, 0, 0.03])
  add(knife, new THREE.BoxGeometry(0.008, 0.035, 0.2), STEEL, [0, 0, 0.19])
  return { crowbar, bat, hammer, wrench, knife }
}
