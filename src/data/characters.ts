/** Diferencias entre personajes. 1 es lo normal; night es cuánto le afecta la oscuridad. */
export const CHARACTERS = {
  rosa: { stepNoise: 0.7, strength: 0.9, shove: 1, carry: 0.8, appetite: 1, night: 0.7, weapon: 'crowbar' },
  /** Nubi es ágil como Rosa: elegirla no da ventaja. */
  nubi: { stepNoise: 0.7, strength: 0.9, shove: 1, carry: 0.8, appetite: 1, night: 0.7, weapon: 'crowbar' },
  bruno: { stepNoise: 1.15, strength: 1.1, shove: 1.3, carry: 1.2, appetite: 1.15, night: 1, weapon: 'wrench' },
} as const
