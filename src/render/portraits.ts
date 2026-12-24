import * as THREE from 'three'
import { NUBI_SKINS, type NubiSkin } from '../data/nubi'
import { createModel } from './characterModels'

const PIXELS = 256
let portraits: Map<string, string> | undefined

/** Foto de cada personaje, tomada una sola vez a su propio modelo 3D. */
export function portraitOf(character: 'rosa' | 'nubi', skin: NubiSkin): string {
  portraits ??= takeAll()
  return portraits.get(character === 'nubi' ? skin : character)!
}

function takeAll(): Map<string, string> {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true })
  renderer.setSize(PIXELS, PIXELS, false)
  const scene = new THREE.Scene()
  const sun = new THREE.DirectionalLight(0xffd9b0, 2.6)
  sun.position.set(2, 3, 3)
  scene.add(sun, new THREE.HemisphereLight(0xc9c4dc, 0x4a4048, 2.4))
  const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 10)

  const result = new Map<string, string>()
  const looks = [...NUBI_SKINS.map((skin) => ['nubi', skin] as const), ['rosa', 'original'] as const]
  for (const [character, skin] of looks) {
    const model = createModel(character, skin)
    model.animate({
      stride: 0, effort: 0, crouch: 0, time: 1, charge: 0, action: undefined, weapon: 'fists', flinch: 0, fall: 0,
      jump: 0, waving: false, asleep: false, busy: false, mood: 'calm',
    })
    model.root.rotation.y = 0.4
    const top = character === 'nubi' ? 1.32 : 1.45
    camera.position.set(0, top + 0.12, 1.95)
    camera.lookAt(0, top, 0)
    scene.add(model.root)
    renderer.render(scene, camera)
    result.set(character === 'nubi' ? skin : character, renderer.domElement.toDataURL())
    scene.remove(model.root)
    model.dispose?.()
  }
  renderer.dispose()
  // iOS permite pocos lienzos 3D a la vez: se devuelve enseguida.
  renderer.forceContextLoss()
  return result
}
