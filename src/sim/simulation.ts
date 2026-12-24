import { CHARACTERS } from '../data/characters'
import { COMBAT } from '../data/combat'
import { CARRY, TASK_SECONDS } from '../data/items'
import { SLEEP } from '../data/needs'
import { NOISE, STEP_LENGTH } from '../data/noise'
import { NUBI_SKINS } from '../data/nubi'
import { PLAYER } from '../data/player'
import { angleDelta } from './angles'
import { MINUTES_PER_TICK } from './clock'
import { queueShove, releaseAttack, stepCombat } from './combat'
import { clamp, resolveCollisions } from './collision'
import type { ControlCommand, IssuedCommand, ItemCommand, LookCommand, SimpleCommand } from './commands'
import { damagePlayer } from './damage'
import { emit, forgetOldEvents } from './events'
import { startGesture, stepGesture } from './gestures'
import { findInteraction } from './interaction'
import { loadRatio } from './inventory'
import { canHeal, recoveryOf, stepNeeds } from './needs'
import type { GameState, PlayerState } from './state'
import { canSleep, dropItem, moveItem, openContainer, startTask, stepTask, takeAll, useItem } from './tasks'
import { TICK_SECONDS } from './time'
import { stepZombies } from './zombies'

/** Avanza el mundo un tick. Es la única función que cambia el estado. */
export function stepSimulation(state: GameState, commands: readonly IssuedCommand[]): void {
  for (const { playerId, command } of commands) {
    const player = state.players[playerId]
    if (!player || player.health <= 0) continue
    if (command.type === 'control') applyControl(player, command)
    else if (command.type === 'shove') queueShove(player)
    else if (command.type === 'gesture') startGesture(state, player, command.gesture)
    else if (command.type === 'look') changeLook(player, command)
    else if (command.type === 'interact') interact(state, player, command.targetId, command.action)
    else handleItems(state, player, command)
  }
  // El tiempo solo se acelera si todos los que viven duermen.
  const living = Object.values(state.players).filter((player) => player.health > 0)
  const allAsleep = living.length > 0 && living.every((player) => player.asleep)
  const minutes = MINUTES_PER_TICK * (allAsleep ? SLEEP.speed : 1)
  if (living.length > 0) state.clock += minutes
  for (const player of Object.values(state.players)) {
    if (player.health <= 0) continue
    stepTask(state, player)
    stepCombat(state, player)
    stepGesture(state, player)
    movePlayer(state, player)
    recover(player)
    takeSteps(state, player)
    const harm = stepNeeds(player, minutes)
    if (harm) damagePlayer(state, player, harm.damage, harm.cause)
  }
  clearEmptyPiles(state)
  stepZombies(state)
  forgetOldEvents(state)
  state.tick++
}

function clearEmptyPiles(state: GameState): void {
  for (const [id, { items, position }] of Object.entries(state.containers)) {
    const inUse = Object.values(state.players).some((player) => player.openContainer === id)
    if (position && items.length === 0 && !inUse) delete state.containers[id]
  }
}

function applyControl(player: PlayerState, { direction, run, crouch, attack }: ControlCommand): void {
  const { x, z } = direction
  if (!Number.isFinite(x) || !Number.isFinite(z)) return
  // Un largo mayor que 1 permitiría correr de más.
  const scale = 1 / Math.max(1, Math.hypot(x, z))
  player.moveInput = { x: x * scale, z: z * scale }
  player.running = run === true
  player.crouching = crouch === true
  if (player.attackHeld && attack !== true) releaseAttack(player)
  player.attackHeld = attack === true
}

function interact(state: GameState, player: PlayerState, targetId: string, action: string): void {
  const target = findInteraction(state, player)
  if (target?.id !== targetId || target.action !== action) return
  if (target.type === 'container') return openContainer(state, player, target.id)
  if (target.type === 'sink') return startTask(player, 'tap', target.id, TASK_SECONDS.tap)
  if (target.type === 'bed') {
    if (canSleep(state, player) === 'yes') player.asleep = true
    return
  }
  const open = target.action === 'open'
  state.doors[target.id]!.open = open
  emit(state, open ? 'doorOpen' : 'doorClose', player.position, NOISE.door, player.id)
}

function changeLook(player: PlayerState, { character, skin }: LookCommand): void {
  if (character !== 'rosa' && character !== 'nubi') return
  player.character = character
  if (NUBI_SKINS.includes(skin)) player.skin = skin
}

function handleItems(state: GameState, player: PlayerState, command: ItemCommand | SimpleCommand): void {
  if (command.type === 'cancelTask') {
    player.task = null
    player.asleep = false
  }
  if (command.type === 'closeContainer') player.openContainer = null
  if (player.asleep) return
  if (command.type === 'takeAll') takeAll(state, player)
  if (command.type !== 'item') return
  if (command.action === 'move') moveItem(state, player, command.itemId)
  if (command.action === 'use') useItem(player, command.itemId)
  if (command.action === 'drop') dropItem(state, player, command.itemId)
}

function movePlayer(state: GameState, player: PlayerState): void {
  const { moveInput, velocity, position } = player
  const amount = Math.hypot(moveInput.x, moveInput.z)
  const speed = targetSpeed(player, amount)
  const targetX = amount > 0 ? (moveInput.x / amount) * speed : 0
  const targetZ = amount > 0 ? (moveInput.z / amount) * speed : 0

  const changeX = targetX - velocity.x
  const changeZ = targetZ - velocity.z
  const change = Math.hypot(changeX, changeZ)
  const ratio = change > 0 ? Math.min(1, (PLAYER.acceleration * TICK_SECONDS) / change) : 0

  const startX = position.x
  const startZ = position.z
  position.x += (velocity.x + changeX * ratio) * TICK_SECONDS
  position.z += (velocity.z + changeZ * ratio) * TICK_SECONDS
  resolveCollisions(state, position, PLAYER.radius)
  // La velocidad real: contra una pared no se camina en el sitio.
  velocity.x = (position.x - startX) / TICK_SECONDS
  velocity.z = (position.z - startZ) / TICK_SECONDS

  // Durante un golpe no cambia de dirección.
  if (amount > 0 && !player.action) {
    const maxTurn = PLAYER.turnSpeed * TICK_SECONDS
    const turn = angleDelta(player.facing, Math.atan2(moveInput.x, moveInput.z))
    player.facing = angleDelta(0, player.facing + clamp(turn, -maxTurn, maxTurn))
  }
}

/** Correr gasta energía; lo demás deja recuperarla. */
function recover(player: PlayerState): void {
  const speed = Math.hypot(player.velocity.x, player.velocity.z)
  if (speed > PLAYER.jogSpeed + 0.3) player.energy -= PLAYER.runEnergy * TICK_SECONDS
  else if (!player.action && player.charge === 0) {
    player.energy += recoveryOf(player) * (speed < PLAYER.walkSpeed + 0.1 ? PLAYER.restEnergy : PLAYER.moveEnergy) * TICK_SECONDS
  }
  player.energy = clamp(player.energy, 0, PLAYER.energy)
  if (player.energy === 0) player.exhausted = true
  else if (player.energy >= PLAYER.exhaustedUntil) player.exhausted = false

  player.sinceHurt += TICK_SECONDS
  if (player.sinceHurt > PLAYER.healDelay && canHeal(player)) {
    player.health = Math.min(PLAYER.health, player.health + PLAYER.healPerSecond * TICK_SECONDS)
  }
}

/** Cada paso hace ruido según cómo se camina. */
function takeSteps(state: GameState, player: PlayerState): void {
  const speed = Math.hypot(player.velocity.x, player.velocity.z)
  if (speed < 0.2) return
  const gait = gaitOf(player, speed)
  player.stepDistance += speed * TICK_SECONDS
  if (player.stepDistance < STEP_LENGTH[gait]) return
  player.stepDistance = 0
  emit(state, 'step', player.position, NOISE[gait] * CHARACTERS[player.character].stepNoise, player.id)
}

function gaitOf(player: PlayerState, speed: number): keyof typeof STEP_LENGTH {
  if (player.crouching) return 'crouch'
  if (speed > (PLAYER.jogSpeed + PLAYER.runSpeed) / 2) return 'run'
  return speed > (PLAYER.walkSpeed + PLAYER.jogSpeed) / 2 ? 'jog' : 'walk'
}

function targetSpeed(player: PlayerState, amount: number): number {
  if (amount === 0) return 0
  if (player.action || player.charge > 0) return PLAYER.jogSpeed * COMBAT.actionMove
  const load = loadRatio(player)
  // Cada kilo de más pesa en las piernas.
  const slow = load > 1 ? Math.max(0.5, 1 - (load - 1) * 0.6) : 1
  if (player.crouching) return PLAYER.crouchSpeed * slow
  if (player.running && !player.exhausted && load < CARRY.noRunAt) return PLAYER.runSpeed * slow
  return (amount >= PLAYER.jogThreshold ? PLAYER.jogSpeed : PLAYER.walkSpeed) * slow
}
