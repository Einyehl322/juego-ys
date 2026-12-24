import * as THREE from 'three'
import type { Vec2 } from '../sim/state'

const MAX = 72
const PER_HIT = 7
const GRAVITY = 9
const SECONDS = 0.7

/** Gotas pequeñas al acertar un golpe. */
export class Splatter {
  readonly mesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.05, 0.05, 0.05),
    new THREE.MeshLambertMaterial(),
    MAX,
  )
  private readonly drops = Array.from({ length: MAX }, () => ({
    position: new THREE.Vector3(),
    velocity: new THREE.Vector3(),
    age: SECONDS,
  }))
  private readonly matrix = new THREE.Matrix4()
  private readonly color = new THREE.Color()
  private next = 0
  private active = true

  constructor() {
    this.mesh.frustumCulled = false
    this.mesh.setColorAt(0, this.color)
  }

  add({ x, z }: Vec2, color: number): void {
    for (let i = 0; i < PER_HIT; i++) {
      const drop = this.drops[this.next]!
      this.mesh.setColorAt(this.next, this.color.setHex(color))
      this.next = (this.next + 1) % MAX
      drop.age = 0
      drop.position.set(x, 1.1 + Math.random() * 0.3, z)
      drop.velocity.set((Math.random() - 0.5) * 3, 1 + Math.random() * 1.5, (Math.random() - 0.5) * 3)
    }
    this.mesh.instanceColor!.needsUpdate = true
    this.active = true
  }

  update(deltaSeconds: number): void {
    if (!this.active) return
    this.active = false
    this.drops.forEach((drop, index) => {
      drop.age += deltaSeconds
      drop.velocity.y -= GRAVITY * deltaSeconds
      drop.position.addScaledVector(drop.velocity, deltaSeconds)
      drop.position.y = Math.max(0.03, drop.position.y)
      const size = Math.max(0, 1 - drop.age / SECONDS)
      if (size > 0) this.active = true
      this.matrix.makeScale(size, size, size).setPosition(drop.position)
      this.mesh.setMatrixAt(index, this.matrix)
    })
    this.mesh.instanceMatrix.needsUpdate = true
  }
}
