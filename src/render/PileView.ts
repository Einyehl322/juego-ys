import * as THREE from 'three'
import type { GameState } from '../sim/state'

/** Un bulto pequeño por cada montón de cosas dejado en el suelo. */
export class PileView {
  readonly root = new THREE.Group()
  private readonly piles = new Map<string, THREE.Group>()
  private readonly geometry = new THREE.BoxGeometry(1, 1, 1)
  private readonly cloth: THREE.Material
  private readonly can: THREE.Material

  constructor(shade: { apply(material: THREE.Material): void }) {
    this.cloth = new THREE.MeshLambertMaterial({ color: 0x7a7050 })
    this.can = new THREE.MeshLambertMaterial({ color: 0x9a5a44 })
    shade.apply(this.cloth)
    shade.apply(this.can)
  }

  update(state: Readonly<GameState>): void {
    for (const [id, { position }] of Object.entries(state.containers)) {
      if (!position || this.piles.has(id)) continue
      const pile = new THREE.Group()
      pile.position.set(position.x, 0, position.z)
      const add = (material: THREE.Material, size: [number, number, number], at: [number, number, number], turn: number) => {
        const mesh = new THREE.Mesh(this.geometry, material)
        mesh.scale.set(...size)
        mesh.position.set(...at)
        mesh.rotation.y = turn
        mesh.castShadow = true
        pile.add(mesh)
      }
      add(this.cloth, [0.34, 0.16, 0.26], [0, 0.08, 0], 0.4)
      add(this.can, [0.11, 0.14, 0.11], [0.2, 0.07, 0.12], 0.9)
      this.piles.set(id, pile)
      this.root.add(pile)
    }
    for (const [id, pile] of this.piles) {
      if (state.containers[id]) continue
      this.root.remove(pile)
      this.piles.delete(id)
    }
  }
}
