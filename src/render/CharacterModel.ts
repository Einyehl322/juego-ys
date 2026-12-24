import type * as THREE from 'three'
import type { WeaponId } from '../data/combat'
import type { Mood } from '../sim/mood'

/** Lo que el render necesita de un personaje, sin saber cómo está hecho. */
export interface CharacterModel {
  root: THREE.Group
  animate(pose: CharacterPose): void
  dispose?(): void
}

export interface CharacterPose {
  /** Avance del paso, en radianes. */
  stride: number
  /** 0 quieto, 1 corriendo a fondo. */
  effort: number
  /** 0 de pie, 1 agachado. */
  crouch: number
  /** Segundos, para la respiración y la cola. */
  time: number
  /** 0 a 1: cuánto se ha cargado el golpe. */
  charge: number
  action: ActionPose | undefined
  weapon: WeaponId
  /** 0 a 1: encogida por un golpe recibido. */
  flinch: number
  /** 0 de pie, 1 tendida en el suelo. */
  fall: number
  /** Metros sobre el suelo. */
  jump: number
  waving: boolean
  asleep: boolean
  /** Haciendo algo que toma tiempo. */
  busy: boolean
  mood: Mood
}

export interface ActionPose {
  kind: 'swing' | 'shove' | 'finish'
  /** 0 a 1 antes del golpe; 1 a 2 después. */
  progress: number
}
