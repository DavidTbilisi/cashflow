import { computerMove } from '../domain/rules/computerPlayer'
import type { GameState } from '../domain/entities/types'
import { useGameStore } from './gameStore'

/** Is a computer up next in this game? */
export const computerIsUp = (game: GameState | null): game is GameState =>
  !!game && game.status === 'in_progress' && !game.players[game.currentPlayerIndex].isHuman

/** Make one move for the computer whose turn it is. Returns false when it isn't a computer's turn. */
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
