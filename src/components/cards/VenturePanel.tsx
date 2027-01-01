import { useState } from 'react'
import { useGameStore } from '../../store/gameStore'
import { useUIStore } from '../../store/uiStore'
import { useTutorialStore } from '../../store/tutorialStore'
import { useTurn } from '../../online/useTurn'
import { NECST_QUESTIONS, scoreNECST, ventureFacts } from '../../domain/rules/necstTest'
import { COVER_COST, IDEA_BAR, VENTURE_HOURS, stepCost, stepTaken, ventureCard, ventureIncome, ventureOpen, waitsFor } from '../../domain/rules/ownVenture'
import type { NECSTAnswers, Venture, VentureStep } from '../../domain/entities/types'
import { formatCurrency } from '../../utils/currency'
import { useShortcutBadge } from '../../hooks/useGameShortcuts'
import { KbdHint } from '../ui/KbdHint'
import { Actions, DecisionPanel, DecisionText, Terms } from './DecisionPanel'

/** Ventures are for games on one screen, and would lead the tutorial off its script. */
export function useVentureAllowed(): boolean {
  const { online } = useTurn()
  const tutorial = useTutorialStore((s) => s.active)
  return useGameStore((s) => !!s.game && ventureOpen(s.game)) && !online && !tutorial
}

/** Opens the venture page, and says what the venture is waiting for. */
export function VentureButton() {
  const open = useUIStore((s) => s.openModal)
  const venture = useGameStore((s) => s.game?.players[s.game.currentPlayerIndex].venture)
  if (!useVentureAllowed()) return null
  return (
    <div>
      <button onClick={() => open('venture')} className="btn btn-outline w-full">{venture ? venture.name : 'Start a venture of your own'}</button>
      {venture && <p className="mt-1.5 text-center text-[13px] text-fog">{waitsFor(venture)}</p>}
    </div>
  )
}

const STAGES: { stage: Venture['stage']; label: string }[] = [
  { stage: 'idea', label: 'Judge the idea' },
  { stage: 'customers', label: 'Find someone who pays' },
  { stage: 'launch', label: 'Open' },
  { stage: 'deliver', label: 'Write down the work' },
  { stage: 'handover', label: 'Let somebody else run it' },
]

const EVIDENCE: Record<Venture['evidence'], string> = {
  none: 'Nothing yet', praise: 'Praise', time: 'Their time', name: 'An introduction', cash: 'Cash',
}

function Progress({ venture }: { venture: Venture }) {
  const at = STAGES.findIndex((s) => s.stage === venture.stage)
  const now = at < 0 ? STAGES.length : at
  return (
    <ol className="mt-4 space-y-1.5" aria-label="Stages">
      {STAGES.map(({ stage, label }, i) => (
        <li key={stage} aria-current={i === now ? 'step' : undefined} className={`flex gap-2.5 text-[14px] ${i === now ? 'font-semibold text-snow' : 'text-fog'}`}>
          <span aria-hidden className="w-4 text-center text-seafoam">{i < now ? '✓' : i === now ? '→' : '·'}</span>
          {label}
          {i < now && <span className="sr-only">, done</span>}
        </li>
      ))}
    </ol>
  )
}

/** The idea and its facts. Ticks decide whether to go ahead, as with any venture. */
function JudgeIdea({ venture, onStep }: { venture: Venture; onStep: (step: VentureStep) => void }) {
  const [answers, setAnswers] = useState<NECSTAnswers>({ need: false, entry: false, control: false, scale: false, time: false })
  const card = ventureCard(venture)
  const facts = ventureFacts(card)!
  const { passed, score } = scoreNECST(answers, IDEA_BAR)
  return (
    <>
      <DecisionText>{card.description} Tick what the facts really support. Each weak spot will cost you later.</DecisionText>
      <div className="mt-4 divide-y divide-rim border-y border-rim">
        {NECST_QUESTIONS.map(({ key, question }) => (
          <label key={key} className="flex cursor-pointer items-start gap-3 py-2.5">
            <input
              type="checkbox" checked={answers[key]} onChange={(e) => setAnswers((a) => ({ ...a, [key]: e.target.checked }))}
              className="mt-0.5 h-[18px] w-[18px] flex-shrink-0 accent-pine"
            />
            <span className="text-[14px] leading-snug text-mist">
              <span className="font-semibold capitalize text-snow">{key}.</span> {facts[key]}
              <span className="mt-0.5 block text-[13px] text-fog">{question}</span>
            </span>
          </label>
        ))}
      </div>
      <Actions>
        <p className="text-[14px] text-fog">You ticked {score} of 5. Going ahead takes {IDEA_BAR}.</p>
        <button onClick={() => onStep({ do: 'judge', answers })} className="btn btn-primary w-full">{passed ? 'Go ahead' : 'Turn it down'}</button>
      </Actions>
    </>
  )
}

const NEXT: Partial<Record<Venture['stage'], { do: 'sell' | 'launch' | 'write' | 'test'; label: string; why: string }>> = {
  customers: { do: 'sell', label: 'Look for a customer', why: 'Ask people to pay before you build anything. Most will say something kind instead.' },
  launch: { do: 'launch', label: 'Open for business', why: '' },
  deliver: { do: 'write', label: 'Write down the work', why: 'For now it is a job: it earns only while you do the work.' },
  handover: { do: 'test', label: 'Let somebody else run it', why: 'If they have to call you, it still depends on you.' },
}

export function VenturePanel() {
  const game = useGameStore((s) => s.game)
  const ventureStep = useGameStore((s) => s.ventureStep)
  const close = useUIStore((s) => s.closeModal)
  const dismissBadge = useShortcutBadge('dismiss')
  const [dropping, setDropping] = useState(false)
  if (!game) return null
  const player = game.players[game.currentPlayerIndex]
  const { venture } = player
  const waiting = stepTaken(player, game.turn)
  const back = <button onClick={close} className="btn btn-outline w-full">Back{dismissBadge && <KbdHint k={dismissBadge} />}</button>

  if (!venture) {
    return (
      <DecisionPanel label="Your venture" title="Build your own">
        <DecisionText>
          Deals are businesses somebody else built. Here you build one, a step each turn: find someone who pays, do the
          work yourself, then teach somebody else to run it. Only then is the income passive.
        </DecisionText>
        <Actions>
          <button disabled={waiting} onClick={() => ventureStep({ do: 'idea' })} className="btn btn-primary w-full">Think of an idea</button>
          {waiting && <p className="text-center text-[13px] text-fog">You can look for another idea next turn.</p>}
          {back}
        </Actions>
      </DecisionPanel>
    )
  }

  if (venture.stage === 'idea') {
    return (
      <DecisionPanel label="Your venture" title={venture.name}>
        <JudgeIdea venture={venture} onStep={ventureStep} />
        <div className="mt-2">{back}</div>
      </DecisionPanel>
    )
  }

  const next = NEXT[venture.stage]
  const cost = next ? stepCost(player, next.do) : 0
  const short = player.finances.cashBalance < cost
  const missing = VENTURE_HOURS - Math.min(VENTURE_HOURS, Math.max(0, player.freeTimeUnits))
  const why = next?.do === 'launch'
    ? `It will tie up ${VENTURE_HOURS} of your free hours until it runs without you.${missing > 0 ? ` You have ${player.freeTimeUnits}, so the price includes ${formatCurrency(COVER_COST * missing)} for help.` : ''}`
    : next?.why

  return (
    <DecisionPanel label="Your venture" title={venture.name}>
      <Progress venture={venture} />
      {venture.news.length > 0 && (
        <div role="status" className="mt-4 space-y-1 rounded-[10px] bg-sage p-3 text-[14px] leading-snug">
          {venture.news.map((n) => <p key={n}>{n}</p>)}
        </div>
      )}
      <Terms rows={[
        ...(venture.stage === 'customers' ? [{ label: 'Best proof of a customer', value: EVIDENCE[venture.evidence] }] : []),
        ...(venture.stage !== 'customers' ? [{ label: venture.stage === 'running' ? 'Passive income / mo' : venture.stage === 'launch' ? 'Would earn / mo' : 'Income from your work / mo', value: formatCurrency(ventureIncome(venture.truth)) }] : []),
        ...(venture.hoursHeld > 0 ? [{ label: 'Hours tied up', value: `${venture.hoursHeld}h` }] : []),
        { label: 'Spent so far', value: formatCurrency(venture.spent) },
      ]} />
      {why && <DecisionText>{why}</DecisionText>}
      <Actions>
        {next && (
          <button disabled={waiting || short} onClick={() => ventureStep({ do: next.do })} className="btn btn-primary w-full">
            {next.label} · {formatCurrency(cost)}
          </button>
        )}
        {next && waiting && <p className="text-center text-[13px] text-fog">One step a turn. Carry on next turn.</p>}
        {next && !waiting && short && <p className="text-center text-[13px] font-medium text-flame">You have {formatCurrency(player.finances.cashBalance)} in cash.</p>}
        {back}
        {next && (dropping
          ? <button onClick={() => { ventureStep({ do: 'drop' }); setDropping(false) }} className="btn btn-outline w-full !text-flame">Drop it and lose the {formatCurrency(venture.spent)}</button>
          : <button onClick={() => setDropping(true)} className="btn btn-outline w-full">Drop this venture</button>)}
      </Actions>
    </DecisionPanel>
  )
}
