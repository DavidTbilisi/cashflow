import { useMemo } from 'react'
import type { Card } from '../../domain/entities/types'
import { useGameStore } from '../../store/gameStore'
import { useUIStore } from '../../store/uiStore'
import { applyCardEffect, computeSummary, dealFinancing, takeBankLoan } from '../../domain/services/financialCalc'
import { DOODAD_NEGOTIATE_COST } from '../../domain/services/timeService'
import { formatCurrency } from '../../utils/currency'
import { KbdHint } from '../ui/KbdHint'
import { useShortcutBadge } from '../../hooks/useGameShortcuts'
import { principleById } from '../../domain/data/principles'
import { Actions, DecisionPanel, DecisionText, Impact, Offer, Terms } from './DecisionPanel'

const TYPE_LABEL: Record<string, string> = {
  small_deal: 'Small deal',
  big_deal: 'Big deal',
  market: 'The market',
  doodad: 'Lifestyle',
  event: 'Event',
  income: 'Income',
  expense_liability: 'Expense',
  asset_acquisition: 'Asset',
  system_building: 'System',
  decision_temptation: 'Decision',
  obstacle_challenge: 'Obstacle',
  network: 'Network',
}

const DECLINABLE = new Set(['asset_acquisition', 'decision_temptation', 'small_deal', 'big_deal'])

interface Props { card: Card }

export function CardModal({ card }: Props) {
  const resolveCard = useGameStore((s) => s.resolveCard)
  const borrowAndBuy = useGameStore((s) => s.borrowAndBuy)
  const negotiateDoodad = useGameStore((s) => s.negotiateDoodad)
  const player = useGameStore((s) => s.game ? s.game.players[s.game.currentPlayerIndex] : null)
  const doodadNegotiated = useGameStore((s) => s.game?.doodadNegotiated ?? false)
  const openModal = useUIStore((s) => s.openModal)
  const openCodex = useUIStore((s) => s.openCodex)
  const principle = card.principleId ? principleById(card.principleId) : undefined
  const primaryBadge = useShortcutBadge('primary')
  const dismissBadge = useShortcutBadge('dismiss')
  const negotiateBadge = useShortcutBadge('negotiate')

  const isDoodad = card.type === 'doodad'
  const isWant = isDoodad && card.lifestyleCategory === 'want'
  const isNeed = isDoodad && card.lifestyleCategory === 'need'
  const canNegotiate = isWant && !doodadNegotiated && (player?.freeTimeUnits ?? 0) >= DOODAD_NEGOTIATE_COST

  // Deals show a down payment; what you can't cover in cash the bank lends.
  const dealEffect = card.effects.find((e) => e.type === 'acquire_asset')
  const { downPayment, borrowAmount } = player ? dealFinancing(player, card) : { downPayment: 0, borrowAmount: 0 }
  const unaffordable = borrowAmount > 0
  const loanPayment = Math.round(borrowAmount * 0.1)

  // Preview a purchase by running the real effects on a copy of the player, so the
  // numbers shown are exactly the ones buying produces.
  const after = useMemo(() => {
    if (!player || !card.effects.some((e) => e.type === 'acquire_asset')) return null
    const start = borrowAmount > 0 ? takeBankLoan(player, borrowAmount) : player
    return card.effects.reduce((p, e) => (e.type === 'necst_gate' ? p : applyCardEffect(p, e, 0)), start)
  }, [player, card, borrowAmount])
  const goesNegative = !!after && computeSummary(after.finances).monthlyCashFlow < 0

  const handleAccept = () => {
    if (card.requiresNECST) { openModal('necst'); return }
    if (unaffordable) return
    resolveCard(card, true)
  }
  const handleBorrowAndBuy = () => borrowAndBuy(card)
  const handleDecline = () => resolveCard(card, false)
  const canDecline = DECLINABLE.has(card.type) || isWant

  const asset = dealEffect?.type === 'acquire_asset' ? dealEffect.asset : null
  const label = isNeed ? 'Lifestyle · need' : isWant ? 'Lifestyle · want' : TYPE_LABEL[card.type] ?? card.type

  return (
    <DecisionPanel label={label} title={card.title}>
      <DecisionText>{card.description}</DecisionText>
      {card.notes && (
        <ul className="mt-3 space-y-1.5 border-t border-rim pt-3 text-[14px] leading-relaxed text-mist">
          {card.notes.map((note) => <li key={note}>{note}</li>)}
        </ul>
      )}
      {isDoodad && (
        <p className="mt-1.5 text-[13px] text-fog">
          {isNeed ? 'You have to pay this one.' : 'You can walk away from this one.'}
        </p>
      )}
      {card.flavorText && <p className="mt-2 text-[14px] italic leading-relaxed text-fog">{card.flavorText}</p>}

      {asset && (
        <Terms
          rows={[
            { label: 'Price', value: formatCurrency(asset.purchasePrice) },
            ...(asset.liabilityAmount > 0 ? [{ label: 'Financed', value: formatCurrency(asset.liabilityAmount) }] : []),
            { label: 'Down payment', value: formatCurrency(downPayment) },
            ...(unaffordable
              ? [{ label: 'Bank loan needed', value: `${formatCurrency(borrowAmount)} · ${formatCurrency(loanPayment)}/mo`, tone: 'var(--color-flame)' }]
              : []),
          ]}
        />
      )}

      {player && after && (
        <Impact before={player} after={after} heading={unaffordable ? 'If you borrow and buy' : 'If you buy'} />
      )}
      {goesNegative && (
        <p className="mt-2 text-[13px] font-medium text-flame">
          Your monthly expenses would be higher than your income.
        </p>
      )}

      {isWant && (
        <Offer
          action={!doodadNegotiated && (
            <button onClick={negotiateDoodad} disabled={!canNegotiate} className="btn btn-outline btn-sm flex-shrink-0">
              Negotiate{negotiateBadge && <KbdHint k={negotiateBadge} />}
            </button>
          )}
        >
          {doodadNegotiated ? (
            'You negotiated. This expense is halved.'
          ) : (
            <>
              Spend {DOODAD_NEGOTIATE_COST}h of free time to halve the price.
              <span className="block text-fog">You have {player?.freeTimeUnits ?? 0}h.</span>
            </>
          )}
        </Offer>
      )}

      {card.lesson && (
        <div className="mt-4 border-t border-rim pt-4">
          <p className="text-[14px] leading-relaxed text-mist">{card.lesson}</p>
          {principle && (
            <button
              onClick={() => openCodex(principle.id)}
              className="mt-1.5 text-left text-[13px] font-semibold text-seafoam underline decoration-wire underline-offset-4 hover:decoration-seafoam"
            >
              Read “{principle.name}” in the Wealth Codex
            </button>
          )}
        </div>
      )}

      <Actions>
        {unaffordable && !card.requiresNECST ? (
          <button onClick={handleBorrowAndBuy} className="btn btn-primary w-full">
            Borrow {formatCurrency(borrowAmount)} and buy{primaryBadge && <KbdHint k={primaryBadge} />}
          </button>
        ) : (
          <button onClick={handleAccept} className="btn btn-primary w-full">
            {card.choice ? card.choice.accept
              : isWant ? 'Spend it'
              : card.requiresNECST ? 'Evaluate this venture'
                : downPayment > 0 && canDecline ? `Buy for ${formatCurrency(downPayment)}`
                  : canDecline ? 'Accept' : 'Continue'}
            {primaryBadge && <KbdHint k={primaryBadge} />}
          </button>
        )}
        {canDecline && (
          <button onClick={handleDecline} className="btn btn-outline w-full">
            {card.choice?.decline ?? (isWant ? 'Skip and save it' : 'Pass')}{dismissBadge && <KbdHint k={dismissBadge} />}
          </button>
        )}
      </Actions>
    </DecisionPanel>
  )
}
