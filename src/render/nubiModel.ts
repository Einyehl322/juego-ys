import * as THREE from 'three'
import { CAMERA } from '../data/camera'
import type { NubiSkin } from '../data/nubi'
import type { CharacterModel } from './CharacterModel'
import { poseRect, sheetUrl, type NubiPose } from './nubiSheet'
import { screenRight } from './view'

/** Metros que mide en pantalla un cuadro completo de la hoja. */
const FRAME = 1.8
/** Los pies están al 10 % de la altura, medido desde abajo. */
const FEET = 0.1
/** Parte de abajo con la sombra dibujada: se quita al saltar. */
const SHADOW_STRIP = 0.115
const SLEEP_AFTER = 7
const YAW = THREE.MathUtils.degToRad(CAMERA.yawDegrees)
const PITCH = THREE.MathUtils.degToRad(CAMERA.pitchDegrees)
/** Acercarla a la cámara no cambia cómo se ve y evita que el suelo le tape los pies. */
const FORWARD = 0.45

const loader = new THREE.TextureLoader()

/**
 * Nubi es un dibujo: una lámina vertical de cara a la cámara, estirada justo
 * lo que la inclinación la aplasta, para que se vea igual que el original.
 */
export function createNubiModel(): CharacterModel & { setSkin(skin: NubiSkin): void } {
  const root = new THREE.Group()
  const upright = new THREE.Group()
  upright.scale.y = 1 / Math.cos(PITCH)
  root.add(upright)

  const geometry = new THREE.PlaneGeometry(1, 1)
  // Sin luces ni neblina: los colores deben ser los del dibujo.
  const material = new THREE.MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    toneMapped: false,
    side: THREE.DoubleSide,
  })
  const sprite = new THREE.Mesh(geometry, material)
  sprite.visible = false
  upright.add(sprite)

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.3, 24).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x4a2545, transparent: true, opacity: 0.25, depthWrite: false }),
  )
  shadow.position.y = 0.03
  root.add(shadow)

  let drawn = ''
  const show = (pose: NubiPose, airborne: boolean) => {
    const key = `${pose}${airborne}`
    if (key === drawn) return
    drawn = key
    const { x, y, w, h } = poseRect(pose)
    const cut = airborne ? SHADOW_STRIP : 0
    const bottom = (cut - FEET) * FRAME
    const top = (1 - FEET) * FRAME
    const position = geometry.attributes.position as THREE.BufferAttribute
    const uv = geometry.attributes.uv as THREE.BufferAttribute
    // Orden de PlaneGeometry: arriba izquierda, arriba derecha, abajo izquierda, abajo derecha.
    for (const [index, side, up] of [[0, 0, 1], [1, 1, 1], [2, 0, 0], [3, 1, 0]] as const) {
      position.setXYZ(index, (side - 0.5) * FRAME, up ? top : bottom, 0)
      uv.setXY(index, x + side * w, 1 - (up ? y : y + h * (1 - cut)))
    }
    position.needsUpdate = true
    uv.needsUpdate = true
    geometry.computeBoundingSphere()
  }

  let wanted: NubiSkin | undefined
  let look = 1
  let idle = 0
  let lastTime = 0

  return {
    root,
    setSkin(skin) {
      if (skin === wanted) return
      wanted = skin
      loader.load(sheetUrl(skin), (texture) => {
        // Si se eligió otra mientras cargaba, esta ya no sirve.
        if (skin !== wanted) return texture.dispose()
        texture.colorSpace = THREE.SRGBColorSpace
        texture.anisotropy = 4
        material.map?.dispose()
        material.map = texture
        material.needsUpdate = true
        sprite.visible = true
      })
    },
    dispose() {
      wanted = undefined
      material.map?.dispose()
      material.dispose()
      geometry.dispose()
    },
    animate({ effort, crouch, time, charge, action, flinch, fall, facing, jump, waving, asleep, busy }) {
      const delta = Math.min(0.1, Math.max(0, time - lastTime))
      lastTime = time
      const airborne = jump > 0.02
      const running = effort > 0.06
      const lost = fall > 0.05
      idle = running || airborne || waving || busy || action || charge > 0 || flinch > 0.1 || crouch > 0.1 ? 0 : idle + delta
      const sleeping = !lost && (asleep || idle > SLEEP_AFTER)

      const side = screenRight(Math.sin(facing), Math.cos(facing))
      if (Math.abs(side) > 0.2) look = Math.sign(side)

      let pose: NubiPose = '01-normal'
      if (lost || flinch > 0.15) pose = '06-triste'
      else if (sleeping) pose = '05-dormida'
      else if (airborne) pose = '03-salto'
      else if (action || running) pose = '04-correr'
      else if (waving) pose = '02-saludo'
      show(pose, airborne)

      // Un solo dibujo por pose: el movimiento lo pone el código.
      const bounce = running && !airborne ? Math.sin(time * 13.3) : 0
      const still = !running && !airborne && !lost
      const breath = still ? Math.sin(time / (sleeping ? 0.7 : 0.38)) * 0.012 : 0
      const squash = 1 - crouch * 0.14 - charge * 0.1
      // Al golpear se lanza hacia delante y vuelve.
      const lunge = action ? Math.sin((Math.min(2, action.progress) / 2) * Math.PI) : 0

      // Voltear al dormir dejaría las letras Z al revés.
      const mirror = pose === '05-dormida' ? 1 : look
      sprite.scale.set(mirror * (1 + breath + (1 - squash) * 0.5), squash * (1 - breath), 1)
      sprite.rotation.z = THREE.MathUtils.degToRad(bounce * 3) - look * lunge * 0.16
      sprite.position.set(
        side * lunge * 0.3,
        jump * Math.cos(PITCH) + Math.abs(bounce) * 0.06,
        0,
      )
      // La raíz gira con el personaje; la lámina siempre mira a la cámara.
      const turn = YAW - facing
      upright.rotation.y = turn
      const reach = FORWARD * Math.cos(PITCH)
      upright.position.set(Math.sin(turn) * reach, FORWARD * Math.sin(PITCH), Math.cos(turn) * reach)
      shadow.visible = airborne
      shadow.scale.setScalar(Math.max(0.4, 1 - jump * 0.5))
    },
  }
}
