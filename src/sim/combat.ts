import { CHARACTERS } from '../data/characters'
import { ACTIONS, COMBAT, WEAPONS } from '../data/combat'
import { BODY_HEIGHT } from '../data/vision'
import { angleDelta } from './angles'
import { clamp } from './collision'
import { emit } from './events'
import { strengthOf } from './needs'
import { random, randomBetween } from './random'
import type { GameState, PlayerState, ZombieState } from './state'
import { TICK_SECONDS } from './time'
import { sightBlocked } from './vision'

const HALF_ARC = (COMBAT.halfArcDegrees * Math.PI) / 180

/** Al soltar el botón sale el golpe, con la carga acumulada. */
export function releaseAttack(player: PlayerState): void {
  player.queued = { kind: 'swing', power: clamp(player.charge / COMBAT.chargeTime, 0, 1) }
  player.charge = 0
}

export function queueShove(player: PlayerState): void {
  player.queued = { kind: 'shove', power: 0 }
}

export function stepCombat(state: GameState, player: PlayerState): void {
  const { action } = player
  if (!action) {
    if (player.queued) startAction(state, player)
    else if (player.attackHeld) player.charge += TICK_SECONDS
    return
  }
  const { at, total } = ACTIONS[action.kind]
  const before = action.elapsed
  action.elapsed += TICK_SECONDS * action.speed
  if (before < at && action.elapsed >= at) strike(state, player)
  if (action.elapsed >= total) player.action = null
}

function startAction(state: GameState, player: PlayerState): void {
  const { kind: wanted, power } = player.queued!
  player.queued = null
  const standing = nearest(state, player, COMBAT.aimDistance, false)
  const fallen = nearest(state, player, COMBAT.finishReach + 0.3, true)
  // Si solo queda uno en el suelo, atacar lo remata.
  const kind = wanted === 'swing' && !standing && fallen ? 'finish' : wanted
  const target = kind === 'finish' ? fallen : standing
  if (target) player.facing = angleTo(player, target)

  const cost = ACTIONS[kind].energy * (1 + (COMBAT.chargeEnergy - 1) * power)
  const tired = player.energy < cost
  player.energy = Math.max(0, player.energy - cost)
  player.action = { kind, power, elapsed: 0, tired, speed: tired ? COMBAT.tiredSpeed : 1 }
  emit(state, 'swing', player.position, 0, player.id)
}

function strike(state: GameState, player: PlayerState): void {
  const { kind, power, tired } = player.action!
  const { shove } = CHARACTERS[player.character]
  const strength = strengthOf(player)
  const effort = tired ? COMBAT.tiredDamage : 1

  if (kind === 'shove') {
    const targets = inArc(state, player, COMBAT.shoveReach, false).slice(0, COMBAT.shoveTargets)
    for (const zombie of targets) {
      push(player, zombie, COMBAT.shoveSpeed * shove * effort, COMBAT.shoveStagger)
      if (random(state) < COMBAT.shoveKnockdown * shove * effort) knockDown(state, zombie)
    }
    if (targets[0]) emit(state, 'shove', targets[0].position, 3, player.id)
    return
  }

  const weapon = WEAPONS[player.weapon.id]
  if (kind === 'finish') {
    const target = nearest(state, player, COMBAT.finishReach, true)
    if (target) hit(state, player, target, COMBAT.finishDamage * strength * effort, false)
    return
  }
  // A plena carga el golpe alcanza a dos.
  const targets = inArc(state, player, weapon.reach, false).slice(0, power === 1 ? 2 : 1)
  const damage = weapon.damage * (1 + (COMBAT.chargeDamage - 1) * power) * strength * effort
  for (const zombie of targets) {
    push(player, zombie, COMBAT.hitSpeed * (1 + power), COMBAT.hitStagger)
    hit(state, player, zombie, damage * randomBetween(state, 0.9, 1.1), random(state) < COMBAT.chargedKnockdown * power)
  }
}

function hit(state: GameState, player: PlayerState, zombie: ZombieState, damage: number, topples: boolean): void {
  zombie.health -= damage
  emit(state, 'hit', zombie.position, COMBAT.hitNoise, player.id)
  wearWeapon(state, player)
  if (zombie.health <= 0) {
    zombie.mode = 'dead'
    zombie.stagger = 0
    zombie.velocity = { x: 0, z: 0 }
    zombie.goal = null
    zombie.prey = null
    zombie.door = null
    player.kills++
    emit(state, 'kill', zombie.position, 0, player.id)
  } else if (topples) {
    knockDown(state, zombie)
  }
}

function wearWeapon(state: GameState, player: PlayerState): void {
  if (player.weapon.id === 'fists') return
  player.weapon.uses--
  if (player.weapon.uses > 0) return
  player.weapon = { id: 'fists', uses: 0 }
  emit(state, 'weaponBreak', player.position, COMBAT.hitNoise, player.id)
}

function push(player: PlayerState, zombie: ZombieState, speed: number, stagger: number): void {
  const angle = angleTo(player, zombie)
  zombie.velocity = { x: Math.sin(angle) * speed, z: Math.cos(angle) * speed }
  zombie.stagger = stagger
  zombie.door = null
  // El golpe le interrumpe el ataque y le dice dónde estás.
  zombie.mode = 'chase'
  zombie.prey = player.id
  zombie.goal = { ...player.position }
  zombie.timer = 6
}

function knockDown(state: GameState, zombie: ZombieState): void {
  if (zombie.crawling) return
  zombie.mode = 'down'
  zombie.stagger = 0
  zombie.timer = randomBetween(state, COMBAT.downTime.min, COMBAT.downTime.max)
  zombie.crawling = random(state) < COMBAT.crippleChance
}

export function isOnGround(zombie: Readonly<ZombieState>): boolean {
  return zombie.mode === 'down' || zombie.crawling
}

/** Zombies al alcance, del más cercano al más lejano; las paredes protegen. */
function reachable(state: GameState, player: PlayerState, reach: number, onGround: boolean): ZombieState[] {
  return Object.values(state.zombies)
    .filter(
      (zombie) =>
        zombie.mode !== 'dead' &&
        isOnGround(zombie) === onGround &&
        distanceTo(player, zombie) <= reach &&
        !sightBlocked(state, player.position, zombie.position, BODY_HEIGHT.standing),
    )
    .sort((a, b) => distanceTo(player, a) - distanceTo(player, b))
}

function nearest(state: GameState, player: PlayerState, reach: number, onGround: boolean): ZombieState | undefined {
  return reachable(state, player, reach, onGround)[0]
}

function inArc(state: GameState, player: PlayerState, reach: number, onGround: boolean): ZombieState[] {
  return reachable(state, player, reach, onGround).filter(
    (zombie) => Math.abs(angleDelta(player.facing, angleTo(player, zombie))) <= HALF_ARC,
  )
}

function distanceTo(player: PlayerState, zombie: ZombieState): number {
  return Math.hypot(zombie.position.x - player.position.x, zombie.position.z - player.position.z)
}

function angleTo(player: PlayerState, zombie: ZombieState): number {
  return Math.atan2(zombie.position.x - player.position.x, zombie.position.z - player.position.z)
}
