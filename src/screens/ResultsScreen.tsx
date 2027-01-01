import { useState } from 'react'
import { useRoomStore } from '../online/roomStore'
import { useGameStore } from '../store/gameStore'
import { computeSummary } from '../domain/services/financialCalc'
import { PlayerAvatar } from '../components/players/PlayerAvatar'
import { endingOf, storyOf, takeawayOf } from '../domain/rules/gameStory'
import { principleById } from '../domain/data/principles'
import { useDiscoveryStore } from '../store/discoveryStore'
import { principleArt } from '../utils/principleArt'
import { CodexScreen } from './CodexScreen'
import { formatCurrency } from '../utils/currency'
import { valueColor } from '../utils/colors'
import { AnchorProgressBar } from '../components/progress/AnchorProgressBar'
import { ESBIIndicator } from '../components/progress/ESBIIndicator'
import { NetWorthTrend } from '../components/charts/trend/NetWorthTrend'
import { PassiveVsExpensesTrend } from '../components/charts/trend/PassiveVsExpensesTrend'

interface Props { onPlayAgain: () => void }

export function ResultsScreen({ onPlayAgain }: Props) {
  const game = useGameStore((s) => s.game)
  const reset = useGameStore((s) => s.resetGame)

  const role = useRoomStore((s) => s.role)
  const hostName = useRoomStore((s) => s.seats.find((p) => p.isHost)?.name)
  const playAgain = useRoomStore((s) => s.playAgain)
  const leave = useRoomStore((s) => (s.role === 'host' ? s.handOver : s.leave)) // the others can still play again

  /** A takeaway's principle, open in the Codex. */
  const [reading, setReading] = useState<string | null>(null)

  if (!game) return null
  if (reading) return <CodexScreen onBack={() => setReading(null)} backLabel="Back to results" focusId={reading} />

  const ending = endingOf(game)
  const celebrate = game.players.some((p) => p.id === game.winnerId && p.isHuman)

  const handlePlayAgain = () => {
    reset()
    onPlayAgain()
  }

  // The game just showed this principle at work, so it counts as discovered.
  const read = (principleId: string) => {
    useDiscoveryStore.getState().discover([principleId], true)
    setReading(principleId)
  }

  // Winner first.
  const ranked = [...game.players].sort((a, b) => Number(b.id === game.winnerId) - Number(a.id === game.winnerId))

  return (
    <div className="min-h-dvh bg-ink">
      <div className="mx-auto max-w-[900px] px-4 py-10 lg:py-16">
        <section className="relative overflow-hidden rounded-[10px] bg-forest text-on-forest sm:flex" aria-label="How it ended">
          {celebrate && <FallingCoins />}
          <div className="flex h-[230px] items-center justify-center bg-plate p-5 sm:h-auto sm:w-[300px] sm:flex-shrink-0">
            <img src={principleArt(ending.principleId)} alt="" className="max-h-full max-w-full mix-blend-multiply sm:max-h-[240px]" />
          </div>
          <div className="flex flex-1 flex-col justify-center p-5 lg:p-8">
            <h1 className="display text-[46px] !text-on-forest lg:text-[64px]">{ending.title}</h1>
            <p className="mt-2 text-[17px] leading-relaxed text-on-forest-dim">{ending.detail}</p>
            <p className="label-mono mt-3 !text-on-forest-dim">{game.turn} {game.turn === 1 ? 'turn' : 'turns'} played</p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              {role === null && <button onClick={handlePlayAgain} className="btn btn-primary min-w-[200px]">Play again</button>}
              {role === 'host' && <button onClick={playAgain} className="btn btn-primary min-w-[200px]">Play again together</button>}
              {role === 'guest' && <p className="text-[15px] font-medium">{hostName} can start another game with everyone.</p>}
              {role !== null && <button onClick={leave} className="btn btn-outline">Leave the room</button>}
            </div>
          </div>
        </section>

        <div className="mt-8 flex flex-col gap-5">
          {ranked.map((player) => {
            const summary = computeSummary(player.finances)
            const isWinner = player.id === game.winnerId
            const takeaway = player.isHuman ? takeawayOf(game, player) : null
            return (
              <section key={player.id} className="panel p-5 lg:p-6" aria-label={player.name}>
                <div className="flex items-center gap-3">
                  <PlayerAvatar player={player} size={36} active={isWinner} />
                  <h2 className="text-[20px] font-semibold">{player.name}</h2>
                  <ESBIIndicator quadrant={player.quadrant} />
                  {isWinner && <span className="pill ml-auto">Winner</span>}
                </div>
                <dl className="my-5 grid gap-4 border-y border-rim py-4 sm:grid-cols-3">
                  <Stat label="Net worth" amount={summary.netWorth} />
                  <Stat label="Passive income / mo" amount={summary.totalPassiveIncome} />
                  <Stat label="Cash flow / mo" amount={summary.monthlyCashFlow} />
                </dl>
                <h3 className="label-mono mb-3">How it went</h3>
                <ol className="mb-5 border-l-2 border-rim">
                  {storyOf(game, player).map((m, i) => (
                    <li key={i} className="relative grid grid-cols-[64px_1fr] gap-2 py-1.5 pl-4 text-[15px] leading-snug before:absolute before:-left-[6px] before:top-[11px] before:h-[10px] before:w-[10px] before:rounded-full before:bg-seafoam">
                      <span className="font-data text-[12px] leading-[20px] text-fog">Turn {m.turn}</span>
                      <span>{m.text}</span>
                    </li>
                  ))}
                </ol>
                {takeaway && (
                  <div className="mb-5 flex flex-col gap-4 rounded-[8px] bg-sage p-4 sm:flex-row sm:items-center">
                    <span className="flex h-[92px] w-[112px] flex-shrink-0 items-center justify-center rounded-[6px] bg-plate p-1.5">
                      <img src={principleArt(takeaway.principleId)} alt="" className="max-h-full max-w-full mix-blend-multiply" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <h3 className="text-[17px] font-semibold">{principleById(takeaway.principleId)?.name}</h3>
                      <p className="mt-1 text-[15px] leading-snug">{takeaway.text}</p>
                    </div>
                    <button onClick={() => read(takeaway.principleId)} className="btn btn-outline btn-sm flex-shrink-0">Read about it</button>
                  </div>
                )}
                <AnchorProgressBar player={player} />
                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <NetWorthTrend history={game.history[player.id] ?? []} />
                  <PassiveVsExpensesTrend history={game.history[player.id] ?? []} />
                </div>
              </section>
            )
          })}
        </div>
      </div>
    </div>
  )
}

/** Coins falling once across the top of the page for a win. */
function FallingCoins() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 z-10">
      {Array.from({ length: 22 }, (_, i) => (
        <span key={i} className="coin" style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i * 7) % 20 / 10}s` }} />
      ))}
    </div>
  )
}

function Stat({ label, amount }: { label: string; amount: number }) {
  return (
    <div>
      <dt className="text-[13px] text-fog">{label}</dt>
      <dd className="money text-[24px]" style={{ color: valueColor(amount) }}>{formatCurrency(amount)}</dd>
    </div>
  )
}
