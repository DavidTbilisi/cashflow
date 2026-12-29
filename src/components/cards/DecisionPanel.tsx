import { useEffect, useRef, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import type { PlayerState } from '../../domain/entities/types'
import { computeSummary } from '../../domain/services/financialCalc'
import { formatCurrency } from '../../utils/currency'

interface Props {
  /** Short category shown in the pill, e.g. "Small deal". */
  label: string
  title: string
  children: ReactNode
}

/**
 * A decision the current player has to make. It takes the place of the turn card
 * beside the board, so the board and the choice stay visible together.
 */
export function DecisionPanel({ label, title, children }: Props) {
  const ref = useRef<HTMLElement>(null)
  // On a phone the panel sits below the board: bring it into view when it appears.
  useEffect(() => {
    ref.current?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' })
  }, [])

  return (
    <motion.section
      ref={ref}
      aria-label={`${label}: ${title}`}
      className="panel scroll-mb-4 p-5 lg:p-6"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
    >
      <span className="pill">{label}</span>
      <h2 className={`display mt-3 ${title.length > 24 ? 'text-[32px]' : 'text-[38px] lg:text-[45px]'}`}>{title}</h2>
      {children}
    </motion.section>
  )
}

export function DecisionText({ children }: { children: ReactNode }) {
  return <p className="mt-2.5 text-[15px] leading-relaxed text-mist">{children}</p>
}

/** Label/value rows for the terms of an offer. */
export function Terms({ rows }: { rows: { label: string; value: string; tone?: string }[] }) {
  return (
    <dl className="mt-4 divide-y divide-rim border-y border-rim">
      {rows.map((r) => (
        <div key={r.label} className="flex justify-between gap-4 py-2 text-[14px]">
          <dt className="text-fog">{r.label}</dt>
          <dd className="money" style={{ color: r.tone }}>{r.value}</dd>
        </div>
      ))}
    </dl>
  )
}

/** What a purchase does to the player's numbers, before → after. */
export function Impact({ before, after, heading }: { before: PlayerState; after: PlayerState; heading: string }) {
  const a = computeSummary(before.finances)
  const b = computeSummary(after.finances)
  const toCover = (s: typeof a) => Math.max(s.totalMonthlyExpenses - s.totalPassiveIncome, 0)
  const rows = [
    { label: 'Cash', from: before.finances.cashBalance, to: after.finances.cashBalance, worse: after.finances.cashBalance < 0 },
    { label: 'Passive income / mo', from: a.totalPassiveIncome, to: b.totalPassiveIncome, worse: b.totalPassiveIncome < a.totalPassiveIncome },
    { label: 'Cash flow / mo', from: a.monthlyCashFlow, to: b.monthlyCashFlow, worse: b.monthlyCashFlow < a.monthlyCashFlow },
    { label: 'Expenses still to cover', from: toCover(a), to: toCover(b), worse: toCover(b) > toCover(a) },
  ]
  return (
    <div className="mt-4 rounded-[10px] bg-sage p-4">
      <p className="label-mono mb-2">{heading}</p>
      <dl className="space-y-1.5">
        {rows.map((r) => (
          <div key={r.label} className="flex items-baseline justify-between gap-3 text-[14px]">
            <dt className="text-mist">{r.label}</dt>
            <dd className="money whitespace-nowrap">
              <span className="font-normal text-fog">{formatCurrency(r.from)} → </span>
              <span style={{ color: r.worse ? 'var(--color-flame)' : 'var(--color-snow)' }}>{formatCurrency(r.to)}</span>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

/** A side option inside a decision: negotiate, call in a favour, undo an inflated price. */
export function Offer({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mt-4 flex items-center justify-between gap-4 rounded-[10px] border border-rim bg-ink p-3.5">
      <div className="text-[13px] leading-snug text-mist">{children}</div>
      {action}
    </div>
  )
}

export function Actions({ children }: { children: ReactNode }) {
  return <div className="mt-5 flex flex-col gap-2">{children}</div>
}
