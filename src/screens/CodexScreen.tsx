import { useMemo, useRef, useState, type ReactNode } from 'react'
import {
  CATEGORY_LABELS,
  PRINCIPLES,
  PRINCIPLE_CATEGORIES,
  SURFACE_LABELS,
  type Principle,
  type PrincipleCategory,
  type PrincipleSurface,
} from '../domain/data/principles'
import { practiceCaseFor } from '../domain/data/practiceCases'
import { CATEGORY_ACCENT } from '../utils/colors'
import { principleArt } from '../utils/principleArt'
import { PracticeScreen } from './PracticeScreen'
import { useDiscoveryStore, discoveredCount } from '../store/discoveryStore'

interface Props {
  onBack: () => void
  /** Label/handler for the primary action — "Back to menu" or "Back to game". */
  backLabel?: string
  /** Principle to open on, when the Codex was reached from a specific one. */
  focusId?: string | null
}

const UNLOCK_HINT: Record<PrincipleSurface, string> = {
  mechanic: 'Play on until this rule affects your turn.',
  card: 'Draw a card that teaches it.',
  gauge: 'Reach the financial state this gauge measures.',
  win_lose: 'Get close enough to winning or losing to see it at work.',
  concept: 'Reach the situation it describes.',
}

export function CodexScreen({ onBack, backLabel = 'Back to menu', focusId = null }: Props) {
  const [query, setQuery] = useState('')
  const [activeCat, setActiveCat] = useState<PrincipleCategory | 'all'>('all')
  const [selectedId, setSelectedId] = useState<string | null>(focusId)
  const [studyMode, setStudyMode] = useState(false)
  const [discoveredOnly, setDiscoveredOnly] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)
  /** Practice decisions replace the Codex while open: the list, or one principle's case. */
  const [practice, setPractice] = useState<{ caseId: string | null } | null>(null)
  const scroller = useRef<HTMLDivElement>(null)

  const discovered = useDiscoveryStore((s) => s.discovered)
  const resetProgress = useDiscoveryStore((s) => s.reset)
  const found = discoveredCount(discovered)
  const total = PRINCIPLES.length
  const pct = Math.round((found / total) * 100)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return PRINCIPLES.filter((p) => {
      if (activeCat !== 'all' && p.category !== activeCat) return false
      if (discoveredOnly && !discovered[p.id]) return false
      if (!q) return true
      // Search matches names always; deep fields only on revealed cards.
      const revealed = studyMode || discovered[p.id]
      return (
        p.name.toLowerCase().includes(q) ||
        (revealed &&
          (p.oneLiner.toLowerCase().includes(q) ||
            p.detail.toLowerCase().includes(q) ||
            p.inGame.toLowerCase().includes(q) ||
            p.sources.some((s) => s.toLowerCase().includes(q))))
      )
    })
  }, [query, activeCat, discoveredOnly, studyMode, discovered])

  // Wide screens always show a principle; phones show the list until one is picked.
  const reading = PRINCIPLES.find((p) => p.id === selectedId) ?? filtered[0] ?? null
  const isRevealed = (p: Principle) => studyMode || !!discovered[p.id]

  const open = (id: string | null) => {
    setSelectedId(id)
    if (window.innerWidth < 1024) scroller.current?.scrollTo?.({ top: 0 })
  }

  const topics = [
    { id: 'all' as const, label: 'All topics', color: 'var(--color-pine)', count: total },
    ...PRINCIPLE_CATEGORIES.map((c) => ({
      id: c,
      label: CATEGORY_LABELS[c],
      color: CATEGORY_ACCENT[c],
      count: PRINCIPLES.filter((p) => p.category === c).length,
    })),
  ]

  if (practice) {
    return (
      <PracticeScreen
        initialCaseId={practice.caseId}
        onBack={() => setPractice(null)}
        onReadPrinciple={(id) => { setSelectedId(id); setPractice(null) }}
      />
    )
  }

  return (
    <div ref={scroller} className="h-screen overflow-y-auto bg-page">
      <div className="mx-auto max-w-[1276px] px-4 pb-14 lg:px-6">
        <header className="flex h-[71px] items-center justify-between gap-2 border-b border-line">
          <span className="display text-[22px] min-[360px]:whitespace-nowrap min-[360px]:text-[26px] sm:text-[34px] lg:text-[39px]">Freedom Street</span>
          <div className="flex gap-2">
            <button onClick={() => setPractice({ caseId: null })} className="btn btn-dark btn-sm">Practice</button>
            <button onClick={onBack} className="btn btn-outline btn-sm whitespace-nowrap">{backLabel}</button>
          </div>
        </header>

        <div className={`${selectedId ? 'hidden lg:flex' : 'flex'} mt-7 flex-wrap items-start justify-between gap-6`}>
          <div>
            <h1 className="display text-[52px] lg:text-[76px]">Wealth Codex</h1>
            <p className="mt-1 max-w-[560px] text-[16px] leading-relaxed text-fog">
              The money principles behind the game. Unlock each one by meeting it in play or in a practice decision.
            </p>
          </div>

          <div className="w-full rounded-[8px] bg-forest p-4 text-on-forest sm:w-[310px]">
            <p className="label-mono !text-on-forest-dim">Discovered</p>
            <div className="flex min-h-[52px] items-center justify-between gap-3">
              <span className="display text-[44px] !text-on-forest">{found} / {total}</span>
              {found > 0 && !confirmReset && (
                <button onClick={() => setConfirmReset(true)} className="btn btn-outline btn-sm" title="Clear your lifetime discovery progress">
                  Reset progress
                </button>
              )}
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-grass">
              <div className="track-fill bg-lime" style={{ width: `${pct}%` }} />
            </div>
            {confirmReset && (
              <div className="mt-3.5">
                <p className="text-[13px] leading-snug">This locks all {found} principles you’ve discovered. You can’t undo it.</p>
                <div className="mt-2.5 flex gap-2">
                  <button onClick={() => setConfirmReset(false)} className="btn btn-outline btn-sm flex-1">Cancel</button>
                  <button
                    onClick={() => { resetProgress(); setConfirmReset(false) }}
                    className="btn btn-sm flex-1 bg-flame text-card"
                  >
                    Yes, reset
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className={`${selectedId ? 'hidden lg:flex' : 'flex'} mt-6 flex-wrap gap-2.5`}>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search principles, books, ideas…"
            aria-label="Search principles"
            className="field h-[46px] min-w-0 flex-[1_1_300px] px-3.5 text-[15px]"
          />
          <Toggle active={studyMode} onClick={() => setStudyMode((v) => !v)} title="Read every principle, including locked ones">Study mode</Toggle>
          <Toggle active={discoveredOnly} onClick={() => setDiscoveredOnly((v) => !v)}>Discovered only</Toggle>
        </div>

        <div className="mt-5 grid items-start gap-4 lg:grid-cols-[222px_minmax(0,374px)_minmax(0,1fr)]">
          <nav
            aria-label="Topics"
            className={`${selectedId ? 'hidden lg:block' : ''} rounded-[8px] border border-line bg-paper p-2 lg:sticky lg:top-4`}
          >
            <p className="label-mono px-2 pb-2 pt-1.5">Topics</p>
            <ul className="grid grid-cols-2 gap-x-1 lg:grid-cols-1">
              {topics.map((t) => {
                const active = activeCat === t.id
                return (
                  <li key={t.id}>
                    <button
                      onClick={() => setActiveCat(t.id)}
                      aria-pressed={active}
                      className={`flex min-h-[44px] w-full items-center gap-2 rounded-[5px] px-2 text-left text-[13px] font-semibold leading-tight ${active ? 'bg-mint' : 'hover:bg-hover'}`}
                    >
                      <span aria-hidden className="h-[7px] w-[7px] flex-shrink-0 rounded-full" style={{ background: t.color }} />
                      <span className="min-w-0 flex-1">{t.label}</span>
                      <span className="font-data text-[12px] font-medium text-seafoam">{t.count}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </nav>

          <section aria-label="Principles" className={selectedId ? 'hidden lg:block' : ''}>
            <div className="mb-2 flex items-baseline justify-between">
              <h2 className="display text-[34px]">Principles</h2>
              <span className="font-data text-[12px] font-medium text-seafoam">
                {filtered.length} {filtered.length === 1 ? 'principle' : 'principles'}
              </span>
            </div>
            {filtered.length === 0 ? (
              <p className="rounded-[8px] border border-line bg-card p-5 text-[14px] leading-relaxed text-fog">
                {query.trim()
                  ? `No principles match “${query.trim()}”.`
                  : 'Nothing discovered here yet. Play a few turns, or turn off “Discovered only”.'}
              </p>
            ) : (
              <ul className="divide-y divide-line rounded-[8px] border border-line bg-card px-2.5">
                {filtered.map((p) => {
                  const active = reading?.id === p.id
                  return (
                    <li key={p.id}>
                      <button
                        onClick={() => open(p.id)}
                        aria-current={active ? 'true' : undefined}
                        className="group flex min-h-[67px] w-full items-center gap-2.5 py-2 text-left"
                      >
                        <span aria-hidden className="h-[35px] w-[5px] flex-shrink-0 rounded-[1px]" style={{ background: CATEGORY_ACCENT[p.category] }} />
                        <Picture principleId={p.id} revealed={isRevealed(p)} className="h-[52px] w-[60px] flex-shrink-0 rounded-[5px] p-0.5" />
                        <span className="min-w-0 flex-1">
                          <span className={`block text-[15px] font-semibold leading-snug group-hover:underline ${active ? 'text-seafoam' : ''}`}>{p.name}</span>
                          <span className="font-data text-[11px] font-medium uppercase text-fog">{SURFACE_LABELS[p.surface]}</span>
                        </span>
                        <span className={`text-[12px] ${discovered[p.id] ? 'font-semibold text-seafoam' : 'text-fog'}`}>
                          {discovered[p.id] ? 'Discovered' : 'Locked'}
                        </span>
                        <span aria-hidden className="text-[18px] text-seafoam">›</span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>

          <article
            aria-label="Principle"
            className={`${selectedId ? '' : 'hidden lg:block'} rounded-[8px] border border-line bg-card p-5 lg:sticky lg:top-4 lg:min-h-[480px] lg:p-6`}
          >
            <button onClick={() => open(null)} className="btn btn-outline btn-sm mb-5 lg:hidden">Back to all principles</button>
            {reading && (
              <Reader
                principle={reading}
                discovered={!!discovered[reading.id]}
                revealed={isRevealed(reading)}
                onStudy={() => setStudyMode(true)}
                onPractice={practiceCaseFor(reading.id) ? () => setPractice({ caseId: reading.id }) : undefined}
                onBack={onBack}
                backLabel={backLabel}
              />
            )}
          </article>
        </div>
      </div>
    </div>
  )
}

function Toggle({ active, onClick, title, children }: { active: boolean; onClick: () => void; title?: string; children: ReactNode }) {
  return (
    <button onClick={onClick} aria-pressed={active} title={title} className={`btn btn-sm h-[46px] flex-1 sm:flex-none sm:px-6 ${active ? 'btn-dark' : 'btn-outline'}`}>
      {active && <span aria-hidden>✓ </span>}{children}
    </button>
  )
}

/** A principle's picture: faded and gray until the principle is revealed. */
function Picture({ principleId, revealed, className }: { principleId: string; revealed: boolean; className: string }) {
  return (
    <span className={`flex items-center justify-center bg-plate ${className}`}>
      <img
        src={principleArt(principleId)}
        alt=""
        loading="lazy"
        className={`max-h-full max-w-full mix-blend-multiply ${revealed ? '' : 'opacity-40 grayscale'}`}
      />
    </span>
  )
}

function Reader({ principle: p, discovered, revealed, onStudy, onPractice, onBack, backLabel }: {
  principle: Principle
  discovered: boolean
  revealed: boolean
  onStudy: () => void
  /** Opens this principle's practice decision; absent when it has none. */
  onPractice?: () => void
  onBack: () => void
  backLabel: string
}) {
  return (
    <>
      <div className="flex justify-between font-data text-[12px] font-medium text-seafoam">
        <span>{CATEGORY_LABELS[p.category]}</span>
        <span>{discovered ? 'Discovered' : 'Locked'}</span>
      </div>
      <Picture principleId={p.id} revealed={revealed} className="mt-3 h-[210px] rounded-[7px] border border-line p-3 lg:h-[250px]" />
      <h2 className="display mt-4 text-[42px] lg:text-[50px]">{p.name}</h2>

      {revealed ? (
        <>
          <p className="mt-5 text-[19px] font-semibold leading-snug">{p.oneLiner}</p>
          <p className="mt-3 text-[16px] leading-relaxed text-mist">{p.detail}</p>
          <div className="mt-6 rounded-[7px] border border-line bg-page p-4">
            <div className="flex justify-between gap-3">
              <span className="label-mono">In the game</span>
              <span className="label-mono">{SURFACE_LABELS[p.surface]}</span>
            </div>
            <p className="mt-2 text-[15px] leading-relaxed">{p.inGame}</p>
          </div>
          <p className="label-mono mt-6">Sources</p>
          <p className="mt-1.5 text-[15px] leading-relaxed">{p.sources.join(', ')}</p>
          {onPractice && <button onClick={onPractice} className="btn btn-dark btn-sm mt-6">Practice this decision</button>}
        </>
      ) : (
        <div className="mt-6 rounded-[7px] bg-paper p-4 lg:p-5">
          <h3 className="display text-[34px]">Still to discover</h3>
          <p className="label-mono mt-4">How to unlock it</p>
          <p className="mt-1.5 text-[15px] leading-relaxed">{UNLOCK_HINT[p.surface]}{onPractice && ' Or try its practice decision.'}</p>
          <div className="mt-6 flex flex-wrap gap-2.5">
            {onPractice && <button onClick={onPractice} className="btn btn-dark btn-sm">Practice this decision</button>}
            <button onClick={onStudy} className={`btn btn-sm ${onPractice ? 'btn-outline' : 'btn-dark'}`}>Turn on study mode</button>
            <button onClick={onBack} className="btn btn-outline btn-sm">{backLabel}</button>
          </div>
        </div>
      )}
    </>
  )
}
