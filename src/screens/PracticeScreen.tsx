import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { CATEGORY_LABELS, PRINCIPLES, PRINCIPLE_CATEGORIES, principleById } from '../domain/data/principles'
import { PRACTICE_CASES, practiceCaseFor } from '../domain/data/practiceCases'
import { useDiscoveryStore, discoveredCount } from '../store/discoveryStore'
import { CATEGORY_ACCENT } from '../utils/colors'

interface Props {
  /** Open straight on this principle's case; null starts on the list. */
  initialCaseId: string | null
  onBack: () => void
  onReadPrinciple: (principleId: string) => void
}

type Step =
  | { view: 'list' }
  | { view: 'case'; id: string }
  | { view: 'result'; id: string; choice: 0 | 1; justDiscovered: boolean }

const TOPICS = PRINCIPLE_CATEGORIES.map((category) => ({
  category,
  principles: PRINCIPLES.filter((p) => p.category === category && practiceCaseFor(p.id)),
})).filter((t) => t.principles.length > 0)

/** Practice decisions: pick a case, make a choice, see what it leads to. */
export function PracticeScreen({ initialCaseId, onBack, onReadPrinciple }: Props) {
  const [step, setStep] = useState<Step>(initialCaseId ? { view: 'case', id: initialCaseId } : { view: 'list' })
  /** A case opened from its principle goes back there, until the list has been visited. */
  const [fromList, setFromList] = useState(!initialCaseId)
  const discovered = useDiscoveryStore((s) => s.discovered)
  const discover = useDiscoveryStore((s) => s.discover)

  const scroller = useRef<HTMLDivElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const listScroll = useRef(0)

  // Each step is a new page: start at the top (the list where you left it), and
  // move focus along so keyboard and screen-reader users land on it.
  useLayoutEffect(() => {
    if (scroller.current) scroller.current.scrollTop = step.view === 'list' ? listScroll.current : 0
    heading.current?.focus({ preventScroll: true })
  }, [step])

  const openList = () => { setFromList(true); setStep({ view: 'list' }) }
  const openCase = (id: string) => {
    if (step.view === 'list') listScroll.current = scroller.current?.scrollTop ?? 0
    setStep({ view: 'case', id })
  }

  if (step.view === 'list') {
    return (
      <Page scroller={scroller} backLabel="Back to Codex" onBack={onBack}>
        <h1 ref={heading} tabIndex={-1} className="display mt-6 text-[48px] outline-none lg:text-[69px]">Practice decisions</h1>
        <p className="mt-2 text-[14px] leading-relaxed text-fog lg:text-[17px]">
          Make a financial choice and see what it costs, earns or puts at risk.
        </p>
        <p className="mt-5 rounded-[6px] bg-paper px-3.5 py-4 text-[13px] font-semibold leading-snug">
          Each case has its own starting numbers. Nothing here changes your game.
        </p>
        <div className="mt-6 flex items-baseline justify-between gap-3">
          <h2 className="display text-[27px] lg:text-[38px]">Cases by topic</h2>
          <span className="font-data text-[11px] font-medium text-seafoam">{PRACTICE_CASES.length} decisions</span>
        </div>
        <div className="mt-2 overflow-hidden rounded-[7px] border border-[#CCD6C3] bg-card">
          {TOPICS.map(({ category, principles }) => (
            <section key={category} aria-label={CATEGORY_LABELS[category]}>
              <h3 className="flex h-[38px] items-center gap-[7px] bg-paper px-3.5 font-data text-[11px] font-medium text-seafoam">
                <span aria-hidden className="h-1.5 w-1.5 rounded-[2px]" style={{ background: CATEGORY_ACCENT[category] }} />
                {CATEGORY_LABELS[category]}
              </h3>
              <ul className="divide-y divide-[#CCD6C3] px-4">
                {principles.map((p) => (
                  <li key={p.id}>
                    <button onClick={() => openCase(p.id)} className="group flex min-h-[50px] w-full items-center gap-3 py-2 text-left">
                      <span className="min-w-0 flex-1 text-[14px] font-semibold leading-snug group-hover:underline lg:text-[16px]">{p.name}</span>
                      {discovered[p.id] && <span className="text-[12px] font-semibold text-seafoam">Discovered</span>}
                      <span aria-hidden className="text-[17px] font-semibold text-seafoam">›</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </Page>
    )
  }

  const principle = principleById(step.id)
  const practiceCase = practiceCaseFor(step.id)
  if (!principle || !practiceCase) return null

  if (step.view === 'case') {
    const choose = (choice: 0 | 1) => {
      const justDiscovered = choice === practiceCase.lesson && !discovered[step.id]
      // Silent: the result page announces it, so no toast waits for the next game.
      if (justDiscovered) discover([step.id], true)
      setStep({ view: 'result', id: step.id, choice, justDiscovered })
    }
    return (
      <Page scroller={scroller} backLabel="Back" onBack={fromList ? openList : onBack}>
        <p className="mt-7 font-data text-[11px] font-medium text-seafoam">{CATEGORY_LABELS[principle.category]}</p>
        <h1 ref={heading} tabIndex={-1} className="display mt-2.5 text-[42px] outline-none lg:text-[66px]">{principle.name}</h1>
        <div className="mt-6 rounded-[8px] bg-[#E1EBD6] p-[17px] lg:pb-7">
          <h2 className="label-mono">Situation</h2>
          <p className="mt-2.5 text-[15px] leading-normal lg:text-[19px]">{practiceCase.situation}</p>
        </div>
        <h2 className="display mt-6 text-[31px] lg:text-[40px]">What do you do?</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-2 lg:gap-[22px]">
          {practiceCase.options.map((o, i) => (
            <section key={o.label} aria-label={o.label} className="flex flex-col rounded-[7px] border border-[#CCD6C3] bg-card p-4">
              <h3 className="display text-[24px] lg:text-[32px]">{o.label}</h3>
              <p className="mb-5 mt-3 flex-1 text-[14px] leading-normal text-fog lg:text-[16px]">{o.detail}</p>
              <button onClick={() => choose(i as 0 | 1)} aria-label={`Choose this option: ${o.label}`} className="btn btn-dark w-full rounded-[5px] text-[13px] md:w-[205px]">
                Choose this option
              </button>
            </section>
          ))}
        </div>
      </Page>
    )
  }

  const chosen = practiceCase.options[step.choice]
  return (
    <Page scroller={scroller} backLabel="Back to decisions" onBack={openList}>
      <p className="mt-7 font-data text-[11px] font-medium text-seafoam">
        {step.justDiscovered ? `Principle discovered: ${discoveredCount(discovered)} / ${PRINCIPLES.length}` : 'Decision result'}
      </p>
      <h1 ref={heading} tabIndex={-1} className="display mt-2.5 text-[42px] outline-none lg:text-[66px]">{principle.name}</h1>
      <div className="mt-6 rounded-[8px] bg-[#E1EBD6] p-[18px] lg:pb-8">
        <p className="label-mono">You chose</p>
        <h2 className="display mt-2.5 text-[24px] lg:text-[34px]">{chosen.label}</h2>
        <p className="mt-5 border-t border-[#B4C6AA] pt-5 text-[15px] leading-normal lg:text-[20px]">{chosen.outcome}</p>
      </div>
      <p className="mt-5 text-[15px] leading-relaxed text-mist lg:text-[17px]">
        {discovered[principle.id] ? principle.oneLiner : 'The other choice shows this principle at work.'}
      </p>
      <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
        <button onClick={() => openCase(step.id)} className="btn btn-outline rounded-[5px] text-[13px] sm:w-[196px]">Try another choice</button>
        {discovered[principle.id] && (
          <button onClick={() => onReadPrinciple(principle.id)} className="btn btn-dark rounded-[5px] text-[13px] sm:w-[196px]">Read principle</button>
        )}
      </div>
    </Page>
  )
}

function Page({ scroller, backLabel, onBack, children }: {
  scroller: React.RefObject<HTMLDivElement | null>
  backLabel: string
  onBack: () => void
  children: ReactNode
}) {
  return (
    <div ref={scroller} className="h-screen overflow-y-auto bg-[#F8F4E9]">
      <div className="mx-auto max-w-[1276px] px-4 pb-14 lg:px-6">
        <header className="flex h-[71px] items-center justify-between gap-2 border-b border-[#CCD6C3]">
          <span className="display text-[22px] min-[360px]:whitespace-nowrap min-[360px]:text-[26px] sm:text-[34px] lg:text-[39px]">Freedom Street</span>
          <button onClick={onBack} className="btn btn-outline btn-sm whitespace-nowrap">{backLabel}</button>
        </header>
        {children}
      </div>
    </div>
  )
}
