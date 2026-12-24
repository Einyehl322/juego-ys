import { MAP } from '../data/map'
import { PLAYER } from '../data/player'
import { BODY_HEIGHT } from '../data/vision'
import { HORDE, ZOMBIE, ZOMBIE_NOISE } from '../data/zombies'
import { angleDelta } from './angles'
import { clamp, overlapsCircle, resolveCollisions } from './collision'
import { emit, type GameEvent } from './events'
import { GAME_MAP, isClosed } from './map'
import { canWalkStraight, isFreeSpot, isReachable, routeTo } from './navigation'
import { random, randomBetween } from './random'
import type { GameState, PlayerState, Vec2, ZombieState } from './state'
import { TICK_SECONDS, TICKS_PER_SECOND } from './time'
import { canHear, playerSees, sightBlocked } from './vision'

const SIGHT_HALF_ANGLE = (ZOMBIE.sightHalfAngleDegrees * Math.PI) / 180
const LOOK_VARIANTS = 1000

export function isDead(zombie: Readonly<ZombieState>): boolean {
  return zombie.mode === 'dead'
}

export function addZombie(state: GameState, position: Vec2): ZombieState {
  const id = `z${state.nextZombieId++}`
  const zombie: ZombieState = {
    id,
    look: Math.floor(random(state) * LOOK_VARIANTS),
    position: { ...position },
    velocity: { x: 0, z: 0 },
    facing: randomBetween(state, -Math.PI, Math.PI),
    health: randomBetween(state, ZOMBIE.health.min, ZOMBIE.health.max),
    pace: randomBetween(state, 1 - ZOMBIE.speedVariation, 1 + ZOMBIE.speedVariation),
    mode: 'idle',
    timer: randomBetween(state, 1, 8),
    stagger: 0,
    alert: 0,
    goal: null,
    prey: null,
    door: null,
    crawling: false,
  }
  state.zombies[id] = zombie
  return zombie
}

/** Llena el barrio al empezar la partida. */
export function populate(state: GameState): void {
  state.hordeActive = true
  for (const spot of HORDE.indoors) addZombie(state, spot)
  for (let i = 0; i < HORDE.start; i++) {
    const spot = findArrivalSpot(state, HORDE.startDistance)
    if (spot) addZombie(state, spot)
  }
}

export function stepZombies(state: GameState): void {
  // Los ruidos se oyen un tick después: así el orden no importa.
  const noises = state.events.filter((event) => event.tick === state.tick - 1 && event.radius > 0)
  const zombies = Object.values(state.zombies).filter((zombie) => !isDead(zombie))
  for (const zombie of zombies) stepZombie(state, zombie, noises)
  separate(state, zombies)
  receiveArrivals(state, zombies.length)
}

function stepZombie(state: GameState, zombie: ZombieState, noises: GameEvent[]): void {
  zombie.timer = Math.max(0, zombie.timer - TICK_SECONDS)
  if (zombie.stagger > 0) {
    zombie.stagger = Math.max(0, zombie.stagger - TICK_SECONDS)
    slide(state, zombie)
    return
  }
  if (zombie.mode === 'down') {
    slide(state, zombie)
    if (zombie.timer === 0) startSearch(zombie, zombie.goal ?? zombie.position)
    return
  }
  if (zombie.mode === 'attack') {
    attack(state, zombie)
    return
  }
  if (zombie.mode === 'recover') {
    stand(zombie)
    if (zombie.timer === 0) resumeChase(zombie)
    return
  }

  look(state, zombie)
  listen(state, zombie, noises)
  groan(state, zombie)

  switch (zombie.mode) {
    case 'idle':
      stand(zombie)
      if (zombie.timer === 0) startWander(state, zombie)
      break
    case 'eat':
      stand(zombie)
      if (zombie.timer === 0) rest(state, zombie)
      break
    case 'wander':
      if (walkTo(state, zombie, ZOMBIE.wanderSpeed) !== 'walking' || zombie.timer === 0) rest(state, zombie)
      break
    case 'investigate':
      seek(state, zombie, ZOMBIE.investigateSpeed)
      break
    case 'chase':
      seek(state, zombie, ZOMBIE.chaseSpeed)
      break
    case 'bang':
      bang(state, zombie)
      break
  }
}

/** Vista: cuanto más cerca, más rápido se da cuenta. */
function look(state: GameState, zombie: ZombieState): void {
  let nearest: PlayerState | undefined
  let nearestDistance = Infinity
  for (const player of Object.values(state.players)) {
    if (player.health <= 0) continue
    const dx = player.position.x - zombie.position.x
    const dz = player.position.z - zombie.position.z
    const distance = Math.hypot(dx, dz)
    const range = player.crouching ? ZOMBIE.sightRangeCrouched : ZOMBIE.sightRange
    if (distance > range || distance >= nearestDistance) continue
    // Mientras persigue, no pierde de vista a quien le da la vuelta de cerca.
    const angle = Math.abs(angleDelta(zombie.facing, Math.atan2(dx, dz)))
    if (angle > SIGHT_HALF_ANGLE && !(zombie.prey && distance < ZOMBIE.instantSight)) continue
    const height = player.crouching ? BODY_HEIGHT.crouched : BODY_HEIGHT.standing
    if (sightBlocked(state, zombie.position, player.position, height)) continue
    nearest = player
    nearestDistance = distance
  }
  if (!nearest) {
    zombie.alert = Math.max(0, zombie.alert - ZOMBIE.forgetRate * TICK_SECONDS)
    return
  }

  const closeness = 1 - nearestDistance / ZOMBIE.sightRange
  const notice = ZOMBIE.noticeFar + (ZOMBIE.noticeNear - ZOMBIE.noticeFar) * closeness
  zombie.alert = nearestDistance < ZOMBIE.instantSight ? 1 : Math.min(1, zombie.alert + notice * TICK_SECONDS)
  if (zombie.alert < 1 && zombie.prey !== nearest.id) return
  if (!zombie.prey) emit(state, 'alert', zombie.position, ZOMBIE_NOISE.alert, zombie.id)
  zombie.prey = nearest.id
  zombie.goal = { ...nearest.position }
  zombie.timer = ZOMBIE.chaseMemory
  // Si el camino directo sigue cerrado, no deja de golpear la puerta.
  if (zombie.mode !== 'bang') zombie.mode = 'chase'
}

/** Oído: va hacia el ruido. Los de otros zombies solo mueven a los distraídos. */
function listen(state: GameState, zombie: ZombieState, noises: GameEvent[]): void {
  for (const noise of noises) {
    if (noise.source === zombie.id) continue
    const fromPlayer = noise.source in state.players
    if (!fromPlayer && zombie.mode !== 'idle' && zombie.mode !== 'wander') continue
    if (!canHear(state, noise, zombie.position)) continue
    if (fromPlayer && state.players[noise.source]!.health <= 0) continue
    zombie.goal = { x: noise.x, z: noise.z }
    if (zombie.mode === 'chase' || zombie.mode === 'bang') {
      zombie.timer = Math.max(zombie.timer, ZOMBIE.chaseMemory)
      continue
    }
    zombie.mode = 'investigate'
    zombie.timer = ZOMBIE.investigateTime
  }
}

/** Persigue o investiga; golpea lo que le cierre el paso. */
function seek(state: GameState, zombie: ZombieState, speed: number): void {
  if (startAttack(state, zombie)) return
  if (zombie.timer === 0 || !zombie.goal) {
    rest(state, zombie)
    return
  }
  const result = walkTo(state, zombie, speed)
  if (result === 'lost') rest(state, zombie)
  if (result !== 'arrived') return
  const prey = zombie.prey && state.players[zombie.prey]
  if (prey && prey.health <= 0) {
    zombie.mode = 'eat'
    zombie.timer = ZOMBIE.eatTime
    zombie.prey = null
  } else if (zombie.mode === 'chase') {
    // Llegó a donde te vio por última vez: busca por ahí.
    startSearch(zombie, nearbySpot(state, zombie.position, 1.5, 4) ?? zombie.position)
  } else {
    // Mira alrededor antes de olvidarse.
    zombie.facing = angleDelta(0, zombie.facing + Math.sin(state.tick * 0.06 + zombie.look) * 0.06)
    zombie.timer = Math.min(zombie.timer, 4)
  }
}

function startSearch(zombie: ZombieState, goal: Vec2): void {
  zombie.mode = 'investigate'
  zombie.goal = { ...goal }
  zombie.prey = null
  zombie.timer = ZOMBIE.investigateTime / 2
}

function resumeChase(zombie: ZombieState): void {
  zombie.mode = zombie.door ? 'bang' : 'chase'
  zombie.timer = ZOMBIE.chaseMemory
}

function rest(state: GameState, zombie: ZombieState): void {
  stand(zombie)
  zombie.mode = 'idle'
  zombie.goal = null
  zombie.prey = null
  zombie.door = null
  zombie.timer = randomBetween(state, 2, 9)
}

function startWander(state: GameState, zombie: ZombieState): void {
  const goal = nearbySpot(state, zombie.position, 2, 8)
  zombie.timer = randomBetween(state, 8, 16)
  if (!goal) return
  zombie.mode = 'wander'
  zombie.goal = goal
}

function nearbySpot(state: GameState, from: Vec2, min: number, max: number): Vec2 | undefined {
  for (let attempt = 0; attempt < 6; attempt++) {
    const angle = randomBetween(state, 0, Math.PI * 2)
    const distance = randomBetween(state, min, max)
    const spot = { x: from.x + Math.sin(angle) * distance, z: from.z + Math.cos(angle) * distance }
    if (inBounds(spot) && canWalkStraight(state, from, spot)) return spot
  }
  return undefined
}

function inBounds({ x, z }: Vec2): boolean {
  const { minX, maxX, minZ, maxZ } = GAME_MAP.bounds
  const margin = ZOMBIE.radius
  return x > minX + margin && x < maxX - margin && z > minZ + margin && z < maxZ - margin
}

function walkTo(state: GameState, zombie: ZombieState, speed: number): 'walking' | 'arrived' | 'lost' {
  const { position, goal } = zombie
  if (!goal) return 'lost'
  if (Math.hypot(goal.x - position.x, goal.z - position.z) < 0.5) {
    stand(zombie)
    return 'arrived'
  }
  const route = routeTo(state, position, goal)
  if (!route) return 'lost'
  if (route.door) {
    // Quien solo pasea no rompe puertas.
    if (zombie.mode === 'wander') return 'lost'
    const door = GAME_MAP.doors.find((d) => d.id === route.door)!
    if (overlapsCircle(door.rect, position, ZOMBIE.radius + 0.35)) {
      zombie.mode = 'bang'
      zombie.door = door.id
      zombie.timer = Math.max(zombie.timer, ZOMBIE.doorPatience)
      stand(zombie)
      return 'walking'
    }
  }
  const angle = Math.atan2(route.point.x - position.x, route.point.z - position.z)
  const off = turnTo(zombie, angle)
  const pace = (zombie.crawling ? Math.min(speed, ZOMBIE.crawlSpeed) : speed) * zombie.pace
  const forward = pace * Math.max(0, Math.cos(off))
  move(state, zombie, Math.sin(angle) * forward, Math.cos(angle) * forward)
  return 'walking'
}

/** Golpea la puerta hasta romperla, olvidarse o que alguien la abra. */
function bang(state: GameState, zombie: ZombieState): void {
  stand(zombie)
  const door = GAME_MAP.doors.find((d) => d.id === zombie.door)
  const doorState = door && state.doors[door.id]
  if (!door || !doorState || !isClosed(state, door.id) || zombie.timer === 0) {
    zombie.door = null
    zombie.mode = zombie.prey ? 'chase' : 'investigate'
    return
  }
  turnTo(zombie, Math.atan2(door.center.x - zombie.position.x, door.center.z - zombie.position.z))
  // Cada uno golpea a su ritmo, según su aspecto.
  if ((state.tick + zombie.look) % Math.round(ZOMBIE.doorHitTime * TICKS_PER_SECOND) !== 0) return
  doorState.health = Math.max(0, doorState.health - ZOMBIE.doorDamage)
  const broken = doorState.health === 0
  if (broken) doorState.open = true
  const radius = broken ? ZOMBIE_NOISE.doorBreak : ZOMBIE_NOISE.bang
  emit(state, broken ? 'doorBreak' : 'bang', door.center, radius, zombie.id)
}

function startAttack(state: GameState, zombie: ZombieState): boolean {
  const target = nearestPlayer(state, zombie, ZOMBIE.attackRange)
  if (!target || sightBlocked(state, zombie.position, target.position, BODY_HEIGHT.standing)) return false
  zombie.mode = 'attack'
  zombie.prey = target.id
  zombie.goal = { ...target.position }
  zombie.timer = ZOMBIE.attackWindup
  stand(zombie)
  return true
}

function attack(state: GameState, zombie: ZombieState): void {
  stand(zombie)
  const target = zombie.prey ? state.players[zombie.prey] : undefined
  if (target) {
    turnTo(zombie, Math.atan2(target.position.x - zombie.position.x, target.position.z - zombie.position.z))
  }
  if (zombie.timer > 0) return
  if (target && target.health > 0) {
    const distance = Math.hypot(target.position.x - zombie.position.x, target.position.z - zombie.position.z)
    // Apartarse a tiempo esquiva el golpe.
    if (distance <= ZOMBIE.attackReach && !sightBlocked(state, zombie.position, target.position, BODY_HEIGHT.standing)) {
      hurtPlayer(state, target, randomBetween(state, ZOMBIE.damage.min, ZOMBIE.damage.max) * (zombie.crawling ? 0.6 : 1))
    }
  }
  zombie.mode = 'recover'
  zombie.timer = ZOMBIE.attackRecovery
}

function hurtPlayer(state: GameState, player: PlayerState, damage: number): void {
  player.health = Math.max(0, player.health - damage)
  player.sinceHurt = 0
  emit(state, 'hurt', player.position, 0, player.id)
  if (player.health > 0) return
  player.diedAtTick = state.tick
  player.velocity = { x: 0, z: 0 }
  player.moveInput = { x: 0, z: 0 }
  player.attackHeld = false
  player.charge = 0
  player.queued = null
  player.action = null
  emit(state, 'death', player.position, 0, player.id)
}

function nearestPlayer(state: GameState, zombie: ZombieState, range: number): PlayerState | undefined {
  let nearest: PlayerState | undefined
  let best = range
  for (const player of Object.values(state.players)) {
    const distance = Math.hypot(player.position.x - zombie.position.x, player.position.z - zombie.position.z)
    if (player.health <= 0 || distance > best) continue
    nearest = player
    best = distance
  }
  return nearest
}

function groan(state: GameState, zombie: ZombieState): void {
  const everySeconds = zombie.mode === 'chase' || zombie.mode === 'bang' ? 4 : 13
  if (random(state) < TICK_SECONDS / everySeconds) emit(state, 'groan', zombie.position, 0, zombie.id)
}

/** Gira poco a poco y devuelve cuánto le falta. */
function turnTo(zombie: ZombieState, angle: number): number {
  const maxTurn = ZOMBIE.turnSpeed * TICK_SECONDS
  zombie.facing = angleDelta(0, zombie.facing + clamp(angleDelta(zombie.facing, angle), -maxTurn, maxTurn))
  return angleDelta(zombie.facing, angle)
}

function stand(zombie: ZombieState): void {
  zombie.velocity.x = 0
  zombie.velocity.z = 0
}

/** Retrocede por un empujón, frenando. */
function slide(state: GameState, zombie: ZombieState): void {
  move(state, zombie, zombie.velocity.x * 0.8, zombie.velocity.z * 0.8)
}

function move(state: GameState, zombie: ZombieState, vx: number, vz: number): void {
  const { position, velocity } = zombie
  const startX = position.x
  const startZ = position.z
  position.x += vx * TICK_SECONDS
  position.z += vz * TICK_SECONDS
  resolveCollisions(state, position, ZOMBIE.radius)
  velocity.x = (position.x - startX) / TICK_SECONDS
  velocity.z = (position.z - startZ) / TICK_SECONDS
}

/** Nadie ocupa el mismo sitio: los cuerpos se empujan entre sí. */
function separate(state: GameState, zombies: ZombieState[]): void {
  const standing = zombies.filter((zombie) => zombie.mode !== 'down')
  const push = (a: Vec2, b: Vec2, gap: number, shareA: number): boolean => {
    const dx = b.x - a.x
    const dz = b.z - a.z
    const distance = Math.hypot(dx, dz)
    if (distance >= gap || distance < 1e-6) return false
    const overlap = (gap - distance) / distance
    a.x -= dx * overlap * shareA
    a.z -= dz * overlap * shareA
    b.x += dx * overlap * (1 - shareA)
    b.z += dz * overlap * (1 - shareA)
    return true
  }
  for (let i = 0; i < standing.length; i++) {
    const zombie = standing[i]!
    let moved = false
    for (let j = i + 1; j < standing.length; j++) {
      if (push(zombie.position, standing[j]!.position, ZOMBIE.radius * 2, 0.5)) {
        resolveCollisions(state, standing[j]!.position, ZOMBIE.radius)
        moved = true
      }
    }
    for (const player of Object.values(state.players)) {
      if (player.health <= 0) continue
      if (push(zombie.position, player.position, ZOMBIE.radius + PLAYER.radius, 0.6)) {
        resolveCollisions(state, player.position, PLAYER.radius)
        moved = true
      }
    }
    if (moved) resolveCollisions(state, zombie.position, ZOMBIE.radius)
  }
}

/** Con el tiempo llegan más, siempre lejos y sin que se vea. */
function receiveArrivals(state: GameState, living: number): void {
  if (!state.hordeActive || state.tick % (HORDE.arrivalSeconds * TICKS_PER_SECOND) !== 0) return
  const minutes = state.tick / TICKS_PER_SECOND / 60
  const total = HORDE.start + HORDE.indoors.length + minutes * HORDE.growthPerMinute
  if (living >= Math.min(HORDE.max, total)) return
  const spot = findArrivalSpot(state, HORDE.arrivalDistance)
  if (spot) addZombie(state, spot)
}

/** Un lugar al aire libre, lejos de los jugadores y fuera de su vista. */
function findArrivalSpot(state: GameState, distance: number): Vec2 | undefined {
  const { minX, maxX, minZ, maxZ } = GAME_MAP.bounds
  const players = Object.values(state.players)
  for (let attempt = 0; attempt < 30; attempt++) {
    const spot = { x: randomBetween(state, minX + 1, maxX - 1), z: randomBetween(state, minZ + 1, maxZ - 1) }
    if (!isFreeSpot(spot)) continue
    const inside = GAME_MAP.buildings.some(
      ({ rect }) => spot.x > rect.minX && spot.x < rect.maxX && spot.z > rect.minZ && spot.z < rect.maxZ,
    )
    if (inside || !isReachable(state, spot, MAP.spawn)) continue
    const hidden = players.every(
      (player) =>
        Math.hypot(player.position.x - spot.x, player.position.z - spot.z) >= distance &&
        !playerSees(state, player, spot),
    )
    if (hidden) return spot
  }
  return undefined
}
