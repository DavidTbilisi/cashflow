import { useEffect } from 'react'
import { useGameStore } from '../store/gameStore'
import { computerIsUp, playComputerMove } from '../store/computerTurns'
import type { GameState } from '../domain/entities/types'

/** Long enough to follow the move; longer when there is a card to read. */
function pause(game: GameState): number {
  if (game.activeCard || game.pendingPurchase || game.trade) return 2200
  return game.currentTurnPhase === 'end_check' ? 1300 : 800
}

/** Plays the computers' turns, one visible move at a time. */
export function useComputerTurns() {
  const game = useGameStore((s) => s.game)
  useEffect(() => {
    if (!computerIsUp(game)) return
    const timer = setTimeout(() => playComputerMove(), pause(game))
    return () => clearTimeout(timer)
  }, [game])
}
