import { useGameStore } from '../store/gameStore'
import { useRoomStore } from './roomStore'

/**
 * Who this screen belongs to. On a shared device it follows whoever's turn it is;
 * in an online room it stays with one player, who can only act on their own turn.
 */
export function useTurn(): { online: boolean; me: number; canAct: boolean } {
  const current = useGameStore((s) => s.game?.currentPlayerIndex ?? 0)
  const online = useRoomStore((s) => s.role !== null)
  const seat = useRoomStore((s) => s.seats.findIndex((p) => p.id === s.mySeatId))
  return online ? { online, me: Math.max(seat, 0), canAct: seat === current } : { online, me: current, canAct: true }
}
