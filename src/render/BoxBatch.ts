import * as THREE from 'three'
import type { Rect } from '../sim/map'

/** Muchas cajas de colores dibujadas de una sola vez: clave en el iPhone. */
export class BoxBatch {
  private readonly boxes: { rect: Rect; bottom: number; top: number; color: number }[] = []
  private readonly matrix = new THREE.Matrix4()
  private mesh: THREE.InstancedMesh | undefined

  add(rect: Rect, bottom: number, top: number, color: number): number {
    return this.boxes.push({ rect, bottom, top, color }) - 1
  }

  build(material: THREE.Material): THREE.InstancedMesh {
    const mesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 1, 1),
      material,
      this.boxes.length,
    )
    this.mesh = mesh
    const color = new THREE.Color()
    this.boxes.forEach((box, index) => {
      mesh.setColorAt(index, color.setHex(box.color))
      this.cut(index, Infinity)
    })
    mesh.castShadow = true
    mesh.receiveShadow = true
    mesh.frustumCulled = false
    return mesh
  }

  /** Recorta la caja a cierta altura; por encima no se dibuja nada. */
  cut(index: number, height: number): void {
    const box = this.boxes[index]
    if (!box || !this.mesh) return
    const { rect, bottom } = box
    const size = Math.min(box.top, height) - bottom
    if (size <= 0.001) {
      this.matrix.makeScale(0, 0, 0)
    } else {
      this.matrix.makeScale(rect.maxX - rect.minX, size, rect.maxZ - rect.minZ)
      this.matrix.setPosition((rect.minX + rect.maxX) / 2, bottom + size / 2, (rect.minZ + rect.maxZ) / 2)
    }
    this.mesh.setMatrixAt(index, this.matrix)
    this.mesh.instanceMatrix.needsUpdate = true
  }
}
