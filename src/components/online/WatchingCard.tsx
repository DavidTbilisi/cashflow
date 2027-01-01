import { useGameStore } from '../../store/gameStore'
import { formatCurrency } from '../../utils/currency'

/** What someone else is doing on their turn, for everyone watching. */
export function WatchingCard() {
  const game = useGameStore((s) => s.game)
  if (!game) return null
  const { name, skipTurns } = game.players[game.currentPlayerIndex]
  const { currentTurnPhase: phase, activeCard: card, pendingPurchase: offer } = game
  const roll = (game.lastDiceRoll ?? []).reduce((a, b) => a + b, 0)
  const landed = game.turnLog.findLast((e) => e.turn === game.turn && e.kind === 'landing')

  const [title, body] =
    card ? [card.title, card.description]
      : offer ? [offer.label, `${name} can buy this for ${formatCurrency(offer.cost)}.`]
        : phase === 'choose_deal' ? ['Opportunity', `${name} is choosing between a small deal and a big deal.`]
          : phase === 'charity_prompt' ? ['Charity', `${name} is deciding whether to donate.`]
            : phase === 'rescue' ? ['Out of cash', `${name} is trying to avoid bankruptcy.`]
            : phase === 'rolling' ? [`${name} rolled ${roll}.`, 'Next, they move.']
              : phase === 'end_check' ? ['Wrapping up.', landed ? `${name} rolled ${landed.roll} and is finishing the turn.` : `${name} is finishing the turn.`]
                : [skipTurns > 0 ? 'Missing a turn.' : 'About to roll.', 'The board updates as they play.']

  return (
    <section className="panel p-5 lg:p-6" aria-label={`${name}’s turn`} aria-live="polite">
      <span className="pill">{name}’s turn</span>
      <h2 className={`display mt-3 ${title.length > 24 ? 'text-[28px]' : 'text-[34px] lg:text-[39px]'}`}>{title}</h2>
      <p className="mt-1.5 text-[14px] leading-relaxed text-fog">{body}</p>
    </section>
  )
}
