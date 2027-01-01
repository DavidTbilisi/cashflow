import { useGameStore } from '../store/gameStore'
import { useRoomStore } from './roomStore'
import type { GameState } from '../domain/entities/types'

/** The person this screen shows: whoever is up, or while a computer plays, the last person before it still in the game. */
function personAt(game: GameState | null): number {
  if (!game) return 0
  const { players, currentPlayerIndex: current } = game
  for (let back = 0; back < players.length; back++) {
    const i = (current - back + players.length) % players.length
    if (players[i].isHuman && !players[i].out) return i
  }
  return Math.max(players.findIndex((p) => p.isHuman), 0)
}

/**
 * Who this screen belongs to. On a shared device it follows whoever's turn it is;
 * in an online room it stays with one player, who can only act on their own turn.
 */
export function useTurn(): { online: boolean; me: number; canAct: boolean } {
  const current = useGameStore((s) => s.game?.currentPlayerIndex ?? 0)
  const person = useGameStore((s) => personAt(s.game))
  const online = useRoomStore((s) => s.role !== null)
  const seat = useRoomStore((s) => s.seats.findIndex((p) => p.id === s.mySeatId))
  return online ? { online, me: Math.max(seat, 0), canAct: seat === current } : { online, me: person, canAct: person === current }
}
