import { CHARACTERS } from '../data/characters'
import { NOISE, STEP_LENGTH } from '../data/noise'
import { PLAYER } from '../data/player'
import { angleDelta } from './angles'
import { clamp, resolveCollisions } from './collision'
import type { ControlCommand, IssuedCommand } from './commands'
import { emit, forgetOldEvents } from './events'
import { findInteraction } from './interaction'
import type { GameState, PlayerState } from './state'
import { TICK_SECONDS } from './time'
import { stepZombies } from './zombies'

/** Avanza el mundo un tick. Es la única función que cambia el estado. */
export function stepSimulation(state: GameState, commands: readonly IssuedCommand[]): void {
  for (const { playerId, command } of commands) {
    const player = state.players[playerId]
    if (!player) continue
    if (command.type === 'control') applyControl(player, command)
    else interact(state, player, command.targetId, command.action)
  }
  for (const player of Object.values(state.players)) {
    movePlayer(state, player)
    takeSteps(state, player)
  }
  stepZombies(state)
  forgetOldEvents(state)
  state.tick++
}

function applyControl(player: PlayerState, { direction, run, crouch }: ControlCommand): void {
  const { x, z } = direction
  if (!Number.isFinite(x) || !Number.isFinite(z)) return
  // Un largo mayor que 1 permitiría correr de más.
  const scale = 1 / Math.max(1, Math.hypot(x, z))
  player.moveInput = { x: x * scale, z: z * scale }
  player.running = run === true
  player.crouching = crouch === true
}

function interact(state: GameState, player: PlayerState, targetId: string, action: string): void {
  const target = findInteraction(state, player)
  if (target?.id !== targetId || target.action !== action) return
  const open = target.action === 'open'
  state.doors[target.id]!.open = open
  emit(state, open ? 'doorOpen' : 'doorClose', player.position, NOISE.door, player.id)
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

  if (amount > 0) {
    const maxTurn = PLAYER.turnSpeed * TICK_SECONDS
    const turn = angleDelta(player.facing, Math.atan2(moveInput.x, moveInput.z))
    player.facing = angleDelta(0, player.facing + clamp(turn, -maxTurn, maxTurn))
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
  if (player.crouching) return PLAYER.crouchSpeed
  if (player.running) return PLAYER.runSpeed
  return amount >= PLAYER.jogThreshold ? PLAYER.jogSpeed : PLAYER.walkSpeed
}
