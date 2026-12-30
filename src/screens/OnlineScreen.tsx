import { useEffect, useState } from 'react'
import { STARTING_PROFILES } from '../domain/data/startingProfiles'
import { DREAMS } from '../domain/data/fastTrack'
import { MAX_PLAYERS, inviteLink, readCode, type Profile } from '../online/protocol'
import { ERRORS, joinedCode, savedProfile, useRoomStore } from '../online/roomStore'
import { useGameStore } from '../store/gameStore'
import { PlayerAvatar } from '../components/players/PlayerAvatar'
import { FIELD, Field, JobSummary, ProfileFields } from '../components/players/ProfileFields'
import { InviteButton } from '../components/online/InviteButton'
import { ConnectionTips } from '../components/online/ConnectionTips'

interface Props {
  /** Room code from an invite link. */
  invited: string | null
  onBack: () => void
}

/** Everything before an online game starts: create or join a room, then wait for friends. */
export function OnlineScreen({ invited, onBack }: Props) {
  const role = useRoomStore((s) => s.role)
  const phase = useRoomStore((s) => s.phase)
  const seated = useRoomStore((s) => s.mySeatId !== null)

  return (
    <div className="min-h-dvh bg-ink">
      <div className="mx-auto max-w-[900px] px-4 py-8 lg:py-14">
        {role === null ? <Entrance invited={invited} onBack={onBack} />
          : phase === 'lobby' ? <WaitingRoom />
            : seated ? <p className="text-[16px] text-fog">Setting up the table…</p>
              : <EmptySeats />}
      </div>
    </div>
  )
}

function ErrorNote() {
  const error = useRoomStore((s) => s.error)
  if (!error) return null
  return (
    <div className="mt-5 rounded-[10px] border border-flame bg-card px-4 py-3 text-[15px]">
      <p role="alert" className="text-flame">{error}</p>
      {error === ERRORS.blocked && <ConnectionTips />}
    </div>
  )
}

// ── Create or join ───────────────────────────────────────────────────────────

function Entrance({ invited, onBack }: Props) {
  const { busy, createRoom, joinRoom } = useRoomStore()
  const [me, setMe] = useState<Profile>(savedProfile)
  const [typed, setTyped] = useState('')
  const code = invited ?? readCode(typed)
  const named = me.name.trim() !== ''

  // A reload in the middle of a game goes straight back to the table.
  useEffect(() => {
    if (invited && joinedCode() === invited) void joinRoom(invited, savedProfile())
  }, [invited, joinRoom])

  return (
    <>
      <button onClick={onBack} disabled={busy} className="btn btn-outline btn-sm">Back to menu</button>
      <h1 className="display mt-6 text-[47px] lg:text-[69px]">{invited ? 'You’re invited' : 'Play with friends'}</h1>
      <p className="mt-1 max-w-[560px] text-[16px] leading-relaxed text-fog">
        {invited
          ? `Choose your name, job and Dream, then join room ${invited}.`
          : 'Everyone plays on their own phone or computer. One person creates a room and sends the link.'}
      </p>
      <ErrorNote />

      <section className="panel mt-7 p-4 lg:p-5" aria-label="You">
        <div className="grid items-end gap-3 md:grid-cols-[1.2fr_1fr_1.2fr]">
          <ProfileFields value={me} onChange={setMe} />
        </div>
        <JobSummary job={me.job} />
      </section>

      {invited ? (
        <button onClick={() => joinRoom(invited, me)} disabled={busy || !named} className="btn btn-primary mt-5 min-w-[200px]">
          {busy ? 'Joining…' : named ? 'Join the game' : 'Enter your name to join'}
        </button>
      ) : (
        <div className="mt-5 grid gap-3 md:grid-cols-2">
          <section className="panel flex flex-col p-4 lg:p-5">
            <h2 className="text-[18px] font-semibold">Start a new room</h2>
            <p className="mb-4 mt-1 text-[14px] leading-relaxed text-fog">You host. Up to {MAX_PLAYERS - 1} friends can join. Keep the game open on this device while you play. If you drop out, another player takes over.</p>
            <button onClick={() => createRoom(me)} disabled={busy || !named} className="btn btn-primary mt-auto w-full">
              {busy ? 'Connecting…' : named ? 'Create a room' : 'Enter your name first'}
            </button>
          </section>
          <form
            className="panel flex flex-col p-4 lg:p-5"
            onSubmit={(e) => { e.preventDefault(); if (code && named) void joinRoom(code, me) }}
          >
            <h2 className="text-[18px] font-semibold">Join a friend’s room</h2>
            <div className="mb-4 mt-2">
              <Field label="Room code or invite link">
                <input value={typed} onChange={(e) => setTyped(e.target.value)} autoCapitalize="characters" autoComplete="off" spellCheck={false} className={FIELD} placeholder="ABC234" />
              </Field>
            </div>
            <button disabled={busy || !code || !named} className="btn btn-outline mt-auto w-full">Join</button>
          </form>
        </div>
      )}
    </>
  )
}

// ── Waiting room ─────────────────────────────────────────────────────────────

function WaitingRoom() {
  const { role, code, seats, mySeatId, reconnecting, setProfile, startGame, removeSeat, leave } = useRoomStore()
  const mine = seats.find((s) => s.id === mySeatId)
  // Typed here first, so the host's echo never fights with the keyboard.
  const [me, setMe] = useState<Profile>(() => (mine ? { name: mine.name, job: mine.job, dreamId: mine.dreamId } : savedProfile()))
  const isHost = role === 'host'

  return (
    <>
      <button onClick={leave} className="btn btn-outline btn-sm">{isHost ? 'Close the room' : 'Leave the room'}</button>
      <h1 className="display mt-6 text-[47px] lg:text-[69px]">Waiting room</h1>
      {!isHost && !reconnecting && (
        <p role="status" className="mt-1 text-[16px] text-fog">Waiting for {seats.find((s) => s.isHost)?.name} to start the game.</p>
      )}
      {reconnecting && <p role="status" className="mt-2 text-[15px] font-medium text-flame">Lost the host. If they don’t come back, another player takes over.</p>}

      <section className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-[10px] bg-forest px-5 py-4 text-on-forest" aria-label="Invite friends">
        <div>
          <p className="text-[13px] text-on-forest-dim">Room code</p>
          <p className="money text-[34px] leading-tight tracking-[.12em]">{code}</p>
        </div>
        <InviteButton link={inviteLink(code!)} />
      </section>

      {/* Only the friend sees the error, but the host's phone can be the one that blocks them. */}
      {isHost && (
        <details className="mt-3 text-[14px]">
          <summary className="w-fit cursor-pointer py-1.5 font-medium text-fog">Friends can’t join?</summary>
          <ConnectionTips />
        </details>
      )}

      <ul className="mt-4 grid gap-2 sm:grid-cols-2" aria-label="Players">
        {seats.map((s) => (
          <li key={s.id} className="panel flex items-center gap-3 p-3.5">
            <PlayerAvatar player={s} size={36} />
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block truncate text-[15px] font-semibold">
                {s.name}{s.id === mySeatId && <span className="font-normal text-fog"> (you)</span>}
              </span>
              <span className="block truncate text-[13px] text-fog">
                {s.isHost && 'Host · '}{STARTING_PROFILES[s.job].label} · {DREAMS.find((d) => d.id === s.dreamId)?.label}
              </span>
            </span>
            {isHost && !s.isHost && (
              <button onClick={() => removeSeat(s.id)} aria-label={`Remove ${s.name}`} className="btn btn-outline btn-sm">Remove</button>
            )}
          </li>
        ))}
        {seats.length < MAX_PLAYERS && (
          <li className="flex min-h-[66px] items-center rounded-[14px] border border-dashed border-wire px-4 text-[14px] text-fog">
            {MAX_PLAYERS - seats.length} {MAX_PLAYERS - seats.length === 1 ? 'seat' : 'seats'} free
          </li>
        )}
      </ul>

      <section className="panel mt-4 p-4 lg:p-5" aria-label="You">
        <div className="grid items-end gap-3 md:grid-cols-[1.2fr_1fr_1.2fr]">
          <ProfileFields value={me} onChange={(next) => { setMe(next); setProfile(next) }} />
        </div>
        <JobSummary job={me.job} />
      </section>

      {isHost && (
        <button onClick={startGame} disabled={seats.length < 2} className="btn btn-primary mt-5 min-w-[240px]">
          {seats.length < 2 ? 'Waiting for a friend to join' : `Start with ${seats.length} players`}
        </button>
      )}
    </>
  )
}

// ── Coming back to a game in progress ────────────────────────────────────────

function EmptySeats() {
  const { seats, claimSeat, leave } = useRoomStore()
  const empty = seats.filter((s) => !s.connected)
  const game = useGameStore((s) => s.game)
  if (game) return null
  return (
    <>
      <button onClick={leave} className="btn btn-outline btn-sm">Back to menu</button>
      <h1 className="display mt-6 text-[47px] lg:text-[69px]">The game has started</h1>
      <p className="mt-1 text-[16px] text-fog">
        {empty.length > 0 ? 'Were you playing? Choose your seat to carry on.' : 'Every seat is taken. Ask the host to start a new game with you.'}
      </p>
      <ul className="mt-6 grid gap-2 sm:grid-cols-2">
        {empty.map((s) => (
          <li key={s.id}>
            <button onClick={() => claimSeat(s.id)} className="flex w-full items-center gap-3 rounded-[10px] border border-wire bg-card p-4 text-left hover:border-pine hover:bg-sage">
              <PlayerAvatar player={s} size={36} />
              <span className="text-[16px] font-semibold">I’m {s.name}</span>
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}
