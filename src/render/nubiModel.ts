import * as THREE from 'three'
import type { NubiSkin } from '../data/nubi'
import { createCatModel, type AddShape } from './catModel'
import type { CharacterModel } from './CharacterModel'

interface Palette {
  fur: number
  inner: number
  cream: number
  accent: number
  accentDark: number
  scarf: number
  scarfDark: number
  mark: number
  accessory?: (head: THREE.Object3D, add: AddShape, palette: Palette) => void
}

/** Colores del diseño original de cada skin; al usarlos se apagan para encajar en la ciudad. */
const PALETTES: Record<NubiSkin, Palette> = {
  original: { fur: 0xffb5cf, inner: 0xff8fb6, cream: 0xfff5ec, accent: 0xcdb0f2, accentDark: 0xa884dc, scarf: 0x8ee3d0, scarfDark: 0x57c2ac, mark: 0xfff5ec },
  menta: { fur: 0xa9ebd3, inner: 0x6fd0b2, cream: 0xf6fff8, accent: 0x9a6a54, accentDark: 0x744a3a, scarf: 0xffc2d4, scarfDark: 0xf08fae, mark: 0x744a3a, accessory: cookie },
  durazno: { fur: 0xffc59a, inner: 0xff8e78, cream: 0xfff6e4, accent: 0xff9c86, accentDark: 0xee6a5c, scarf: 0xbfe58a, scarfDark: 0x8cc152, mark: 0xff9c86, accessory: leaf },
  galaxia: { fur: 0x8580e6, inner: 0xe07bd8, cream: 0xe9e6ff, accent: 0x5fd6ee, accentDark: 0x2fa3d0, scarf: 0xff9bdd, scarfDark: 0xd75fb4, mark: 0xffe58a, accessory: headphones },
  caramelo: { fur: 0xf3b873, inner: 0xf2906b, cream: 0xfff3dc, accent: 0xd98a45, accentDark: 0xb4632b, scarf: 0xf27c74, scarfDark: 0xc9504e, mark: 0xcf7f3b, accessory: beret },
  algodon: { fur: 0xb5deff, inner: 0xff9fcb, cream: 0xfff9fd, accent: 0xffc0de, accentDark: 0xf58abd, scarf: 0xffefa0, scarfDark: 0xf3ce5b, mark: 0xff8fc4, accessory: cloud },
  abejita: { fur: 0xffd95e, inner: 0xffa24d, cream: 0xfff8dc, accent: 0x8a5a34, accentDark: 0x6b4022, scarf: 0xc6ecff, scarfDark: 0x86c9ec, mark: 0x8a5a34, accessory: goggles },
  reina: { fur: 0xf490b4, inner: 0xe0568e, cream: 0xfff0dc, accent: 0xffd978, accentDark: 0xedae3c, scarf: 0xc64a86, scarfDark: 0x96306a, mark: 0xffe6a3, accessory: crown },
}

/** Nubi en 3D: joven, ágil y vestida para sobrevivir. Mide cerca de 1,58 m. */
export function createNubiModel(skin: NubiSkin): CharacterModel {
  const palette = mutePalette(PALETTES[skin])
  const { fur, inner, cream, accent, accentDark, scarf, scarfDark, mark } = palette
  return createCatModel({
    fur,
    otherEar: accent,
    innerEar: inner,
    muzzle: cream,
    eyes: mix(accentDark, 0xffffff, 0.25),
    jacket: 0x474c55,
    sleeves: 0x6a6660,
    scarf,
    pants: 0x3d4147,
    boots: 0x2e2927,
    backpack: 0x5a4a3a,
    tailTip: accent,
    tailTipSize: 0.082,
    scale: 0.9,
    headScale: 1.12,
    details(head, body, add) {
      // Punta de la bufanda y correas de la mochila
      add(body, new THREE.BoxGeometry(0.075, 0.24, 0.03), scarfDark, [0.075, 0.39, 0.15], [-0.08, 0, 0.12])
      for (const side of [-1, 1]) add(body, new THREE.BoxGeometry(0.035, 0.4, 0.02), 0x5a4a3a, [side * 0.12, 0.31, 0.128])
      add(body, new THREE.BoxGeometry(0.012, 0.42, 0.012), 0x8b9294, [0, 0.26, 0.141])
      // Marca de la frente y mechones de las mejillas
      add(head, new THREE.OctahedronGeometry(0.024), mark, [0, 0.1, 0.13]).scale.z = 0.5
      for (const side of [-1, 1]) {
        add(head, new THREE.ConeGeometry(0.035, 0.1, 4), fur, [side * 0.175, -0.05, 0.015], [0, 0, -side * 1.9])
        add(head, new THREE.BoxGeometry(0.014, 0.018, 0.09), mark, [side * 0.05, 0.15, -0.02], [-0.1, side * 0.2, 0])
      }
      palette.accessory?.(head, add, palette)
    },
  })
}

function cookie(head: THREE.Object3D, add: AddShape): void {
  add(head, new THREE.CylinderGeometry(0.045, 0.045, 0.018, 9), 0xb48c5e, [0.125, 0.1, 0.09], [1.1, 0, -0.7])
}

function leaf(head: THREE.Object3D, add: AddShape, { scarfDark }: Palette): void {
  add(head, new THREE.OctahedronGeometry(0.06), scarfDark, [0.03, 0.185, 0.02], [0, 0.4, 0.5]).scale.set(1.3, 0.25, 0.6)
}

function headphones(head: THREE.Object3D, add: AddShape, { scarf, scarfDark }: Palette): void {
  add(head, new THREE.TorusGeometry(0.185, 0.016, 6, 16, Math.PI), scarf, [0, 0, -0.02])
  for (const side of [-1, 1]) add(head, new THREE.CylinderGeometry(0.052, 0.052, 0.045, 9), scarfDark, [side * 0.185, -0.01, -0.02], [0, 0, Math.PI / 2])
}

function beret(head: THREE.Object3D, add: AddShape, { scarf, scarfDark }: Palette): void {
  add(head, new THREE.IcosahedronGeometry(0.13, 1), scarf, [-0.02, 0.15, -0.02], [0, 0, 0.15]).scale.y = 0.42
  add(head, new THREE.CylinderGeometry(0.008, 0.008, 0.04, 5), scarfDark, [-0.02, 0.215, -0.02])
}

function cloud(head: THREE.Object3D, add: AddShape, { accent }: Palette): void {
  for (const [x, y, size] of [[-0.13, 0.1, 0.03], [-0.1, 0.125, 0.034], [-0.145, 0.13, 0.026]] as const) {
    add(head, new THREE.IcosahedronGeometry(size, 1), accent, [x, y, 0.07])
  }
}

function goggles(head: THREE.Object3D, add: AddShape, { accentDark, scarfDark }: Palette): void {
  add(head, new THREE.TorusGeometry(0.168, 0.013, 5, 16), accentDark, [0, 0.085, -0.005], [Math.PI / 2 - 0.3, 0, 0])
  for (const side of [-1, 1]) add(head, new THREE.CylinderGeometry(0.038, 0.038, 0.03, 8), scarfDark, [side * 0.048, 0.125, 0.125], [1.05, 0, 0])
}

function crown(head: THREE.Object3D, add: AddShape, { accentDark }: Palette): void {
  add(head, new THREE.CylinderGeometry(0.075, 0.068, 0.035, 10, 1, true), accentDark, [0, 0.175, 0])
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2
    add(head, new THREE.ConeGeometry(0.02, 0.05, 4), accentDark, [Math.sin(angle) * 0.07, 0.21, Math.cos(angle) * 0.07])
  }
}

function mutePalette(palette: Palette): Palette {
  const { accessory, ...colors } = palette
  const muted = Object.fromEntries(Object.entries(colors).map(([key, color]) => [key, mute(color)]))
  return { ...(muted as Omit<Palette, 'accessory'>), accessory }
}

/** Baja saturación y brillo: pelaje de verdad, no de caramelo. */
function mute(color: number): number {
  const hsl = { h: 0, s: 0, l: 0 }
  new THREE.Color(color).getHSL(hsl, THREE.SRGBColorSpace)
  return new THREE.Color().setHSL(hsl.h, hsl.s * 0.5, hsl.l * 0.86, THREE.SRGBColorSpace).getHex()
}

function mix(a: number, b: number, amount: number): number {
  return new THREE.Color(a).lerp(new THREE.Color(b), amount).getHex()
}
