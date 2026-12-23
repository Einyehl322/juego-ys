import { PROP_HEIGHT, type PropKind } from '../data/props'
import type { Prop, Rect } from '../sim/map'
import type { BoxBatch } from './BoxBatch'

const COLOR: Record<PropKind, number> = {
  bed: 0x5a4636,
  wardrobe: 0x5c4838,
  nightstand: 0x66503d,
  toilet: 0xb4b8b2,
  tub: 0xaab0ac,
  sink: 0xa4aaa6,
  counter: 0x77695a,
  fridge: 0xa9b0ad,
  sofa: 0x59664f,
  table: 0x6d5642,
  shelf: 0x6c716c,
  rack: 0x5b605d,
  crate: 0x7d6748,
  car: 0x5d6b70,
  barrier: 0x8e8f88,
  fence: 0x5a5348,
  lamp: 0x3d4341,
  bush: 0x46563a,
}

const CAR_COLORS = [0x5d6b70, 0x74584c, 0x6b6e5c, 0x82827c, 0x4b5561]
const GOODS = [0x8a5a4a, 0x8c8558, 0x5a7470, 0x9a9486, 0x66704e]

/** Provisional: cada objeto es un grupo de cajas. */
export function drawProp(batch: BoxBatch, { kind, rect }: Prop, seed: number): void {
  const top = PROP_HEIGHT[kind]
  const color = COLOR[kind]
  const alongX = rect.maxX - rect.minX > rect.maxZ - rect.minZ

  switch (kind) {
    case 'bed': {
      batch.add(rect, 0, 0.3, color)
      batch.add(inset(rect, 0.05), 0.3, top, 0x7f8a86)
      const pillow = { ...inset(rect, 0.15) }
      pillow.maxX = pillow.minX + 0.4
      batch.add(pillow, top, top + 0.1, 0xc2c4b8)
      break
    }
    case 'sofa':
      batch.add(rect, 0, 0.42, color)
      batch.add({ ...rect, maxX: rect.minX + 0.25 }, 0.42, top, 0x4d5945)
      batch.add({ ...rect, maxZ: rect.minZ + 0.2 }, 0.42, 0.6, 0x4d5945)
      batch.add({ ...rect, minZ: rect.maxZ - 0.2 }, 0.42, 0.6, 0x4d5945)
      break
    case 'table':
      batch.add(rect, top - 0.08, top, color)
      for (const [x, z] of [[rect.minX, rect.minZ], [rect.maxX - 0.08, rect.minZ], [rect.minX, rect.maxZ - 0.08], [rect.maxX - 0.08, rect.maxZ - 0.08]] as const) {
        batch.add({ minX: x, maxX: x + 0.08, minZ: z, maxZ: z + 0.08 }, 0, top - 0.08, 0x57432f)
      }
      break
    case 'tub':
      batch.add(rect, 0, top, color)
      batch.add(inset(rect, 0.1), top, top + 0.01, 0x5d6866)
      break
    case 'toilet':
      batch.add(rect, 0, 0.42, color)
      batch.add({ ...rect, maxZ: rect.minZ + 0.2 }, 0.42, top, color)
      break
    case 'counter':
      batch.add(rect, 0, top - 0.06, color)
      batch.add(inset(rect, -0.03), top - 0.06, top, 0x9a9588)
      break
    case 'fridge':
    case 'wardrobe':
      batch.add(rect, 0, top, color)
      batch.add(inset(rect, 0.04), top, top + 0.02, kind === 'fridge' ? 0x8b9290 : 0x4a392c)
      break
    case 'shelf':
    case 'rack': {
      const levels = kind === 'rack' ? [0.1, 0.7, 1.3] : [0.1, 0.65]
      // Fondo delgado y repisas con mercancía a los dos lados
      const middle = alongX ? (rect.minZ + rect.maxZ) / 2 : (rect.minX + rect.maxX) / 2
      batch.add(
        alongX
          ? { ...rect, minZ: middle - 0.03, maxZ: middle + 0.03 }
          : { ...rect, minX: middle - 0.03, maxX: middle + 0.03 },
        0,
        top,
        color,
      )
      const start = alongX ? rect.minX : rect.minZ
      const length = (alongX ? rect.maxX : rect.maxZ) - start
      levels.forEach((level, row) => {
        batch.add(rect, level - 0.05, level, color)
        const count = Math.floor(length / 0.32)
        for (let i = 0; i < count; i++) {
          const pick = (i * 7 + row * 3 + seed * 5) % 11
          if (pick < 4) continue // huecos: alguien ya pasó por aquí
          const from = start + 0.06 + i * 0.32
          const box = inset(rect, 0.06)
          const goods = alongX ? { ...box, minX: from, maxX: from + 0.24 } : { ...box, minZ: from, maxZ: from + 0.24 }
          batch.add(goods, level, level + 0.2 + (pick % 3) * 0.07, GOODS[pick % GOODS.length]!)
        }
      })
      break
    }
    case 'car': {
      const paint = CAR_COLORS[seed % CAR_COLORS.length]!
      const cabin = inset(rect, 0.12)
      const wheel = inset(rect, -0.03)
      if (alongX) {
        cabin.minX += 1
        cabin.maxX -= 0.8
      } else {
        cabin.minZ += 1
        cabin.maxZ -= 0.8
      }
      batch.add(rect, 0.25, 0.85, paint)
      batch.add(cabin, 0.85, top - 0.06, 0x252e31)
      batch.add(cabin, top - 0.06, top, paint)
      for (const at of [0.55, 3.05]) {
        batch.add(
          alongX
            ? { ...wheel, minX: rect.minX + at, maxX: rect.minX + at + 0.6 }
            : { ...wheel, minZ: rect.minZ + at, maxZ: rect.minZ + at + 0.6 },
          0,
          0.58,
          0x1f2222,
        )
      }
      break
    }
    case 'barrier':
      batch.add(rect, 0, 0.3, color)
      batch.add(inset(rect, 0.12), 0.3, top, color)
      batch.add(inset(rect, 0.11), 0.6, 0.75, 0x9b6a3c)
      break
    case 'lamp':
      batch.add(rect, 0, top, color)
      batch.add({ ...rect, maxZ: rect.maxZ + 1 }, top, top + 0.1, color)
      break
    case 'bush':
      batch.add(rect, 0, top * 0.7, color)
      batch.add(inset(rect, 0.12), top * 0.7, top, 0x52633f)
      break
    default:
      batch.add(rect, 0, top, color)
  }
}

export function inset(rect: Rect, amount: number): Rect {
  return {
    minX: rect.minX + amount,
    maxX: rect.maxX - amount,
    minZ: rect.minZ + amount,
    maxZ: rect.maxZ - amount,
  }
}
