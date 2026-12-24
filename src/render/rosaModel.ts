import * as THREE from 'three'
import { createCatModel } from './catModel'
import type { CharacterModel } from './CharacterModel'

const STRIPES = 0xa8637a

/** Rosa provisional: gata adulta de pelaje rayado, chaqueta oliva y bufanda mostaza. */
export function createRosaModel(): CharacterModel {
  return createCatModel({
    fur: 0xd99aac,
    otherEar: 0xd99aac,
    innerEar: 0x9c5468,
    muzzle: 0xeac8cf,
    eyes: 0xc3cf4a,
    jacket: 0x5b6040,
    sleeves: 0x5b6040,
    scarf: 0xc09a3a,
    pants: 0x55585b,
    boots: 0x352d28,
    backpack: 0x3c4a4a,
    tailTip: STRIPES,
    tailTipSize: 0.044,
    scale: 1,
    headScale: 1,
    details(head, body, add) {
      add(body, new THREE.ConeGeometry(0.1, 0.18, 4), 0xc09a3a, [0, 0.43, 0.13], [Math.PI, 0, 0]).scale.z = 0.4
      for (const side of [-1, 1]) {
        add(head, new THREE.BoxGeometry(0.012, 0.018, 0.1), STRIPES, [side * 0.165, -0.02, 0.03])
        add(head, new THREE.BoxGeometry(0.012, 0.018, 0.08), STRIPES, [side * 0.16, -0.06, 0.02])
      }
      for (const x of [-0.045, 0, 0.045]) {
        add(head, new THREE.BoxGeometry(0.018, 0.02, 0.15), STRIPES, [x, 0.153, 0.01], [0.1, 0, 0])
      }
      // Cicatriz
      add(head, new THREE.BoxGeometry(0.01, 0.055, 0.01), 0xeac8cf, [0.105, -0.035, 0.122], [0, 0, 0.5])
    },
  })
}
