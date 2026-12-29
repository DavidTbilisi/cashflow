import { useState } from 'react'
import { useGameStore } from '../../store/gameStore'
import { useUIStore } from '../../store/uiStore'
import type { TurnLogEntry } from '../../domain/entities/types'
import { formatCurrency } from '../../utils/currency'
import { spaceNumber } from '../../utils/boardRing'

const MONEY_RE = /(\+\$[\d,]+(?:\.\d+)?|-\$[\d,]+(?:\.\d+)?)/g

function LogText({ text }: { text: string }) {
  return text.split(MONEY_RE).map((part, i) =>
    /^[+-]\$/.test(part)
      ? <span key={i} className={`font-semibold ${part.startsWith('+') ? 'text-seafoam' : 'text-flame'}`}>{part}</span>
      : part,
  )
}

/**
 * Log lines carry a "T12 " prefix and a zero-based "(pos 3)". Both have their own
 * column here, and the board counts from 01, so drop them from the sentence.
 */
const readable = (text: string) =>
  text.replace(/^T\d+\s+/, '').replace(/\s*\(pos \d+\)/, '').replace(' → ', ' and landed on ').replace('PAYDAY', 'Paycheck')

/** The latest event under the board, with the full history one click away. */
export function TurnLog() {
  const log = useGameStore((s) => s.game?.turnLog)
  const turn = useGameStore((s) => s.game?.turn)
  const toggleHelp = useUIStore((s) => s.toggleHelp)
  const [open, setOpen] = useState(false)
  if (!log) return null
  const latest = log.at(-1)

  return (
    <section className="panel overflow-hidden !rounded-[12px]" aria-label="Turn history">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2.5">
        <span className="label-mono">{latest && latest.turn !== turn ? 'Last turn' : 'This turn'}</span>
        <p className="min-w-0 flex-[1_1_220px] text-[14px]" aria-live="polite">
          {latest ? <LogText text={readable(latest.text)} /> : 'No moves yet.'}
        </p>
        <div className="flex gap-1">
          {log.length > 0 && (
            <button onClick={() => setOpen((v) => !v)} aria-expanded={open} className="min-h-[34px] rounded-md px-2 text-[13px] font-semibold text-seafoam hover:bg-sage">
              {open ? 'Hide history' : 'History'}
            </button>
          )}
          <button onClick={toggleHelp} title="Keyboard shortcuts (?)" className="hidden min-h-[34px] rounded-md px-2 text-[13px] font-semibold text-seafoam hover:bg-sage md:block">
            ? Shortcuts
          </button>
        </div>
      </div>
      {open && (
        <ol className="max-h-[300px] divide-y divide-rim overflow-y-auto border-t border-rim">
          {[...log].reverse().map((entry, i) => <EntryRow key={`${entry.id}_${i}`} entry={entry} />)}
        </ol>
      )}
    </section>
  )
}

function EntryRow({ entry }: { entry: TurnLogEntry }) {
  return (
    <li className="flex items-baseline gap-4 px-4 py-2 text-[13px]">
      <span className="w-14 flex-shrink-0 font-data text-[12px] font-medium text-fog">Turn {entry.turn}</span>
      <span className="min-w-0 flex-1 leading-snug"><LogText text={readable(entry.text)} /></span>
      {entry.fromPos != null && entry.toPos != null && (
        <span className="flex-shrink-0 font-data text-[12px] font-medium text-fog">{spaceNumber(entry.fromPos)} → {spaceNumber(entry.toPos)}</span>
      )}
      {entry.cashDelta != null && entry.cashDelta !== 0 && (
        <span className={`money flex-shrink-0 ${entry.cashDelta > 0 ? 'text-seafoam' : 'text-flame'}`}>
          {entry.cashDelta > 0 ? '+' : ''}{formatCurrency(entry.cashDelta)}
        </span>
      )}
    </li>
  )
}
