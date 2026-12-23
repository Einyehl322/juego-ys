import { PLAYER } from '../data/player'
import { WORLD } from '../data/world'
import { angleDelta } from './angles'
import type { IssuedCommand } from './commands'
import type { GameState, PlayerState } from './state'

export const TICKS_PER_SECOND = 20
export const TICK_SECONDS = 1 / TICKS_PER_SECOND

/** Avanza el mundo un tick. Es la única función que cambia el estado. */
export function stepSimulation(state: GameState, commands: readonly IssuedCommand[]): void {
  for (const issued of commands) applyCommand(state, issued)
  for (const player of Object.values(state.players)) movePlayer(player)
  state.tick++
}

function applyCommand(state: GameState, { playerId, command }: IssuedCommand): void {
  const player = state.players[playerId]
  if (!player) return
  const { x, z } = command.direction
  if (!Number.isFinite(x) || !Number.isFinite(z)) return
  // Un largo mayor que 1 permitiría correr de más.
  const scale = 1 / Math.max(1, Math.hypot(x, z))
  player.moveInput = { x: x * scale, z: z * scale }
}

function movePlayer(player: PlayerState): void {
  const { moveInput, velocity, position } = player
  const amount = Math.hypot(moveInput.x, moveInput.z)
  const speed = targetSpeed(amount)
  const targetX = amount > 0 ? (moveInput.x / amount) * speed : 0
  const targetZ = amount > 0 ? (moveInput.z / amount) * speed : 0

  const changeX = targetX - velocity.x
  const changeZ = targetZ - velocity.z
  const change = Math.hypot(changeX, changeZ)
  const ratio = change > 0 ? Math.min(1, (PLAYER.acceleration * TICK_SECONDS) / change) : 0
  velocity.x += changeX * ratio
  velocity.z += changeZ * ratio

  const limit = WORLD.halfSize - PLAYER.radius
  position.x = clamp(position.x + velocity.x * TICK_SECONDS, -limit, limit)
  position.z = clamp(position.z + velocity.z * TICK_SECONDS, -limit, limit)

  if (amount > 0) {
    const maxTurn = PLAYER.turnSpeed * TICK_SECONDS
    const turn = angleDelta(player.facing, Math.atan2(moveInput.x, moveInput.z))
    player.facing = angleDelta(0, player.facing + clamp(turn, -maxTurn, maxTurn))
  }
}

/** Joystick suave: camina. A fondo: trota. */
function targetSpeed(amount: number): number {
  if (amount === 0) return 0
  return amount >= PLAYER.jogThreshold ? PLAYER.jogSpeed : PLAYER.walkSpeed
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}
