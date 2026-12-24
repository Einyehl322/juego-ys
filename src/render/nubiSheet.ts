import sheet from '../assets/nubi/hojas/nubi.json'
import type { NubiSkin } from '../data/nubi'

const images = import.meta.glob<string>('../assets/nubi/hojas/*.png', { eager: true, query: '?url', import: 'default' })

export type NubiPose = keyof typeof sheet.frames

export function sheetUrl(skin: NubiSkin): string {
  return images[`../assets/nubi/hojas/${sheet.meta.skins[skin].imagen}`]!
}

/** Zona de la hoja que ocupa una pose, de 0 a 1 y con y hacia abajo. */
export function poseRect(pose: NubiPose): { x: number; y: number; w: number; h: number } {
  const { x, y, w, h } = sheet.frames[pose].frame
  const { size } = sheet.meta
  return { x: x / size.w, y: y / size.h, w: w / size.w, h: h / size.h }
}
