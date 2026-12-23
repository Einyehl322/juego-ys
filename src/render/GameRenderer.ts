import * as THREE from 'three'
import { CAMERA } from '../data/camera'
import { PLAYER } from '../data/player'
import type { StateView } from '../net/NetworkTransport'
import { angleDelta } from '../sim/angles'
import type { PlayerId } from '../sim/state'
import { createRosaModel, type CharacterModel } from './rosaModel'
import { createTestStreet } from './testStreet'

/** Más de 2x casi no se nota en el iPhone y cuesta mucho rendimiento. */
const MAX_PIXEL_RATIO = 2
const CAMERA_DISTANCE = 30
const FOG_COLOR = 0x737b78
/** Radianes de paso por metro recorrido. */
const STRIDE_PER_METER = 4.2

interface PlayerView {
  model: CharacterModel
  stride: number
  effort: number
}

/** Dibuja el estado. Nunca lo modifica. */
export class GameRenderer {
  private readonly renderer: THREE.WebGLRenderer
  private readonly scene = new THREE.Scene()
  private readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 90)
  private readonly sun = new THREE.DirectionalLight(0xe6e2d4, 2.6)
  private readonly cameraOffset = new THREE.Vector3()
  private readonly focus = new THREE.Vector3()
  private readonly players = new Map<PlayerId, PlayerView>()
  private focusReady = false

  constructor(container: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
    this.renderer.shadowMap.enabled = true
    container.append(this.renderer.domElement)

    this.scene.background = new THREE.Color(FOG_COLOR)
    this.scene.fog = new THREE.Fog(FOG_COLOR, CAMERA_DISTANCE + 2, CAMERA_DISTANCE + 17)
    this.scene.add(new THREE.HemisphereLight(0xb9c4c4, 0x3d4038, 2.5), createTestStreet())

    this.sun.castShadow = true
    this.sun.shadow.mapSize.set(1024, 1024)
    this.sun.shadow.normalBias = 0.03
    const area = this.sun.shadow.camera
    area.left = area.bottom = -11
    area.right = area.top = 11
    area.far = 50
    this.scene.add(this.sun, this.sun.target)

    const pitch = THREE.MathUtils.degToRad(CAMERA.pitchDegrees)
    const yaw = THREE.MathUtils.degToRad(CAMERA.yawDegrees)
    this.cameraOffset
      .set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
      .multiplyScalar(CAMERA_DISTANCE)

    // Cubre el giro del teléfono y la aparición de las barras de Safari.
    const resize = () => this.resize(container.clientWidth, container.clientHeight)
    new ResizeObserver(resize).observe(container)
    resize()
  }

  render(view: StateView, localPlayerId: PlayerId, deltaSeconds: number, time: number): void {
    for (const [id, player] of Object.entries(view.current.players)) {
      const before = view.previous.players[id] ?? player
      const visual = this.getPlayerView(id)
      const { root } = visual.model
      root.position.x = THREE.MathUtils.lerp(before.position.x, player.position.x, view.alpha)
      root.position.z = THREE.MathUtils.lerp(before.position.z, player.position.z, view.alpha)
      root.rotation.y = before.facing + angleDelta(before.facing, player.facing) * view.alpha

      const speed = Math.hypot(player.velocity.x, player.velocity.z)
      visual.effort = THREE.MathUtils.damp(visual.effort, speed / PLAYER.jogSpeed, 12, deltaSeconds)
      visual.stride += speed * STRIDE_PER_METER * deltaSeconds
      visual.model.animate(visual.stride, visual.effort, time)

      if (id === localPlayerId) this.follow(root.position, deltaSeconds)
    }
    this.renderer.render(this.scene, this.camera)
  }

  private getPlayerView(id: PlayerId): PlayerView {
    let view = this.players.get(id)
    if (!view) {
      // Bruno tendrá su modelo en la fase 4, cuando se pueda elegir.
      view = { model: createRosaModel(), stride: 0, effort: 0 }
      this.players.set(id, view)
      this.scene.add(view.model.root)
    }
    return view
  }

  private follow(target: THREE.Vector3, deltaSeconds: number): void {
    const blend = this.focusReady ? 1 - Math.exp(-CAMERA.followRate * deltaSeconds) : 1
    this.focusReady = true
    this.focus.lerp(target, blend)
    this.camera.position.copy(this.focus).add(this.cameraOffset)
    this.camera.position.y += 0.8
    this.camera.lookAt(this.focus.x, 0.8, this.focus.z)
    this.sun.target.position.copy(this.focus)
    this.sun.position.set(this.focus.x + 4, 18, this.focus.z + 11)
  }

  private resize(width: number, height: number): void {
    if (width === 0 || height === 0) return
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO))
    this.renderer.setSize(width, height)
    const halfHeight = CAMERA.viewHeight / 2
    const halfWidth = (halfHeight * width) / height
    this.camera.left = -halfWidth
    this.camera.right = halfWidth
    this.camera.top = halfHeight
    this.camera.bottom = -halfHeight
    this.camera.updateProjectionMatrix()
  }
}
