import { useState, type ReactNode } from 'react'
import { STARTING_PROFILES, type StartingProfile } from '../domain/data/startingProfiles'
import { DREAMS } from '../domain/data/fastTrack'
import { useGameStore } from '../store/gameStore'
import { computeSummary } from '../domain/services/financialCalc'
import { formatCurrency } from '../utils/currency'
import { PlayerAvatar } from '../components/players/PlayerAvatar'

const COLORS = ['#CED9FB', '#F5CA7B', '#F2B8A2', '#C9B8E8']

interface PlayerSetup {
  name: string
  color: string
  profile: StartingProfile
  dreamId: string
}

interface Props {
  onStart: () => void
  onBack: () => void
}

export function LobbyScreen({ onStart, onBack }: Props) {
  const initGame = useGameStore((s) => s.initGame)
  const [players, setPlayers] = useState<PlayerSetup[]>([
    { name: 'Player 1', color: COLORS[0], profile: STARTING_PROFILES[0], dreamId: DREAMS[0].id },
  ])

  const addPlayer = () => {
    if (players.length >= 4) return
    setPlayers((p) => [
      ...p,
      { name: `Player ${p.length + 1}`, color: COLORS.find((c) => !p.some((pl) => pl.color === c)) ?? COLORS[0], profile: STARTING_PROFILES[0], dreamId: DREAMS[p.length % DREAMS.length].id },
    ])
  }

  const removePlayer = (i: number) => setPlayers((p) => p.filter((_, j) => j !== i))

  const updatePlayer = (i: number, patch: Partial<PlayerSetup>) =>
    setPlayers((p) => p.map((pl, j) => (j === i ? { ...pl, ...patch } : pl)))

  const handleStart = () => {
    initGame(players)
    onStart()
  }

  return (
    <div className="min-h-dvh bg-ink">
      <div className="mx-auto max-w-[900px] px-4 py-8 lg:py-14">
        <button onClick={onBack} className="btn btn-outline btn-sm">Back to menu</button>
        <h1 className="display mt-6 text-[47px] lg:text-[69px]">Who’s playing?</h1>
        <p className="mt-1 text-[16px] text-fog">Up to four players share this screen. Pick a job and a Dream for each.</p>

        <ul className="mt-7 flex flex-col gap-3">
          {players.map((p, i) => {
            const start = computeSummary(p.profile.finances)
            return (
              <li key={i} className="panel p-4 lg:p-5">
                <div className="grid items-end gap-3 md:grid-cols-[auto_1.2fr_1fr_1.2fr_auto]">
                  <span className="hidden pb-1 md:block"><PlayerAvatar player={p} size={36} /></span>
                  <Field label="Name">
                    <input value={p.name} onChange={(e) => updatePlayer(i, { name: e.target.value })} className={FIELD} placeholder="Player name" />
                  </Field>
                  <Field label="Job">
                    <select
                      value={STARTING_PROFILES.indexOf(p.profile)}
                      onChange={(e) => updatePlayer(i, { profile: STARTING_PROFILES[+e.target.value] })}
                      className={FIELD}
                    >
                      {STARTING_PROFILES.map((pr, j) => <option key={j} value={j}>{pr.label}</option>)}
                    </select>
                  </Field>
                  <Field label="Dream on the Fast Track">
                    <select value={p.dreamId} onChange={(e) => updatePlayer(i, { dreamId: e.target.value })} className={FIELD}>
                      {DREAMS.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
                    </select>
                  </Field>
                  {players.length > 1 && (
                    <button onClick={() => removePlayer(i)} aria-label={`Remove ${p.name}`} className="btn btn-outline !px-3">Remove</button>
                  )}
                </div>
                <p className="mt-3 text-[14px] leading-relaxed text-fog">
                  {p.profile.description}{' '}
                  <span className="whitespace-nowrap text-snow">
                    Earns {formatCurrency(start.totalMonthlyIncome)}, spends {formatCurrency(start.totalMonthlyExpenses)} a month.
                  </span>
                </p>
              </li>
            )
          })}
        </ul>

        <div className="mt-5 flex flex-wrap gap-3">
          <button onClick={handleStart} className="btn btn-primary min-w-[200px]">Start game</button>
          {players.length < 4 && <button onClick={addPlayer} className="btn btn-outline">Add a player</button>}
        </div>
      </div>
    </div>
  )
}

const FIELD = 'field h-[44px] w-full px-3 text-[15px]'

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1 block text-[13px] text-fog">{label}</span>
      {children}
    </label>
  )
}
