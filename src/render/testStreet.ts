import * as THREE from 'three'
import { WORLD } from '../data/world'

/** Calle provisional de la fase 0. El mapa de verdad llega en la fase 1. */
export function createTestStreet(): THREE.Group {
  const street = new THREE.Group()
  const size = WORLD.halfSize

  function box(w: number, h: number, d: number, color: number, x: number, y: number, z: number): void {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshLambertMaterial({ color }),
    )
    mesh.position.set(x, y, z)
    mesh.castShadow = h > 0.2
    mesh.receiveShadow = true
    street.add(mesh)
  }

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(90, 90),
    new THREE.MeshLambertMaterial({ color: 0x3a4236 }),
  )
  ground.rotation.x = -Math.PI / 2
  ground.position.y = -0.03
  ground.receiveShadow = true
  street.add(ground)

  // Acera, asfalto y marcas viales
  box(size * 2, 0.06, size * 2, 0x5a5d58, 0, -0.03, 0)
  box(size * 2, 0.02, 7, 0x3b3e3f, 0, 0.005, 2)
  for (let x = -size + 1.5; x < size; x += 3) box(1.4, 0.01, 0.12, 0x8d8b78, x, 0.018, 2)

  // Fachadas al fondo: nunca tapan al personaje
  const facades = [
    { w: 6, h: 4.2, color: 0x6b5f52 },
    { w: 5, h: 3.2, color: 0x4f5b58 },
    { w: 7, h: 5, color: 0x5f5a5c },
  ]
  let x = -size
  for (const { w, h, color } of facades) {
    const center = x + w / 2
    const front = -size - 0.1
    box(w - 0.1, h, 4, color, center, h / 2, front - 2)
    box(0.95, 2.05, 0.08, 0x33291f, center, 1.02, front)
    box(1.1, 1, 0.08, 0x20282b, center - w / 3.4, 1.6, front)
    box(1.1, 1, 0.08, 0x20282b, center + w / 3.4, 1.6, front)
    x += w
  }
  // Muro del lado del puerto
  box(0.4, 1.1, size * 2, 0x565a56, -size - 0.2, 0.55, 0)

  return street
}
