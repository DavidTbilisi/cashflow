import type { ReactNode } from 'react'
import type { PlayerState } from '../../domain/entities/types'
import { computeSummary, maxBankLoan } from '../../domain/services/financialCalc'
import { formatCurrency } from '../../utils/currency'
import { valueColor } from '../../utils/colors'
import { useGameStore } from '../../store/gameStore'
import { useTurn } from '../../online/useTurn'
import { useUIStore } from '../../store/uiStore'
import { AnchorProgressBar } from '../progress/AnchorProgressBar'
import { ChartsDashboard } from '../charts/ChartsDashboard'
import { InfoLabel, TERM_INFO, type ConceptInfo } from '../ui/conceptInfo'
import { TimeGauge } from './TimeGauge'
import { SocialGauge } from './SocialGauge'

/** The Financial sheet page: balances, monthly cash flow, assets, debts and progress. */
export function FinancialSheet() {
  const game = useGameStore((s) => s.game)
  const setGameView = useUIStore((s) => s.setGameView)
  const { me } = useTurn()
  if (!game) return null

  const player = game.players[me]
  const s = computeSummary(player.finances)
  const signed = (n: number) => `${n > 0 ? '+' : ''}${formatCurrency(n)}`

  return (
    <div className="mx-auto w-full max-w-[1228px] px-4 pb-14 pt-5 lg:px-6 lg:pt-8">
      <button onClick={() => setGameView('table')} className="btn btn-outline btn-sm">Back to the table</button>
      <h1 className="display mt-5 text-[47px] lg:text-[69px]">Financial sheet</h1>
      <p className="mt-1 text-[16px] text-fog">
        {player.name}{player.profession && ` · ${player.profession}`}
      </p>

      <dl className="mt-6 grid grid-cols-1 gap-x-8 gap-y-4 rounded-[8px] bg-forest px-6 py-5 text-on-forest sm:grid-cols-3">
        <Balance label="Cash on hand" value={formatCurrency(player.finances.cashBalance)} />
        <Balance label="Net cash flow / mo" value={signed(s.monthlyCashFlow)} />
        <Balance label="Passive income / mo" value={formatCurrency(s.totalPassiveIncome)} />
      </dl>

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-5">
          <MonthlyCashFlow player={player} />
          <Assets player={player} />
          <NetWorth player={player} />
        </div>
        <div className="flex min-w-0 flex-col gap-5">
          <FastTrackCoverage player={player} />
          <Debts player={player} />
          <SheetCard title="Progress">
            <div className="space-y-5">
              <AnchorProgressBar player={player} />
              <TimeGauge player={player} />
              <SocialGauge player={player} />
            </div>
          </SheetCard>
        </div>
      </div>

      <h2 className="display mb-4 mt-10 text-[34px]">Over time</h2>
      <ChartsDashboard player={player} history={game.history[player.id] ?? []} />
    </div>
  )
}

function Balance({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[13px] text-on-forest-dim">{label}</dt>
      <dd className="money mt-0.5 text-[28px] leading-tight">{value}</dd>
    </div>
  )
}

function SheetCard({ title, info, children }: { title: string; info?: ConceptInfo; children: ReactNode }) {
  return (
    <section className="rounded-[8px] border border-line bg-card p-5 lg:p-6">
      <h2 className="mb-4 text-[18px] font-semibold">
        {info ? <InfoLabel info={info}>{title}</InfoLabel> : title}
      </h2>
      {children}
    </section>
  )
}

function Row({ label, value, strong, color, tag }: { label: ReactNode; value: string; strong?: boolean; color?: string; tag?: string }) {
  return (
    <div className={`flex items-baseline justify-between gap-4 py-2 text-[14px] ${strong ? 'border-t border-wire font-semibold' : 'border-t border-rim first:border-t-0'}`}>
      <span className={`min-w-0 ${strong ? '' : 'text-mist'}`}>
        {label}
        {tag && <span className="ml-2 rounded bg-sage px-1.5 py-0.5 text-[11px] font-medium text-seafoam">{tag}</span>}
      </span>
      <span className="money whitespace-nowrap" style={{ color }}>{value}</span>
    </div>
  )
}

function FlowBar({ label, value, max, color }: { label: ReactNode; value: number; max: number; color: string }) {
  return (
    <div>
      <div className="mb-1.5 flex justify-between text-[14px]">
        <span className="font-medium">{label}</span>
        <span className="money">{formatCurrency(value)}</span>
      </div>
      <div className="track h-3"><div className="track-fill" style={{ width: `${max > 0 ? (value / max) * 100 : 0}%`, background: color }} /></div>
    </div>
  )
}

function MonthlyCashFlow({ player }: { player: PlayerState }) {
  const { incomeSources, expenseLines, numberOfChildren } = player.finances
  const s = computeSummary(player.finances)
  const max = Math.max(s.totalMonthlyIncome, s.totalMonthlyExpenses, 1)
  return (
    <SheetCard title="Monthly cash flow" info={TERM_INFO.cashFlow}>
      <div className="space-y-3.5">
        <FlowBar label={<InfoLabel info={TERM_INFO.income}>Incoming</InfoLabel>} value={s.totalMonthlyIncome} max={max} color="var(--color-seafoam)" />
        <FlowBar label={<InfoLabel info={TERM_INFO.expenses}>Expenses</InfoLabel>} value={s.totalMonthlyExpenses} max={max} color="var(--color-clay)" />
      </div>

      <div className="mt-5 grid gap-x-8 gap-y-5 md:grid-cols-2">
        <div>
          <p className="label-mono mb-1">Income</p>
          {incomeSources.map((src) => (
            <Row key={src.id} label={src.label} tag={src.isPassive ? 'Passive' : undefined} value={formatCurrency(src.monthlyAmount)} />
          ))}
          <Row strong label="Total income" value={formatCurrency(s.totalMonthlyIncome)} />
        </div>
        <div>
          <p className="label-mono mb-1">Expenses</p>
          {expenseLines.map((e) => <Row key={e.id} label={e.label} value={formatCurrency(e.monthlyAmount)} />)}
          {s.childExpense > 0 && (
            <Row label={`Children (${numberOfChildren})`} value={formatCurrency(s.childExpense)} />
          )}
          <Row strong label="Total expenses" value={formatCurrency(s.totalMonthlyExpenses)} />
        </div>
      </div>

      <div className="mt-5 flex items-baseline justify-between rounded-[6px] bg-sage px-4 py-3">
        <span className="text-[15px] font-semibold">Net monthly cash flow</span>
        <span className="money text-[20px]" style={{ color: valueColor(s.monthlyCashFlow) }}>
          {s.monthlyCashFlow > 0 ? '+' : ''}{formatCurrency(s.monthlyCashFlow)}
        </span>
      </div>
    </SheetCard>
  )
}

function FastTrackCoverage({ player }: { player: PlayerState }) {
  const s = computeSummary(player.finances)
  const pct = s.totalMonthlyExpenses > 0 ? Math.round(Math.min(s.totalPassiveIncome / s.totalMonthlyExpenses, 1) * 100) : 0
  const toCover = Math.max(s.totalMonthlyExpenses - s.totalPassiveIncome, 0)
  return (
    <SheetCard title={player.boardTrack === 'fast_track' ? 'On the Fast Track' : 'Path to the Fast Track'} info={TERM_INFO.freedomGauge}>
      <p className="display text-[52px]">{pct}%</p>
      <p className="mb-3 text-[14px] text-fog">of monthly expenses covered by passive income</p>
      <div className="track h-3"><div className="track-fill bg-pine" style={{ width: `${pct}%` }} /></div>
      <div className="mt-3">
        <Row label="Passive income" value={formatCurrency(s.totalPassiveIncome)} />
        <Row label="Monthly expenses" value={formatCurrency(s.totalMonthlyExpenses)} />
        <Row strong label="Still to cover" value={formatCurrency(toCover)} />
      </div>
    </SheetCard>
  )
}

function Assets({ player }: { player: PlayerState }) {
  const { assets, liabilities } = player.finances
  return (
    <SheetCard title="Assets" info={TERM_INFO.assets}>
      {assets.length === 0 ? (
        <p className="text-[14px] leading-relaxed text-fog">You don’t own any assets yet. Land on an Opportunity to find a deal.</p>
      ) : (
        <ul className="divide-y divide-line">
          {assets.map((a) => {
            const owed = liabilities.find((l) => l.assetId === a.id)?.totalOwed ?? 0
            const net = a.monthlyPassiveIncome - a.monthlyExpense
            return (
              <li key={a.id} className="py-4 first:pt-0 last:pb-0">
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="text-[16px] font-semibold">{a.name}</h3>
                  <span className="text-[13px] capitalize text-fog">{a.assetClass.replace(/_/g, ' ')}</span>
                </div>
                <dl className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-2.5 sm:grid-cols-4">
                  <Fact label="Value" value={formatCurrency(a.currentValue)} />
                  <Fact label="Owed" value={formatCurrency(owed)} />
                  <Fact label="Equity" value={formatCurrency(a.currentValue - owed)} />
                  <Fact label="Net income / mo" value={formatCurrency(net)} color={valueColor(net)} />
                </dl>
              </li>
            )
          })}
        </ul>
      )}
    </SheetCard>
  )
}

function Fact({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div>
      <dt className="text-[12px] text-fog">{label}</dt>
      <dd className="money text-[15px]" style={{ color }}>{value}</dd>
    </div>
  )
}

function Debts({ player }: { player: PlayerState }) {
  const payOffDebt = useGameStore((st) => st.payOffDebt)
  const takeLoan = useGameStore((st) => st.takeLoan)
  const { canAct } = useTurn()
  const { liabilities, cashBalance } = player.finances
  const canBorrow = maxBankLoan(player) >= 1000
  return (
    <SheetCard title="Debts" info={TERM_INFO.liabilities}>
      {liabilities.length === 0 && <p className="text-[14px] text-fog">You don’t owe anything.</p>}
      <ul className="divide-y divide-rim">
        {liabilities.map((l) => {
          const isBankLoan = l.id === 'bank_loan'
          const canPay = cashBalance >= (isBankLoan ? 1000 : l.totalOwed)
          return (
            <li key={l.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0">
              <div className="min-w-0">
                <p className="text-[14px] font-medium">{l.label}</p>
                <p className="text-[13px] text-fog">
                  <span className="money text-snow">{formatCurrency(l.totalOwed)}</span> owed
                  {l.monthlyPayment > 0 && `, ${formatCurrency(l.monthlyPayment)}/mo`}
                </p>
              </div>
              {canPay && canAct && (
                <button onClick={() => payOffDebt(l.id, 1)} className="btn btn-outline btn-sm flex-shrink-0">
                  {isBankLoan ? 'Repay $1,000' : 'Pay off'}
                </button>
              )}
            </li>
          )
        })}
      </ul>
      {player.boardTrack !== 'fast_track' && (
        <div className="mt-3 flex items-center justify-between gap-3 border-t border-rim pt-4">
          <p className="text-[13px] leading-snug text-fog">
            {canBorrow
              ? 'A bank loan costs $100 a month for every $1,000.'
              : 'The bank won’t lend more: the payments would use up your cash flow.'}
          </p>
          {canAct && canBorrow && <button onClick={() => takeLoan(1000)} className="btn btn-dark btn-sm flex-shrink-0">Borrow $1,000</button>}
        </div>
      )}
      {!canAct && <p className="mt-3 text-[13px] font-medium text-fog">You can borrow and repay on your turn.</p>}
    </SheetCard>
  )
}

function NetWorth({ player }: { player: PlayerState }) {
  const s = computeSummary(player.finances)
  const { profitAccount = 0, taxAccount = 0 } = player.finances
  return (
    <SheetCard title="Net worth" info={TERM_INFO.netWorth}>
      <Row label="Total assets" value={formatCurrency(s.totalAssetValue)} />
      <Row label="Total debts" value={formatCurrency(-s.totalLiabilities)} color={valueColor(-s.totalLiabilities)} />
      {profitAccount > 0 && <Row label="Profit account" tag="Sealed" value={formatCurrency(profitAccount)} />}
      {taxAccount > 0 && <Row label="Tax account" tag="Sealed" value={formatCurrency(taxAccount)} />}
      <Row strong label="Net worth" value={formatCurrency(s.netWorth)} color={valueColor(s.netWorth)} />
    </SheetCard>
  )
}
