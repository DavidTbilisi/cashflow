import { useId, useState, type ReactNode } from 'react'
import type { Mark, Reading } from '../../domain/planner/engine'
import { Picture } from './Picture'

const SIGN: Record<Reading, { icon: string; say: string; color: string }> = {
  pass: { icon: '✓', say: 'Clear', color: 'text-seafoam' },
  warn: { icon: '?', say: 'Not sure', color: 'text-gold' },
  fail: { icon: '✕', say: 'Fails', color: 'text-flame' },
  unset: { icon: '·', say: 'Not answered', color: 'text-fog' },
  na: { icon: '–', say: 'Doesn’t apply', color: 'text-fog' },
  value: { icon: '=', say: 'Result', color: 'text-azure' },
}

export function Sign({ state }: { state: Reading }) {
  const s = SIGN[state]
  return <span className={`inline-block w-4 flex-shrink-0 text-center font-bold ${s.color}`}><span aria-hidden>{s.icon}</span><span className="sr-only">{s.say}</span></span>
}

/** One part of a stage, with the planner's reading of it under the title. */
export function Part({ title, art, intro, said, children }: { title: string; art: string; intro?: string; said?: { state: Reading; headline: string; detail?: string[] }; children: ReactNode }) {
  return (
    <section aria-label={title} className="panel p-5 lg:p-6">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h3 className="display text-[28px]">{title}</h3>
          {intro && <p className="mt-1.5 text-[15px] leading-relaxed text-mist">{intro}</p>}
        </div>
        <Picture art={art} className="h-[92px] w-[104px] sm:h-[150px] sm:w-[176px]" />
      </div>
      {said && (
        <div className="mt-3 rounded-[10px] bg-sage px-3 py-2.5 text-[14px] leading-snug">
          <p className="flex gap-2 font-medium"><Sign state={said.state} /><span>{said.headline}</span></p>
          {said.detail?.map((d) => <p key={d} className="mt-1 pl-6 text-mist">{d}</p>)}
        </div>
      )}
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  )
}

const ANSWERS: { state: Mark; label: string; on: string }[] = [
  { state: 'pass', label: 'Yes', on: 'bg-seafoam text-card' },
  { state: 'warn', label: 'Not sure', on: 'bg-gold text-card' },
  { state: 'fail', label: 'No', on: 'bg-flame text-card' },
]

/** Yes, not sure or no. Pressing the chosen answer again clears it. */
export function Answer({ label, value, onChange, words }: { label: string; value: Mark; onChange: (m: Mark) => void; words?: [string, string, string] }) {
  return (
    <div role="group" aria-label={label} className="inline-flex flex-shrink-0 overflow-hidden rounded-[8px] border border-wire">
      {ANSWERS.map((a, i) => (
        <button
          key={a.state} type="button" aria-pressed={value === a.state} onClick={() => onChange(value === a.state ? 'unset' : a.state)}
          className={`min-h-[38px] px-3 text-[13px] font-semibold ${i ? 'border-l border-wire' : ''} ${value === a.state ? a.on : 'bg-card text-mist hover:bg-hover'}`}
        >{words?.[i] ?? a.label}</button>
      ))}
    </div>
  )
}

const BOX = 'field w-full px-3 py-2 text-[15px]'

export function Words({ label, hint, value, onChange, rows = 1 }: { label: string; hint?: string; value: string; onChange: (v: string) => void; rows?: number }) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className="text-[14px] font-semibold">{label}</label>
      {hint && <p id={`${id}h`} className="text-[13px] leading-snug text-fog">{hint}</p>}
      {rows > 1
        ? <textarea id={id} rows={rows} aria-describedby={hint ? `${id}h` : undefined} value={value} onChange={(e) => onChange(e.target.value)} className={`${BOX} mt-1 resize-y leading-relaxed`} />
        : <input id={id} aria-describedby={hint ? `${id}h` : undefined} value={value} onChange={(e) => onChange(e.target.value)} className={`${BOX} mt-1 min-h-[42px]`} />}
    </div>
  )
}

/** Keeps what is being typed ("12.") until it is a number. Empty means null. */
export function Amount({ label, unit, value, onChange, percent, hint }: { label: string; unit?: string; value: number | null; onChange: (v: number | null) => void; percent?: boolean; hint?: string }) {
  const id = useId()
  const scale = percent ? 100 : 1
  const shown = value === null || (value === 0 && !percent) ? '' : String(Math.round(value * scale * 1e6) / 1e6)
  const [typing, setTyping] = useState<string | null>(null)
  const type = (text: string) => {
    const clean = text.replace(',', '.')
    if (!/^\d*\.?\d*$/.test(clean)) return
    setTyping(clean)
    onChange(clean === '' || clean === '.' ? null : Number(clean) / scale)
  }
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="block text-[13px] font-semibold leading-snug">{label}</label>
      <div className="relative mt-1">
        <input id={id} inputMode="decimal" autoComplete="off" value={typing ?? shown} placeholder="0" onChange={(e) => type(e.target.value)} onBlur={() => setTyping(null)}
          className={`${BOX} money min-h-[42px] ${unit || percent ? 'pr-14' : ''}`} />
        {(unit || percent) && <span aria-hidden className="absolute right-3 top-1/2 -translate-y-1/2 text-[12px] text-fog">{percent ? '%' : unit}</span>}
      </div>
      {hint && <p className="mt-1 text-[12px] leading-snug text-fog">{hint}</p>}
    </div>
  )
}

export function Choice({ label, value, onChange, children }: { label: string; value: string; onChange: (v: string) => void; children: ReactNode }) {
  const id = useId()
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="block text-[13px] font-semibold leading-snug">{label}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={`${BOX} mt-1 min-h-[42px]`}>{children}</select>
    </div>
  )
}

export function Tick({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex min-h-[36px] cursor-pointer items-start gap-3 py-1 text-[15px]">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-1 h-[18px] w-[18px] flex-shrink-0 accent-pine" />
      <span><span className="font-semibold">{label}</span>{hint && <span className="block text-[13px] text-fog">{hint}</span>}</span>
    </label>
  )
}

/** A question with its answer and the reason for it. */
export function Question({ name, hint, value, onChange, state, rows = 2, words }: {
  name: string; hint: string; value: { state: Mark; note: string }; onChange: (v: { state: Mark; note: string }) => void; state?: Mark; rows?: number; words?: [string, string, string]
}) {
  return (
    <div className="border-t border-rim pt-4 first:border-0 first:pt-0">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1 basis-[220px]">
          <p className="text-[15px] font-semibold">{name}</p>
          <p className="text-[14px] leading-snug text-fog">{hint}</p>
        </div>
        <Answer label={name} value={state ?? value.state} onChange={(s) => onChange({ ...value, state: s })} words={words} />
      </div>
      <textarea aria-label={`${name}: your answer`} rows={rows} value={value.note} placeholder="Your answer" onChange={(e) => onChange({ ...value, note: e.target.value })} className={`${BOX} mt-2 resize-y leading-relaxed`} />
    </div>
  )
}

export const Grid = ({ children }: { children: ReactNode }) => <div className="grid grid-cols-2 items-end gap-3 sm:grid-cols-3">{children}</div>
