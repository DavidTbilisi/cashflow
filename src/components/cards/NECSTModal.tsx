import { useState } from 'react'
import { NECST_QUESTIONS, ventureFacts, ventureLoss } from '../../domain/rules/necstTest'
import { CENTS_ORDER, CENTS_LABELS, isProductocracy } from '../../domain/rules/productocracy'
import { NECST_DISCOUNT_COST } from '../../domain/services/socialService'
import { dealFinancing } from '../../domain/services/financialCalc'
import { formatCurrency } from '../../utils/currency'
import { useGameStore } from '../../store/gameStore'
import { useUIStore } from '../../store/uiStore'
import { Actions, DecisionPanel, DecisionText, Offer } from './DecisionPanel'
import type { NECSTAnswers } from '../../domain/entities/types'

export function NECSTModal() {
  const [answers, setAnswers] = useState<NECSTAnswers>({
    need: false, entry: false, control: false, scale: false, time: false,
  })
  const [useDiscount, setUseDiscount] = useState(false)
  const resolveNECST = useGameStore((s) => s.resolveNECST)
  const closeModal = useUIStore((s) => s.closeModal)
  const card = useGameStore((s) => s.game?.activeCard)
  const player = useGameStore((s) => s.game ? s.game.players[s.game.currentPlayerIndex] : null)

  // Productocracy cards run the SAME five commandments under the CENTS framing,
  // ordered Control·Entry·Need·Time·Scale, and reward clearing all five.
  const isProducto = card?.productocracy === true
  const questions = isProducto
    ? CENTS_ORDER.map((key) => ({ key, question: NECST_QUESTIONS.find((q) => q.key === key)!.question }))
    : NECST_QUESTIONS
  const perfect = isProductocracy(answers)

  const score = Object.values(answers).filter(Boolean).length
  const baseThreshold = card?.necstPassThreshold ?? 3
  // SC sink: an advisor's vouch lowers the bar by 1 (only meaningful above 1).
  const canDiscount = baseThreshold > 1 && (player?.socialCapital ?? 0) >= NECST_DISCOUNT_COST
  const discountActive = useDiscount && canDiscount
  const threshold = discountActive ? baseThreshold - 1 : baseThreshold
  const passes = score >= threshold
  const facts = card ? ventureFacts(card) : null
  const loss = card ? ventureLoss(card) : 0
  const borrowAmount = player && card ? dealFinancing(player, card).borrowAmount : 0

  const handleSubmit = () => {
    resolveNECST(answers, discountActive)
    closeModal()
  }

  return (
    <DecisionPanel label={isProducto ? 'Productocracy venture' : 'Venture evaluation'} title={isProducto ? 'CENTS test' : 'NECST test'}>
      <DecisionText>
        {isProducto
          ? 'A product sells itself only when all five CENTS commandments hold.'
          : `A sound venture meets at least ${threshold} of 5 criteria.`}{' '}
        Tick the ones the facts really support.
      </DecisionText>
      <p className="mt-2 text-[14px] leading-relaxed text-mist">
        Go ahead with a weak one and you lose {formatCurrency(loss)}. Turning it down is free.
      </p>
      {borrowAmount > 0 && (
        <p className="mt-2 text-[14px] leading-relaxed text-mist">
          If it works, you borrow {formatCurrency(borrowAmount)} from the bank and buy it. If not, you borrow nothing.
        </p>
      )}

      <div className="mt-4 divide-y divide-rim border-y border-rim">
        {questions.map(({ key, question }) => (
          <label key={key} className="flex cursor-pointer items-start gap-3 py-2.5">
            <input
              type="checkbox"
              checked={answers[key]}
              onChange={(e) => setAnswers((a) => ({ ...a, [key]: e.target.checked }))}
              className="mt-0.5 h-[18px] w-[18px] flex-shrink-0 accent-pine"
            />
            <span className="text-[14px] leading-snug text-mist">
              <span className="font-semibold capitalize text-snow">{isProducto ? CENTS_LABELS[key].label : key}.</span> {facts?.[key] ?? question}
              {facts && <span className="mt-0.5 block text-[13px] text-fog">{question}</span>}
            </span>
          </label>
        ))}
      </div>

      {isProducto && (
        <p className={`mt-3 text-[13px] leading-snug ${perfect ? 'font-medium text-seafoam' : 'text-fog'}`}>
          {perfect
            ? 'If all five really hold, it sells itself and earns extra passive income.'
            : 'A productocracy needs all five. With one weak spot it still depends on advertising.'}
        </p>
      )}

      {canDiscount && (
        <Offer
          action={
            <button onClick={() => setUseDiscount((v) => !v)} aria-pressed={discountActive} className={`btn btn-sm flex-shrink-0 ${discountActive ? 'btn-dark' : 'btn-outline'}`}>
              {discountActive ? 'Favor used' : 'Call in a favor'}
            </button>
          }
        >
          An advisor vouches for you, so {baseThreshold - 1} of 5 is enough. Costs {NECST_DISCOUNT_COST} social capital.
        </Offer>
      )}

      <Actions>
        <p className="flex items-baseline justify-between text-[14px]">
          <span className="text-fog">You ticked</span>
          <span className="money" style={{ color: passes ? 'var(--color-seafoam)' : 'var(--color-flame)' }}>
            {score} of {NECST_QUESTIONS.length} · {passes ? 'enough to go ahead' : `${threshold} needed`}
          </span>
        </p>
        <button onClick={handleSubmit} className="btn btn-primary w-full">{passes ? 'Go ahead' : 'Turn it down'}</button>
      </Actions>
    </DecisionPanel>
  )
}
