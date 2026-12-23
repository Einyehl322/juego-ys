/** Alto de cada mueble u obstáculo, en metros. */
export const PROP_HEIGHT = {
  bed: 0.5,
  wardrobe: 2,
  nightstand: 0.55,
  toilet: 0.75,
  tub: 0.55,
  sink: 0.85,
  counter: 0.95,
  fridge: 1.8,
  sofa: 0.8,
  table: 0.75,
  shelf: 1.25,
  rack: 1.9,
  crate: 0.7,
  car: 1.4,
  barrier: 0.9,
  fence: 1.1,
  lamp: 4.2,
  bush: 0.8,
} as const

export type PropKind = keyof typeof PROP_HEIGHT
