import { useState } from 'react'
import { STARTING_PROFILES } from '../domain/data/startingProfiles'
import { DREAMS } from '../domain/data/fastTrack'
import { useGameStore } from '../store/gameStore'
import { randomSeed } from '../utils/randomSeed'
import { SEAT_COLORS } from '../online/host'
import { PlayerAvatar } from '../components/players/PlayerAvatar'
import { JobSummary, ProfileFields, type ProfileValue } from '../components/players/ProfileFields'

type PlayerSetup = ProfileValue & { color: string }

interface Props {
  onStart: () => void
  onBack: () => void
}

/** Setting up a game where everyone shares this device. */
export function LobbyScreen({ onStart, onBack }: Props) {
  const initGame = useGameStore((s) => s.initGame)
  const [players, setPlayers] = useState<PlayerSetup[]>([
    { name: 'Player 1', color: SEAT_COLORS[0], job: 0, dreamId: DREAMS[0].id },
  ])

  const addPlayer = () => {
    if (players.length >= 4) return
    setPlayers((p) => [
      ...p,
      { name: `Player ${p.length + 1}`, color: SEAT_COLORS.find((c) => !p.some((pl) => pl.color === c)) ?? SEAT_COLORS[0], job: 0, dreamId: DREAMS[p.length % DREAMS.length].id },
    ])
  }

  const removePlayer = (i: number) => setPlayers((p) => p.filter((_, j) => j !== i))

  const updatePlayer = (i: number, patch: ProfileValue) =>
    setPlayers((p) => p.map((pl, j) => (j === i ? { ...pl, ...patch } : pl)))

  const handleStart = () => {
    initGame(players.map((p) => ({ ...p, profile: STARTING_PROFILES[p.job] })), randomSeed())
    onStart()
  }

  return (
    <div className="min-h-dvh bg-ink">
      <div className="mx-auto max-w-[900px] px-4 py-8 lg:py-14">
        <button onClick={onBack} className="btn btn-outline btn-sm">Back to menu</button>
        <h1 className="display mt-6 text-[47px] lg:text-[69px]">Who’s playing?</h1>
        <p className="mt-1 text-[16px] text-fog">Up to four players share this screen. Pick a job and a Dream for each.</p>

        <ul className="mt-7 flex flex-col gap-3">
          {players.map((p, i) => (
            <li key={i} className="panel p-4 lg:p-5">
              <div className="grid items-end gap-3 md:grid-cols-[auto_1.2fr_1fr_1.2fr_auto]">
                <span className="hidden pb-1 md:block"><PlayerAvatar player={p} size={36} /></span>
                <ProfileFields value={p} onChange={(next) => updatePlayer(i, next)} />
                {players.length > 1 && (
                  <button onClick={() => removePlayer(i)} aria-label={`Remove ${p.name}`} className="btn btn-outline !px-3">Remove</button>
                )}
              </div>
              <JobSummary job={p.job} />
            </li>
          ))}
        </ul>

        <div className="mt-5 flex flex-wrap gap-3">
          <button onClick={handleStart} className="btn btn-primary min-w-[200px]">Start game</button>
          {players.length < 4 && <button onClick={addPlayer} className="btn btn-outline">Add a player</button>}
        </div>
      </div>
    </div>
  )
}
