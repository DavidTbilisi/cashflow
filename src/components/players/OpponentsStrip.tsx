import { useGameStore } from '../../store/gameStore'
import { computeSummary } from '../../domain/services/financialCalc'
import { formatShort } from '../../utils/currency'
import { useTurn } from '../../online/useTurn'
import { PlayerAvatar } from './PlayerAvatar'

/** How close a player is to escaping the Rat Race — passive income ÷ expenses, capped at 100%. */
function freedomPct(passive: number, expenses: number): number {
  if (expenses <= 0) return 0
  return Math.min(Math.round((passive / expenses) * 100), 100)
}

/** "At the table": everyone in the game and how much of their expenses is covered. */
export function OpponentsStrip() {
  const game = useGameStore((s) => s.game)
  const { online, me } = useTurn()
  if (!game || game.players.length <= 1) return null

  const rows = game.players.map((p) => {
    const s = computeSummary(p.finances)
    return {
      p,
      covered: freedomPct(s.totalPassiveIncome, s.totalMonthlyExpenses),
      netWorth: s.netWorth,
      cashFlow: s.monthlyCashFlow,
      anchors: p.anchors.filter((a) => a.unlocked).length,
    }
  })
  // Leader = highest coverage, net worth as tie-break. Nobody leads a dead heat.
  const [first, second] = rows.filter((r) => !r.p.out).sort((a, b) => b.covered - a.covered || b.netWorth - a.netWorth)
  const leaderId = !second || (first.covered === second.covered && first.netWorth === second.netWorth) ? null : first.p.id
  const currentId = game.players[game.currentPlayerIndex].id

  return (
    <section className="panel p-5" aria-label="At the table">
      <p className="label-mono mb-3">At the table</p>
      <ul className="grid grid-cols-2 gap-2">
        {rows.map(({ p, covered, netWorth, cashFlow, anchors }) => {
          const current = p.id === currentId
          return (
            <li
              key={p.id}
              title={`Net worth ${formatShort(netWorth)}, cash flow ${formatShort(cashFlow)} a month, ${anchors} of 6 anchors, quadrant ${p.quadrant}`}
              className="flex min-w-0 items-center gap-2.5 rounded-[10px] p-2.5"
              style={{ background: current ? 'var(--color-sage)' : 'var(--color-ink)', opacity: p.out ? 0.55 : 1 }}
            >
              <PlayerAvatar player={p} size={26} active={current} />
              <span className="min-w-0 leading-tight">
                <span className="block truncate text-[13px] font-semibold">{p.name}{online && p.id === game.players[me].id && <span className="font-normal text-fog"> (you)</span>}</span>
                <span className="block text-[12px] text-fog">
                  {!p.isHuman && 'Computer · '}
                  {p.out ? 'Out of the game' : p.boardTrack === 'fast_track' ? 'Fast Track' : `${covered}% covered`}
                  {p.id === leaderId && <span className="font-semibold text-seafoam"> · leads</span>}
                </span>
              </span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
