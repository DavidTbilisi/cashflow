import { useEffect, useRef, type ReactNode } from 'react'
import { useGameStore } from '../../store/gameStore'
import { computeSummary } from '../../domain/services/financialCalc'
import { canEnterFastTrack, trappedTurnsLeft } from '../../domain/rules/winRules'
import type { GameState, PlayerState } from '../../domain/entities/types'
import { formatCurrency } from '../../utils/currency'
import { valueColor } from '../../utils/colors'
import { useTurn } from '../../online/useTurn'
import { useShortcutBadge } from '../../hooks/useGameShortcuts'
import { TradeButton } from '../cards/TradePanels'
import { VentureButton } from '../cards/VenturePanel'
import { ESBIIndicator } from '../progress/ESBIIndicator'
import { PassiveIncomeGauge } from '../financial/PassiveIncomeGauge'
import { InfoLabel, TERM_INFO } from '../ui/conceptInfo'
import { KbdHint } from '../ui/KbdHint'

const DICE_FACES = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅']

/** "Your position": who you are, what you hold and how far the Fast Track is. */
export function PositionCard() {
  const game = useGameStore((s) => s.game)
  const { me } = useTurn()
  if (!game) return null
  const player = game.players[me]
  const summary = computeSummary(player.finances)

  return (
    <section className="panel p-5 lg:p-6" aria-label="Your position">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="label-mono">Your position</p>
          <p className="mt-1 truncate text-[14px] text-fog">
            <span className="font-semibold text-snow">{player.name}</span>
            {player.profession && ` · ${player.profession}`}
          </p>
        </div>
        <ESBIIndicator quadrant={player.quadrant} size="lg" />
      </div>

      <div className="mt-4 grid grid-cols-2 gap-4" data-tutorial="finances">
        <div>
          <InfoLabel info={TERM_INFO.cash} className="text-[13px] text-fog">Cash on hand</InfoLabel>
          <p className="money mt-0.5 text-[28px] leading-tight lg:text-[32px]">{formatCurrency(player.finances.cashBalance)}</p>
        </div>
        <div>
          <InfoLabel info={TERM_INFO.cashFlow} className="text-[13px] text-fog">Monthly cash flow</InfoLabel>
          <p className="money mt-0.5 text-[24px] leading-[1.45] lg:text-[28px]" style={{ color: valueColor(summary.monthlyCashFlow) }}>
            {summary.monthlyCashFlow > 0 ? '+' : ''}{formatCurrency(summary.monthlyCashFlow)}
          </p>
        </div>
      </div>

      <div className="mt-4 border-t border-rim pt-4" data-tutorial="passive">
        {player.boardTrack === 'fast_track' ? <CashflowDayGoal player={player} /> : <PassiveIncomeGauge player={player} />}
      </div>
    </section>
  )
}

function CashflowDayGoal({ player }: { player: PlayerState }) {
  const { cashflowDayIncome: income, cashflowDayGoal: goal } = player
  const pct = goal > 0 ? Math.min(100, Math.round((income / goal) * 100)) : 0
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between">
        <span className="text-[14px] font-semibold">Cashflow Day goal</span>
        <span className="money text-[14px]">{pct}%</span>
      </div>
      <div className="track h-2.5"><div className="track-fill bg-pine" style={{ width: `${pct}%` }} /></div>
      <p className="mt-2 text-[13px] text-fog">{formatCurrency(income)} of {formatCurrency(goal)} per Cashflow Day</p>
    </div>
  )
}

/** Headline and explanation for the current step of the turn. */
function turnCopy(game: GameState, player: PlayerState, steps: number): { title: string; body: string } {
  if (game.currentTurnPhase === 'rolling') {
    return { title: `You rolled ${steps}.`, body: `Move ${steps} ${steps === 1 ? 'space' : 'spaces'} clockwise and see where you land.` }
  }
  if (game.currentTurnPhase === 'end_check') {
    const bought = player.finances.assets.filter((a) => a.acquiredAtTurn === game.turn)
    const income = bought.reduce((sum, a) => sum + a.monthlyPassiveIncome - a.monthlyExpense, 0)
    if (bought.length > 0 && income > 0) {
      return { title: 'Passive income grows.', body: `${bought.map((a) => a.name).join(' and ')} now earns ${formatCurrency(income)} each month.` }
    }
    return { title: 'Turn complete.', body: 'Check your position, then end your turn.' }
  }
  if (player.skipTurns > 0) {
    return { title: 'You sit this one out.', body: `${player.skipTurns} ${player.skipTurns === 1 ? 'turn' : 'turns'} left to miss.` }
  }
  return { title: 'Ready to roll?', body: 'Move clockwise and resolve the space you land on.' }
}

/** The one thing to do next: roll, move or end the turn. */
export function TurnCard() {
  const game = useGameStore((s) => s.game)
  const dispatch = useGameStore((s) => s.dispatch)
  const rollDiceWith = useGameStore((s) => s.rollDiceWith)
  const moveToFastTrack = useGameStore((s) => s.moveToFastTrack)
  const { online } = useTurn()
  const waited = useGameStore((s) => online || !!s.game?.players.some((p) => !p.isHuman))
  // Online or against computers, this card appears when play comes round to you. On a phone it's below the board: show it.
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    if (waited) ref.current?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' })
  }, [waited])
  const primaryBadge = useShortcutBadge('primary')
  const fastTrackBadge = useShortcutBadge('fastTrack')
  if (!game) return null

  const phase = game.currentTurnPhase
  const player = game.players[game.currentPlayerIndex]
  const onFastTrack = player.boardTrack === 'fast_track'
  const mustSkip = player.skipTurns > 0
  const trappedIn = trappedTurnsLeft(player)
  const steps = (game.lastDiceRoll ?? []).reduce((a, b) => a + b, 0)
  const { title, body } = turnCopy(game, player, steps)
  const latest = game.turnLog.at(-1)
  const tradeNews = latest?.turn === game.turn && latest.id.includes('_trade_') ? latest.text : null
  const badge = primaryBadge && <KbdHint k={primaryBadge} />

  let action: ReactNode
  if (phase === 'rolling') {
    action = (
      <button data-tutorial="primary-action" onClick={() => dispatch({ type: 'MOVE_COMPLETE' })} className="btn btn-primary w-full">
        Move {steps} {steps === 1 ? 'space' : 'spaces'}{badge}
      </button>
    )
  } else if (phase === 'end_check') {
    action = (
      <button data-tutorial="end-turn" onClick={() => dispatch({ type: 'END_TURN' })} className="btn btn-primary w-full">
        End turn{badge}
      </button>
    )
  } else if (phase === 'idle' && onFastTrack && player.fastTrackDiceChoice && !mustSkip) {
    // Fast Track Charity perk: choose 1, 2, or 3 dice this turn.
    action = (
      <div>
        <p className="mb-2 text-[13px] text-fog">Your charity lets you choose how many dice to roll.</p>
        <div className="flex gap-2">
          {[1, 2, 3].map((n) => (
            <button key={n} onClick={() => rollDiceWith(n)} className="btn btn-primary flex-1 !px-2">
              {n} {n === 1 ? 'die' : 'dice'}<KbdHint k={String(n)} />
            </button>
          ))}
        </div>
      </div>
    )
  } else {
    action = (
      <button
        data-tutorial="primary-action"
        onClick={() => dispatch({ type: 'ROLL_DICE' })}
        disabled={phase !== 'idle'}
        className="btn btn-primary w-full"
      >
        {mustSkip ? 'Miss this turn' : onFastTrack || player.extraDiceTurns > 0 ? 'Roll 2 dice' : 'Roll die'}
        {phase === 'idle' && badge}
      </button>
    )
  }

  return (
    <section ref={ref} className="panel scroll-mb-4 p-5 lg:p-6" aria-label="Turn action">
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className="pill">{game.players.length > 1 && !online ? `${player.name}’s turn` : 'Your turn'}</span>
          <h2 className="display mt-3 text-[34px] lg:text-[39px]">{title}</h2>
        </div>
        {game.lastDiceRoll && phase !== 'idle' && (
          <span className="flex gap-1 text-[44px] leading-none text-pine" role="img" aria-label={`Rolled ${game.lastDiceRoll.join(' and ')}`}>
            {game.lastDiceRoll.map((d, i) => <span key={i}>{DICE_FACES[d - 1]}</span>)}
          </span>
        )}
      </div>
      <p className="mb-4 mt-1.5 text-[14px] leading-relaxed text-fog">{body}</p>
      {tradeNews && <p role="status" className="mb-4 rounded-[10px] bg-sage p-3 text-[14px] leading-snug">{tradeNews}</p>}
      {trappedIn !== null && !mustSkip && (
        <p role="status" className="mb-4 text-[13px] font-medium text-flame">
          You spend everything you earn. Get your monthly cash flow above zero{' '}
          {trappedIn === 1 ? 'before you end this turn' : `within ${trappedIn} turns, counting this one`}, or you lose.
        </p>
      )}
      <div className="flex flex-col gap-2">
        {action}
        {phase === 'idle' && canEnterFastTrack(player) && (
          <button onClick={moveToFastTrack} className="btn btn-dark w-full">
            Move to the Fast Track{fastTrackBadge && <KbdHint k={fastTrackBadge} />}
          </button>
        )}
        <TradeButton />
        <VentureButton />
      </div>
    </section>
  )
}
