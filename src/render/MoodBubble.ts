import * as THREE from 'three'
import type { Mood } from '../sim/mood'

type Shown = Exclude<Mood, 'calm'>

/** Trazos de 24 × 24, del mismo estilo que los botones. */
const ICONS: Record<Shown, { path: string; color: string }> = {
  scared: { path: 'M12 4v10M12 19v.01', color: '#d8432f' },
  breathless: { path: 'M3 8h10a3 3 0 1 0-3-3M3 12h15a3 3 0 1 1-3 3M3 16h7a2.5 2.5 0 1 1-2.5 2.5', color: '#3f7fae' },
  sad: { path: 'M12 20.5 4 12.500a5 5 0 0 1 7-7.200l1 1 1-1a5 5 0 0 1 7 7.200zM12.5 6.500l-2 4 3.5 2-2 4', color: '#b8456b' },
  thirsty: { path: 'M12 3.500c3.5 4.5 5.5 7 5.5 10a5.5 5.5 0 0 1-11 0c0-3 2-5.5 5.5-10z', color: '#2f86c1' },
  hungry: { path: 'M7 3v7M4.5 3v4.500a2.5 2.5 0 0 0 5 0V3M7 10v11M17 21V3c-3 1.5-4 5-4 9h4', color: '#b8651b' },
  sleepy: { path: 'M5 5h8l-8 9h8M15 13h5l-5 6h5', color: '#6d57b5' },
}
const PIXELS = 128
const SIZE = 0.62
const SHOW_SECONDS = 3.5
const EVERY_SECONDS = 12

/** Globito sobre la cabeza que muestra qué le pasa al personaje. */
export class MoodBubble {
  readonly sprite: THREE.Sprite
  private readonly textures = new Map<Shown, THREE.Texture>()
  private readonly material = new THREE.SpriteMaterial({ depthTest: false, fog: false, toneMapped: false })
  private mood: Mood = 'calm'
  private since = 0
  private size = 0

  constructor() {
    this.sprite = new THREE.Sprite(this.material)
    this.sprite.renderOrder = 5
    this.sprite.visible = false
  }

  update(mood: Mood, hidden: boolean, height: number, time: number, deltaSeconds: number): void {
    this.since += deltaSeconds
    if (mood !== this.mood) {
      this.mood = mood
      this.since = 0
      if (mood !== 'calm') {
        this.material.map = this.texture(mood)
        this.material.needsUpdate = true
      }
    }
    // Lo urgente se queda; el resto se asoma de vez en cuando.
    const urgent = mood === 'scared' || mood === 'breathless'
    const shown = !hidden && mood !== 'calm' && (urgent || this.since % EVERY_SECONDS < SHOW_SECONDS)
    this.size = THREE.MathUtils.damp(this.size, shown ? 1 : 0, 14, deltaSeconds)
    this.sprite.visible = this.size > 0.03
    this.sprite.scale.setScalar(SIZE * this.size)
    this.sprite.position.y = height + Math.sin(time * 2.6) * 0.04
  }

  dispose(): void {
    for (const texture of this.textures.values()) texture.dispose()
    this.material.dispose()
  }

  private texture(mood: Shown): THREE.Texture {
    const known = this.textures.get(mood)
    if (known) return known
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = PIXELS
    const pen = canvas.getContext('2d')!
    pen.lineCap = pen.lineJoin = 'round'
    pen.fillStyle = '#fff8ef'
    pen.beginPath()
    pen.arc(64, 54, 48, 0, Math.PI * 2)
    pen.fill()
    pen.beginPath()
    pen.moveTo(50, 96)
    pen.lineTo(64, 122)
    pen.lineTo(78, 96)
    pen.fill()
    const { path, color } = ICONS[mood]
    pen.translate(64 - 30, 54 - 30)
    pen.scale(2.5, 2.5)
    pen.strokeStyle = color
    pen.lineWidth = mood === 'scared' ? 3.6 : 2.2
    pen.stroke(new Path2D(path))
    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    this.textures.set(mood, texture)
    return texture
  }
}
