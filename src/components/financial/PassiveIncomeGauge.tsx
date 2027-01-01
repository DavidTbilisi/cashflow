import type { PlayerState } from '../../domain/entities/types'
import { computeSummary } from '../../domain/services/financialCalc'
import { canEnterFastTrack } from '../../domain/rules/winRules'
import { formatCurrency } from '../../utils/currency'
import { InfoLabel, TERM_INFO } from '../ui/conceptInfo'

interface Props { player: PlayerState }

/** Path to the Fast Track: how much of the monthly expenses passive income covers. */
export function PassiveIncomeGauge({ player }: Props) {
  const { totalPassiveIncome: passive, totalMonthlyExpenses: expenses } = computeSummary(player.finances)
  const pct = expenses > 0 ? Math.round(Math.min(passive / expenses, 1) * 100) : 0
  const free = canEnterFastTrack(player)

  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between">
        <InfoLabel info={TERM_INFO.freedomGauge} className="text-[14px] font-semibold">Path to the Fast Track</InfoLabel>
        <span className="money text-[14px]">{pct}%</span>
      </div>
      <div
        className="track h-2.5"
        role="progressbar"
        aria-label="Expenses covered by passive income"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div className="track-fill bg-pine" style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-2 text-[13px] leading-snug text-fog">
        {formatCurrency(passive)} of {formatCurrency(expenses)} monthly expenses covered.{' '}
        <span className="font-medium text-snow">
          {free ? 'You can leave the Rat Race.' : passive >= expenses ? 'Earn a little more to leave.' : `${formatCurrency(expenses - passive)} to go.`}
        </span>
      </p>
    </div>
  )
}
