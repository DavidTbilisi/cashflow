import { useGameStore } from '../../store/gameStore'
import { formatCurrency } from '../../utils/currency'
import { finishComputerTurns } from '../../store/computerTurns'

/** What someone else is doing on their turn, for everyone watching. */
export function WatchingCard() {
  const game = useGameStore((s) => s.game)
  if (!game) return null
  const { name, skipTurns, isHuman, finances } = game.players[game.currentPlayerIndex]
  const bought = finances.assets.filter((a) => a.acquiredAtTurn === game.turn).map((a) => a.name)
  const { currentTurnPhase: phase, activeCard: card, pendingPurchase: offer } = game
  const roll = (game.lastDiceRoll ?? []).reduce((a, b) => a + b, 0)
  const landed = game.turnLog.findLast((e) => e.turn === game.turn && e.kind === 'landing')

  const asked = game.players.find((p) => p.id === game.trade?.to)

  const [title, body] =
    asked ? ['Making a trade.', `${name} offered ${asked.name} a trade.`]
      : card ? [card.title, card.description]
      : offer ? [offer.label, `${name} can buy this for ${formatCurrency(offer.cost)}.`]
        : phase === 'choose_deal' ? ['Opportunity', `${name} is choosing between a small deal and a big deal.`]
          : phase === 'charity_prompt' ? ['Charity', `${name} is deciding whether to donate.`]
            : phase === 'rescue' ? ['Out of cash', `${name} is trying to avoid bankruptcy.`]
            : phase === 'rolling' ? [`${name} rolled ${roll}.`, 'Next, they move.']
              : phase === 'end_check' && bought.length > 0 ? ['A new asset.', `${name} bought ${bought.join(' and ')}.`]
              : phase === 'end_check' ? ['Wrapping up.', landed ? `${name} rolled ${landed.roll} and is finishing the turn.` : `${name} is finishing the turn.`]
                : [skipTurns > 0 ? 'Missing a turn.' : 'About to roll.', 'The board updates as they play.']

  return (
    <section className="panel p-5 lg:p-6" aria-label={`${name}’s turn`} aria-live="polite">
      <span className="pill">{name}’s turn</span>
      <h2 className={`display mt-3 ${title.length > 24 ? 'text-[28px]' : 'text-[34px] lg:text-[39px]'}`}>{title}</h2>
      <p className="mt-1.5 text-[14px] leading-relaxed text-fog">{body}</p>
      {!isHuman && (
        <button onClick={() => finishComputerTurns()} className="btn btn-outline mt-4 w-full">Skip to your turn</button>
      )}
    </section>
  )
}
