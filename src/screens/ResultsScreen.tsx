import { useGameStore } from '../store/gameStore'
import { computeSummary } from '../domain/services/financialCalc'
import { PlayerAvatar } from '../components/players/PlayerAvatar'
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

  if (!game) return null

  const winner = game.winnerId ? game.players.find((p) => p.id === game.winnerId) : null
  const isWin = game.status === 'completed_win'

  const handlePlayAgain = () => {
    reset()
    onPlayAgain()
  }

  // Winner first.
  const ranked = [...game.players].sort((a, b) => Number(b.id === game.winnerId) - Number(a.id === game.winnerId))

  return (
    <div className="min-h-dvh bg-ink">
      <div className="mx-auto max-w-[900px] px-4 py-10 lg:py-16">
        <h1 className="display text-[52px] lg:text-[76px]">{isWin ? 'Financial freedom' : 'Game over'}</h1>
        <p className="mt-2 text-[17px] text-mist">
          {isWin ? `${winner?.name ?? 'A player'} won the game.` : game.failureReason}
        </p>

        <div className="mt-8 flex flex-col gap-5">
          {ranked.map((player) => {
            const summary = computeSummary(player.finances)
            const isWinner = player.id === game.winnerId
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
                <AnchorProgressBar player={player} />
                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <NetWorthTrend history={game.history[player.id] ?? []} />
                  <PassiveVsExpensesTrend history={game.history[player.id] ?? []} />
                </div>
              </section>
            )
          })}
        </div>

        <button onClick={handlePlayAgain} className="btn btn-primary mt-7 min-w-[200px]">Play again</button>
      </div>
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
