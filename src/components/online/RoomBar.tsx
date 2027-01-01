import { useEffect, useState } from 'react'
import { useGameStore } from '../../store/gameStore'
import { useRoomStore } from '../../online/roomStore'
import { useTurn } from '../../online/useTurn'
import { inviteLink, nextHosts } from '../../online/protocol'
import { InviteButton } from './InviteButton'

/** Across the top of an online game: the room, who has dropped out, and the way out. */
export function RoomBar() {
  const { role, code, seats, mySeatId, reconnecting, tookOver, removeSeat, handOver, dismissTookOver, leave } = useRoomStore()
  const game = useGameStore((s) => s.game)
  const skipTurn = useGameStore((s) => s.skipTurn)
  const { canAct } = useTurn()
  const [leaving, setLeaving] = useState(false)
  useTurnNotice()
  useScreenAwake(role !== null)
  if (!role || !game) return null

  const isHost = role === 'host'
  const heir = isHost ? nextHosts(seats, game)[0] : undefined
  const othersLeft = game.players.filter((p, i) => !p.out && seats[i]?.id !== mySeatId).length
  const away = seats.filter((s, i) => !s.connected && !game.players[i].out)

  return (
    <div className="flex flex-shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-b border-rim bg-sage px-4 py-1.5 text-[13px] lg:px-[22px]">
      {leaving ? (
        <>
          <p className="min-w-[220px] flex-1 font-medium">
            {heir
              ? othersLeft > 1 ? `Leave the game? The others play on, and ${heir.name} hosts.` : `Leave the game? ${heir.name} wins as the last one left.`
              : isHost ? 'Close the room? The game ends for everyone.' : 'Leave the game? You can’t rejoin this one.'}
          </p>
          {heir && <button onClick={handOver} className="btn btn-dark btn-sm">Leave</button>}
          <button onClick={leave} className={`btn btn-sm ${heir ? 'btn-outline' : 'btn-dark'}`}>{heir ? 'End it for everyone' : isHost ? 'Close the room' : 'Leave'}</button>
          <button onClick={() => setLeaving(false)} className="btn btn-outline btn-sm">Stay</button>
        </>
      ) : (
        <>
          <p className="flex-1" role="status">
            {reconnecting
              ? <span className="font-semibold text-flame">Lost the host. If they don’t come back, another player takes over.</span>
              : (
                <>
                  <span className="font-semibold">{canAct ? 'Your turn' : `${game.players[game.currentPlayerIndex].name}’s turn`}</span>
                  <span className="text-fog"> · Room <span className="money tracking-[.08em]">{code}</span></span>
                </>
              )}
          </p>
          {away.length > 0 && <InviteButton link={inviteLink(code!)} className="btn btn-outline btn-sm" />}
          <button onClick={() => setLeaving(true)} className="btn btn-outline btn-sm">{isHost && !heir ? 'Close room' : 'Leave'}</button>
        </>
      )}
      {tookOver && (
        <div className="flex w-full flex-wrap items-center gap-2" role="status">
          <p className="flex-1"><span className="font-semibold">You’re the host now.</span> Keep the game open on this device so the others can play.</p>
          <button onClick={dismissTookOver} className="btn btn-outline btn-sm">OK</button>
        </div>
      )}
      {away.map((s) => {
        const theirTurn = seats[game.currentPlayerIndex].id === s.id
        return (
          <div key={s.id} className="flex w-full flex-wrap items-center gap-2" role="status">
            <p className="min-w-[220px] flex-1">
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

/** Says so in the browser tab, and buzzes a phone, when it's your turn or someone offers you a trade. */
function useTurnNotice() {
  const { online, canAct, me } = useTurn()
  const playing = useGameStore((s) => s.game?.status === 'in_progress')
  const offered = useGameStore((s) => !!s.game?.trade && s.game.players[me]?.id === s.game.trade.to)
  const waiting = useGameStore((s) => !!s.game?.trade) && !offered
  const notice = !online || !playing ? null : offered ? 'Trade offer' : canAct && !waiting ? 'Your turn' : null
  useEffect(() => {
    if (!notice) return
    const title = document.title
    document.title = `${notice} · Freedom Street`
    if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(120)
    return () => { document.title = title }
  }, [notice])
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
