import { useEffect, useState } from 'react'
import { useGameStore } from '../../store/gameStore'
import { useRoomStore } from '../../online/roomStore'
import { useTurn } from '../../online/useTurn'
import { inviteLink } from '../../online/protocol'
import { InviteButton } from './InviteButton'

/** Across the top of an online game: the room, who has dropped out, and the way out. */
export function RoomBar() {
  const { role, code, seats, reconnecting, removeSeat, leave } = useRoomStore()
  const game = useGameStore((s) => s.game)
  const skipTurn = useGameStore((s) => s.skipTurn)
  const { canAct } = useTurn()
  const [leaving, setLeaving] = useState(false)
  useTurnNotice()
  useScreenAwake(role !== null)
  if (!role || !game) return null

  const isHost = role === 'host'
  const away = seats.filter((s, i) => !s.connected && !game.players[i].out)

  return (
    <div className="flex flex-shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-b border-rim bg-sage px-4 py-1.5 text-[13px] lg:px-[22px]">
      {leaving ? (
        <>
          <p className="flex-1 font-medium">
            {isHost ? 'Close the room? The game ends for everyone.' : 'Leave the game? You can’t rejoin this one.'}
          </p>
          <button onClick={leave} className="btn btn-dark btn-sm">{isHost ? 'Close the room' : 'Leave'}</button>
          <button onClick={() => setLeaving(false)} className="btn btn-outline btn-sm">Stay</button>
        </>
      ) : (
        <>
          <p className="flex-1" role="status">
            {reconnecting
              ? <span className="font-semibold text-flame">Lost the host. Reconnecting…</span>
              : (
                <>
                  <span className="font-semibold">{canAct ? 'Your turn' : `${game.players[game.currentPlayerIndex].name}’s turn`}</span>
                  <span className="text-fog"> · Room <span className="money tracking-[.08em]">{code}</span></span>
                </>
              )}
          </p>
          {away.length > 0 && <InviteButton link={inviteLink(code!)} className="btn btn-outline btn-sm" />}
          <button onClick={() => setLeaving(true)} className="btn btn-outline btn-sm">{isHost ? 'Close room' : 'Leave'}</button>
        </>
      )}
      {away.map((s) => {
        const theirTurn = seats[game.currentPlayerIndex].id === s.id
        return (
          <div key={s.id} className="flex w-full flex-wrap items-center gap-2" role="status">
            <p className="flex-1">
              <span className="font-semibold">{s.name}</span> lost connection.{' '}
              {isHost ? 'They can come back with the invite link.' : 'Waiting for them to come back.'}
            </p>
            {isHost && theirTurn && <button onClick={skipTurn} className="btn btn-dark btn-sm">Skip their turn</button>}
            {isHost && <button onClick={() => removeSeat(s.id)} className="btn btn-outline btn-sm">Play on without them</button>}
          </div>
        )
      })}
    </div>
  )
}

/** Says "Your turn" in the browser tab, and buzzes a phone, when play comes round to you. */
function useTurnNotice() {
  const { online, canAct } = useTurn()
  const playing = useGameStore((s) => s.game?.status === 'in_progress')
  const mine = online && canAct && playing
  useEffect(() => {
    if (!mine) return
    const title = document.title
    document.title = 'Your turn · Freedom Street'
    if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(120)
    return () => { document.title = title }
  }, [mine])
}

/** A phone that goes to sleep drops its connection, so keep the screen on during a game. */
function useScreenAwake(on: boolean) {
  useEffect(() => {
    if (!on || !navigator.wakeLock) return
    let lock: WakeLockSentinel | null = null
    let stopped = false
    const hold = () => {
      if (document.visibilityState !== 'visible') return
      navigator.wakeLock.request('screen').then((l) => { if (stopped) void l.release(); else lock = l }, () => { /* not allowed right now */ })
    }
    hold()
    document.addEventListener('visibilitychange', hold)
    return () => {
      stopped = true
      document.removeEventListener('visibilitychange', hold)
      void lock?.release()
    }
  }, [on])
}
