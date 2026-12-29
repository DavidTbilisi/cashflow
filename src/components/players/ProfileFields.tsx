import type { ReactNode } from 'react'
import { STARTING_PROFILES } from '../../domain/data/startingProfiles'
import { DREAMS } from '../../domain/data/fastTrack'
import { computeSummary } from '../../domain/services/financialCalc'
import { formatCurrency } from '../../utils/currency'

export interface ProfileValue { name: string; job: number; dreamId: string }

/** Name, job and Dream for one player. */
export function ProfileFields({ value, onChange }: { value: ProfileValue; onChange: (next: ProfileValue) => void }) {
  return (
    <>
      <Field label="Name">
        <input value={value.name} maxLength={20} onChange={(e) => onChange({ ...value, name: e.target.value })} className={FIELD} placeholder="Player name" />
      </Field>
      <Field label="Job">
        <select value={value.job} onChange={(e) => onChange({ ...value, job: +e.target.value })} className={FIELD}>
          {STARTING_PROFILES.map((p, j) => <option key={j} value={j}>{p.label}</option>)}
        </select>
      </Field>
      <Field label="Dream on the Fast Track">
        <select value={value.dreamId} onChange={(e) => onChange({ ...value, dreamId: e.target.value })} className={FIELD}>
          {DREAMS.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
        </select>
      </Field>
    </>
  )
}

/** What the chosen job means for the first months. */
export function JobSummary({ job }: { job: number }) {
  const profile = STARTING_PROFILES[job]
  const start = computeSummary(profile.finances)
  return (
    <p className="mt-3 text-[14px] leading-relaxed text-fog">
      {profile.description}{' '}
      <span className="whitespace-nowrap text-snow">
        Earns {formatCurrency(start.totalMonthlyIncome)}, spends {formatCurrency(start.totalMonthlyExpenses)} a month.
      </span>
    </p>
  )
}

export const FIELD = 'field h-[44px] w-full px-3 text-[15px]'

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1 block text-[13px] text-fog">{label}</span>
      {children}
    </label>
  )
}
