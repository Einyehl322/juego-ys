import * as THREE from 'three'
import type { GameEvent } from '../sim/events'

const MAX = 24
const SECONDS = 0.9

/** Ondas en el suelo: insinúan de dónde viene un ruido que no se ve. */
export class Ripples {
  readonly root = new THREE.Group()
  private readonly rings: { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; age: number; size: number; strength: number }[] = []
  private next = 0
  private readonly small = new THREE.RingGeometry(0.94, 1, 48).rotateX(-Math.PI / 2)
  /** Para ondas de varios metros: el mismo trazo se vería muy grueso. */
  private readonly large = new THREE.RingGeometry(0.992, 1, 72).rotateX(-Math.PI / 2)

  constructor() {
    for (let i = 0; i < MAX; i++) {
      const material = new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, fog: false })
      const mesh = new THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>(this.small, material)
      mesh.visible = false
      mesh.renderOrder = 5
      this.root.add(mesh)
      this.rings.push({ mesh, age: SECONDS, size: 1, strength: 0 })
    }
  }

  add({ x, z }: GameEvent, size: number, color: number, strength: number): void {
    const ring = this.rings[this.next]!
    this.next = (this.next + 1) % MAX
    ring.age = 0
    ring.mesh.geometry = size > 3 ? this.large : this.small
    ring.size = size
    ring.strength = strength
    ring.mesh.material.color.setHex(color)
    ring.mesh.position.set(x, 0.05, z)
    ring.mesh.visible = true
  }

  update(deltaSeconds: number): void {
    for (const ring of this.rings) {
      if (!ring.mesh.visible) continue
      ring.age += deltaSeconds
      const progress = ring.age / SECONDS
      ring.mesh.visible = progress < 1
      ring.mesh.scale.setScalar(Math.max(0.01, ring.size * (1 - (1 - progress) ** 2)))
      ring.mesh.material.opacity = ring.strength * Math.max(0, 1 - progress)
    }
  }
}
