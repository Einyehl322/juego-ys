import * as Phaser from 'phaser'
import { TestScene } from './TestScene'

/** Más de 2x casi no se nota en el iPhone y cuesta mucho rendimiento. */
const MAX_PIXEL_RATIO = 2

export function getPixelRatio(): number {
  return Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO)
}

export function createGame(parent: HTMLElement): Phaser.Game {
  const ratio = getPixelRatio()

  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    backgroundColor: '#0d0f0e',
    // El lienzo usa píxeles reales y se reduce con CSS, para verse nítido.
    scale: {
      mode: Phaser.Scale.NONE,
      width: Math.max(1, Math.round(parent.clientWidth * ratio)),
      height: Math.max(1, Math.round(parent.clientHeight * ratio)),
      zoom: 1 / ratio,
    },
    scene: [TestScene],
  })

  game.events.once(Phaser.Core.Events.READY, () => {
    // Cubre el giro del teléfono y la aparición de las barras de Safari.
    new ResizeObserver(() => {
      const width = parent.clientWidth
      const height = parent.clientHeight
      if (width === 0 || height === 0) return
      const current = getPixelRatio()
      game.scale.setZoom(1 / current)
      game.scale.resize(Math.round(width * current), Math.round(height * current))
    }).observe(parent)
  })

  return game
}
