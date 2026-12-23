import * as Phaser from 'phaser'
import { updateDebug } from '../ui/debug'
import { getPixelRatio } from './createGame'
import { screenToWorld, TILE_HEIGHT, TILE_WIDTH, worldToScreen } from './iso'

const GRID = 10
const SPEED = 4 // casillas por segundo

/** Escena temporal del paso 1: comprueba pantalla, toque y fluidez. */
export class TestScene extends Phaser.Scene {
  private marker!: Phaser.GameObjects.Container
  private position = { x: GRID / 2, y: GRID / 2 }
  private target = { x: GRID / 2, y: GRID / 2 }

  constructor() {
    super('test')
  }

  create(): void {
    this.drawFloor()
    this.marker = this.drawMarker()

    this.fitCamera()
    this.scale.on(Phaser.Scale.Events.RESIZE, this.fitCamera, this)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.fitCamera, this)
    })

    this.input.on(Phaser.Input.Events.POINTER_DOWN, this.moveTo, this)
    this.input.on(Phaser.Input.Events.POINTER_MOVE, (pointer: Phaser.Input.Pointer) => {
      if (pointer.isDown) this.moveTo(pointer)
    })
  }

  update(_time: number, delta: number): void {
    const dx = this.target.x - this.position.x
    const dy = this.target.y - this.position.y
    const distance = Math.hypot(dx, dy)
    if (distance > 0) {
      const step = Math.min(distance, (SPEED * delta) / 1000)
      this.position.x += (dx / distance) * step
      this.position.y += (dy / distance) * step
    }

    const screen = worldToScreen(this.position.x, this.position.y)
    this.marker.setPosition(screen.x, screen.y)
    updateDebug(this.game.loop.actualFps)
  }

  private moveTo(pointer: Phaser.Input.Pointer): void {
    const point = pointer.positionToCamera(this.cameras.main) as Phaser.Math.Vector2
    const world = screenToWorld(point.x, point.y)
    this.target.x = Phaser.Math.Clamp(world.x, 0, GRID)
    this.target.y = Phaser.Math.Clamp(world.y, 0, GRID)
  }

  /** Centra el piso y lo ajusta para que siempre quepa entero. */
  private fitCamera(): void {
    const { width, height } = this.scale
    const camera = this.cameras.main
    const fit = Math.min(width / (GRID * TILE_WIDTH), height / (GRID * TILE_HEIGHT)) * 0.88
    camera.setSize(width, height)
    camera.setZoom(Math.min(fit, 2 * getPixelRatio()))
    camera.centerOn(0, (GRID * TILE_HEIGHT) / 2)
  }

  private drawFloor(): void {
    const floor = this.add.graphics()
    for (let y = 0; y < GRID; y++) {
      for (let x = 0; x < GRID; x++) {
        const corners = [
          worldToScreen(x, y),
          worldToScreen(x + 1, y),
          worldToScreen(x + 1, y + 1),
          worldToScreen(x, y + 1),
        ].map((corner) => new Phaser.Math.Vector2(corner.x, corner.y))
        floor.fillStyle((x + y) % 2 === 0 ? 0x2b302c : 0x333a34)
        floor.fillPoints(corners, true)
      }
    }
  }

  private drawMarker(): Phaser.GameObjects.Container {
    const shadow = this.add.ellipse(0, 0, 30, 14, 0x000000, 0.4)
    const body = this.add.graphics()
    body.fillStyle(0xe88aa8)
    body.fillTriangle(-13, -34, -10, -50, -2, -40)
    body.fillTriangle(13, -34, 10, -50, 2, -40)
    body.fillEllipse(0, -11, 20, 24)
    body.fillCircle(0, -31, 13)
    return this.add.container(0, 0, [shadow, body])
  }
}
