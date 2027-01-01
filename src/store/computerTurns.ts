import { computerMove } from '../domain/rules/computerPlayer'
import { whoActs } from '../domain/rules/trading'
import type { GameState } from '../domain/entities/types'
import { useGameStore } from './gameStore'

/** Is it a computer that has to move or answer now? */
export const computerIsUp = (game: GameState | null): game is GameState =>
  !!game && game.status === 'in_progress' && !whoActs(game).isHuman

/** Make one move for the computer whose turn it is. Returns false when a person is up. */
export function playComputerMove(rng?: () => number): boolean {
  const store = useGameStore.getState()
  if (!computerIsUp(store.game)) return false
  const { name, args } = computerMove(store.game, rng)
  ;(store[name] as (...a: unknown[]) => void)(...args)
  return true
}

/** Play on without pauses until a person is up or the game is over. */
export function finishComputerTurns(rng?: () => number) {
  // The limit only guards against a bug that would freeze the page.
  for (let moves = 0; moves < 5000 && playComputerMove(rng); moves++);
}
