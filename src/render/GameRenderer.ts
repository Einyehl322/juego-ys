import * as THREE from 'three'
import { CAMERA } from '../data/camera'
import { CHARACTERS } from '../data/characters'
import { ACTIONS, COMBAT } from '../data/combat'
import type { NubiSkin } from '../data/nubi'
import { PLAYER } from '../data/player'
import type { StateView } from '../net/NetworkTransport'
import { angleDelta } from '../sim/angles'
import { jumpHeight } from '../sim/gestures'
import type { CharacterId, GameState, PlayerId, PlayerState } from '../sim/state'
import { darkness, twilight } from '../sim/clock'
import { EventReader } from '../sim/EventReader'
import { canChangeMood, moodOf, type Mood } from '../sim/mood'
import { playerSees } from '../sim/vision'
import { MoodBubble } from './MoodBubble'
import { PileView } from './PileView'
import { Ripples } from './Ripples'
import type { ActionPose, CharacterModel } from './CharacterModel'
import { createModel } from './characterModels'
import { SightShade } from './SightShade'
import { Splatter } from './Splatter'
import { WorldView } from './WorldView'
import { ZombieCrowd } from './ZombieCrowd'

/** Más de 2x casi no se nota en el iPhone y cuesta mucho rendimiento. */
const MAX_PIXEL_RATIO = 2
const CAMERA_DISTANCE = 30
const FOG_COLOR = 0x737b78
/** Metros a los que se insinúa un zombie que no se ve. */
const HEARING_HINT = 13
const MOONLIGHT = new THREE.Color(0x7f97c4)
const SUNSET = new THREE.Color(0xff9452)
const DUSK_SKY = new THREE.Color(0x9a86c4)
const DUSK_HAZE = new THREE.Color(0x4a3550)
const MENU_DARKNESS = 0.45
const MENU_ZOOM = 1.5
/** Cuánto se corre el personaje a la derecha: 0 centro, 1 borde. */
const MENU_SHIFT = 0.42
/** Metros sobre el suelo a los que flota el globito. */
const BUBBLE_HEIGHT: Record<CharacterId, number> = { rosa: 2.25, bruno: 2.5, nubi: 2.15 }
const NIGHT_SKY = new THREE.Color(0x10151c)
const SHADOW_SIZE = 1024
const SHADOW_REACH = 13
const SUN_DIRECTION = new THREE.Vector3(5, 18, 10).normalize()

interface PlayerView {
  character: CharacterId
  skin: NubiSkin
  model: CharacterModel
  stride: number
  effort: number
  crouch: number
  flinch: number
  fall: number
  mood: Mood
  moodAge: number
  bubble: MoodBubble
}

/** Dibuja el estado. Nunca lo modifica. */
export class GameRenderer {
  private readonly renderer: THREE.WebGLRenderer
  private readonly scene = new THREE.Scene()
  private readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 90)
  private readonly sun = new THREE.DirectionalLight(0xe6e2d4, 2.4)
  private readonly ambient = new THREE.HemisphereLight(0xb9c4c4, 0x3d4038, 2.5)
  private readonly sky = new THREE.Color(FOG_COLOR)
  private readonly fog = new THREE.Fog(FOG_COLOR, CAMERA_DISTANCE + 3, CAMERA_DISTANCE + 19)
  private readonly sunRight = new THREE.Vector3()
  private readonly sunUp = new THREE.Vector3()
  private readonly cameraOffset = new THREE.Vector3()
  private readonly focus = new THREE.Vector3()
  private readonly goal = new THREE.Vector3()
  private readonly shade = new SightShade()
  private readonly world = new WorldView(this.shade)
  private readonly piles = new PileView(this.shade)
  private readonly crowd = new ZombieCrowd()
  private readonly ripples = new Ripples()
  private readonly splatter = new Splatter()
  private readonly events = new EventReader()
  private readonly players = new Map<PlayerId, PlayerView>()
  private focusReady = false
  private aspect = 1
  private zoom = 1
  private menuTarget = 1
  private menuView = 1

  constructor(container: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
    this.renderer.shadowMap.enabled = true
    container.append(this.renderer.domElement)

    this.scene.background = this.sky
    this.scene.fog = this.fog
    this.scene.add(this.ambient, this.world.root, this.crowd.root, this.ripples.root, this.splatter.mesh, this.piles.root)

    this.sun.castShadow = true
    this.sun.shadow.mapSize.set(SHADOW_SIZE, SHADOW_SIZE)
    this.sun.shadow.normalBias = 0.04
    const area = this.sun.shadow.camera
    area.left = area.bottom = -SHADOW_REACH
    area.right = area.top = SHADOW_REACH
    area.far = 50
    this.scene.add(this.sun, this.sun.target)
    this.sunRight.set(0, 1, 0).cross(SUN_DIRECTION).normalize()
    this.sunUp.copy(SUN_DIRECTION).cross(this.sunRight)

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

  /** factor mayor que 1 acerca; menor que 1 aleja. */
  zoomBy(factor: number): void {
    this.zoom = THREE.MathUtils.clamp(this.zoom * factor, CAMERA.minZoom, CAMERA.maxZoom)
    this.updateProjection()
  }

  /** Partida nueva: nada viene de la anterior. */
  reset(): void {
    this.crowd.reset()
    for (const id of this.players.keys()) this.removePlayer(id)
    this.focusReady = false
  }

  /** En el menú, el personaje queda a la derecha, de cerca y al anochecer. */
  setMenuView(on: boolean): void {
    this.menuTarget = on ? 1 : 0
  }

  render(view: StateView, localPlayerId: PlayerId, deltaSeconds: number, time: number): void {
    if (this.menuView !== this.menuTarget) {
      const next = THREE.MathUtils.damp(this.menuView, this.menuTarget, 5, deltaSeconds)
      this.menuView = Math.abs(next - this.menuTarget) < 0.002 ? this.menuTarget : next
      this.updateProjection()
    }
    for (const [id, player] of Object.entries(view.current.players)) {
      const before = view.previous.players[id] ?? player
      const visual = this.getPlayerView(player)
      const { root } = visual.model
      root.position.x = THREE.MathUtils.lerp(before.position.x, player.position.x, view.alpha)
      root.position.z = THREE.MathUtils.lerp(before.position.z, player.position.z, view.alpha)
      root.rotation.y = before.facing + angleDelta(before.facing, player.facing) * view.alpha

      const speed = Math.hypot(player.velocity.x, player.velocity.z)
      visual.effort = THREE.MathUtils.damp(visual.effort, speed / PLAYER.runSpeed, 12, deltaSeconds)
      visual.crouch = THREE.MathUtils.damp(visual.crouch, player.crouching || player.asleep || player.task?.kind === 'search' ? 1 : 0, 12, deltaSeconds)
      // Al correr, los pasos son más largos.
      visual.stride += speed * (4.8 - 2.2 * visual.effort) * deltaSeconds
      const hurt = player.sinceHurt < 0.3 && player.health < PLAYER.health
      visual.flinch = THREE.MathUtils.damp(visual.flinch, hurt ? 1 : 0, 16, deltaSeconds)
      visual.fall = THREE.MathUtils.damp(visual.fall, player.health <= 0 ? 1 : 0, 6, deltaSeconds)
      visual.moodAge += deltaSeconds
      const mood = moodOf(view.current, player)
      if (canChangeMood(visual.mood, mood, visual.moodAge)) {
        visual.mood = mood
        visual.moodAge = 0
      }
      visual.bubble.sprite.position.copy(root.position)
      visual.bubble.update(visual.mood, this.menuTarget === 1, BUBBLE_HEIGHT[player.character], time, deltaSeconds)
      visual.model.animate({
        mood: visual.mood,
        stride: visual.stride,
        effort: visual.effort,
        crouch: visual.crouch,
        flinch: visual.flinch,
        fall: visual.fall,
        weapon: player.weapon.id,
        charge: Math.min(1, player.charge / COMBAT.chargeTime),
        action: actionPose(before, player, view.alpha),
        jump: jumpNow(before, player, view.alpha),
        waving: player.gesture?.kind === 'wave',
        asleep: player.asleep,
        busy: player.task !== null,
        time,
      })

      if (id === localPlayerId) {
        this.shade.update(view.current, root.position, root.rotation.y, player)
        this.world.update(view.current, root.position, deltaSeconds)
        const { clock } = view.current
        this.lightFor(
          THREE.MathUtils.lerp(darkness(clock) * CHARACTERS[player.character].night, MENU_DARKNESS, this.menuView),
          Math.max(twilight(clock), this.menuView),
        )
        this.follow(root.position, root.rotation.y, deltaSeconds)
      }
    }
    const viewer = view.current.players[localPlayerId]
    this.piles.update(view.current)
    this.crowd.update(view.previous, view.current, view.alpha, viewer, deltaSeconds, time)
    this.showEvents(view.current, localPlayerId)
    this.ripples.update(deltaSeconds)
    this.splatter.update(deltaSeconds)
    this.renderer.render(this.scene, this.camera)
  }

  private showEvents(state: Readonly<GameState>, localPlayerId: PlayerId): void {
    const viewer = state.players[localPlayerId]
    for (const event of this.events.read(state)) {
      if (event.type === 'hit') this.splatter.add(event, 0x4a1f1c)
      if (event.type === 'hurt') this.splatter.add(event, 0x8c2f2a)
      if (!viewer) continue
      // Al correr se ve hasta dónde llega tu propio ruido.
      if (event.type === 'step' && event.source === localPlayerId && viewer.running) {
        this.ripples.add(event, event.radius, 0xe4e6df, 0.35)
      }
      if (!(event.source in state.zombies)) continue
      const distance = Math.hypot(event.x - viewer.position.x, event.z - viewer.position.z)
      if (distance > HEARING_HINT || playerSees(state, viewer, event)) continue
      this.ripples.add(event, event.type === 'bang' || event.type === 'doorBreak' ? 1.6 : 1, 0xd9cf9a, 0.7)
    }
  }

  /** De noche la luz baja y se vuelve azul; nunca llega a negro total. */
  private lightFor(night: number, dusk: number): void {
    this.sun.intensity = THREE.MathUtils.lerp(2.4, 0.5, night)
    this.sun.color.setHex(0xe6e2d4).lerp(MOONLIGHT, night).lerp(SUNSET, dusk * 0.85)
    this.sun.intensity += dusk * 0.9
    this.ambient.intensity = THREE.MathUtils.lerp(2.5, 0.85, night)
    this.ambient.color.setHex(0xb9c4c4).lerp(MOONLIGHT, night).lerp(DUSK_SKY, dusk * 0.6)
    this.sky.setHex(FOG_COLOR).lerp(NIGHT_SKY, night).lerp(DUSK_HAZE, dusk * 0.6)
    this.fog.color.copy(this.sky)
  }

  private removePlayer(id: PlayerId): void {
    const view = this.players.get(id)
    if (!view) return
    this.scene.remove(view.model.root)
    this.scene.remove(view.bubble.sprite)
    view.bubble.dispose()
    view.model.dispose?.()
    this.players.delete(id)
  }

  private getPlayerView({ id, character, skin }: PlayerState): PlayerView {
    let view = this.players.get(id)
    if (view && (view.character !== character || view.skin !== skin)) {
      this.removePlayer(id)
      view = undefined
    }
    if (!view) {
      view = { character, skin, model: createModel(character, skin), stride: 0, effort: 0, crouch: 0, flinch: 0, fall: 0, mood: 'calm', moodAge: 0, bubble: new MoodBubble() }
      this.players.set(id, view)
      this.scene.add(view.model.root, view.bubble.sprite)
    }
    return view
  }

  private follow(target: THREE.Vector3, facing: number, deltaSeconds: number): void {
    this.goal.set(
      target.x + Math.sin(facing) * CAMERA.lookAhead,
      0,
      target.z + Math.cos(facing) * CAMERA.lookAhead,
    )
    this.focus.lerp(this.goal, this.focusReady ? 1 - Math.exp(-CAMERA.followRate * deltaSeconds) : 1)
    this.focusReady = true
    this.camera.position.copy(this.focus).add(this.cameraOffset)
    this.camera.position.y += 0.8
    this.camera.lookAt(this.focus.x, 0.8, this.focus.z)

    // Mueve la sombra por píxeles enteros para que los bordes no tiemblen.
    const texel = (SHADOW_REACH * 2) / SHADOW_SIZE
    const right = this.focus.dot(this.sunRight)
    const up = this.focus.dot(this.sunUp)
    this.sun.target.position
      .copy(this.focus)
      .addScaledVector(this.sunRight, Math.round(right / texel) * texel - right)
      .addScaledVector(this.sunUp, Math.round(up / texel) * texel - up)
    this.sun.position.copy(this.sun.target.position).addScaledVector(SUN_DIRECTION, 25)
  }

  private resize(width: number, height: number): void {
    if (width === 0 || height === 0) return
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO))
    this.renderer.setSize(width, height)
    this.aspect = width / height
    this.updateProjection()
  }

  private updateProjection(): void {
    const zoom = THREE.MathUtils.lerp(this.zoom, MENU_ZOOM, this.menuView)
    const halfHeight = CAMERA.viewHeight / zoom / 2
    const halfWidth = halfHeight * this.aspect
    const shift = halfWidth * MENU_SHIFT * this.menuView
    this.camera.top = halfHeight
    this.camera.bottom = -halfHeight
    this.camera.left = -halfWidth - shift
    this.camera.right = halfWidth - shift
    this.camera.updateProjectionMatrix()
  }
}

function jumpNow(before: PlayerState, now: PlayerState, alpha: number): number {
  const height = ({ gesture }: PlayerState) => (gesture?.kind === 'jump' ? jumpHeight(gesture.elapsed) : 0)
  return THREE.MathUtils.lerp(height(before), height(now), alpha)
}

/** Avance de la acción entre dos ticks, para que el golpe sea fluido. */
function actionPose(before: PlayerState, now: PlayerState, alpha: number): ActionPose | undefined {
  if (!now.action) return undefined
  const { kind, elapsed } = now.action
  const { at, total } = ACTIONS[kind]
  const sameAction = before.action?.kind === kind && before.action.elapsed <= elapsed
  const start = sameAction ? before.action!.elapsed : 0
  const seconds = start + (elapsed - start) * alpha
  return { kind, progress: seconds < at ? seconds / at : 1 + (seconds - at) / (total - at) }
}
