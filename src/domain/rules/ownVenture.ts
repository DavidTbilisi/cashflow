import type { Card, GameState, NECSTAnswers, PlayerState, Venture, VentureStep } from '../entities/types'
import { VENTURE_IDEAS, ideaCard } from '../data/ventureIdeas'
import { applyCardEffect } from '../services/financialCalc'
import { createRng } from '../../utils/randomSeed'
import { formatCurrency } from '../../utils/currency'
import { dealVenture, judgeVenture, misreadNotes } from './necstTest'

/**
 * A business the player builds from nothing, one step a turn. Each stage opens only
 * when something has happened, never because the player says so:
 *
 *   idea → customers → launch → deliver → handover → running
 *
 * Only cash proves a customer, and only someone else running it proves a system.
 */

export const SELL_COST = 300
export const LAUNCH_COST = 800
export const WRITE_COST = 800
export const TEST_COST = 300
/** Hours the venture holds while the player does the work. They come back when it runs alone. */
export const VENTURE_HOURS = 2
/** What it costs to hire someone for each hour the player doesn't have. */
export const COVER_COST = 200
/** Ticks needed to go ahead with an idea. */
export const IDEA_BAR = 3

const STEP_PHASES: GameState['currentTurnPhase'][] = ['idle', 'end_check']
const STAGE_OF: Record<Exclude<VentureStep['do'], 'idea' | 'drop'>, Venture['stage']> =
  { judge: 'idea', sell: 'customers', launch: 'launch', write: 'deliver', test: 'handover' }

/** Is this a moment when the current player can open their venture? */
export function ventureOpen(game: GameState): boolean {
  const player = game.players[game.currentPlayerIndex]
  return game.status === 'in_progress' && player.isHuman && player.boardTrack === 'rat_race' && STEP_PHASES.includes(game.currentTurnPhase)
}

/** One step a turn, so that building takes time. Judging an idea and dropping a venture are free. */
export const stepTaken = (player: PlayerState, turn: number): boolean => player.ventureTurn === turn

export function ventureCard(venture: Venture): Card {
  return { ...ideaCard(VENTURE_IDEAS.find((i) => i.id === venture.ideaId)!), necstTruth: venture.truth }
}

/** What it earns each month: every weak spot takes a share. */
export function ventureIncome(truth: NECSTAnswers): number {
  return 150 + 75 * [truth.scale, truth.entry, truth.control].filter(Boolean).length
}

/** The chance that someone pays. Liking the idea is not the same as needing it. */
export const payChance = (venture: Venture): number => (venture.truth.need ? 1 / 2 : 1 / 6)

/** The chance that it runs without the player. Every failed test shows what to fix. */
export const handoverChance = (venture: Venture): number =>
  Math.min(0.9, (venture.truth.time ? 0.6 : 0.25) + 0.15 * venture.tests)

const hoursToHold = (player: PlayerState) => Math.max(0, Math.min(VENTURE_HOURS, player.freeTimeUnits))

export function stepCost(player: PlayerState, step: VentureStep['do']): number {
  switch (step) {
    case 'sell': return SELL_COST
    case 'launch': return LAUNCH_COST + COVER_COST * (VENTURE_HOURS - hoursToHold(player))
    case 'write': return WRITE_COST
    case 'test': return TEST_COST
    default: return 0
  }
}

/** The one thing the venture is waiting for. */
export function waitsFor(venture: Venture): string {
  switch (venture.stage) {
    case 'idea': return 'Waits until you have judged the idea.'
    case 'customers': return 'Waits until somebody pays.'
    case 'launch': return 'Somebody paid. Waits until you open.'
    case 'deliver': return 'Earns, but needs you. Waits until the work is written down.'
    case 'handover': return 'Written down. Waits until somebody else can run it.'
    case 'running': return 'Runs without you.'
  }
}

export interface StepResult { player: PlayerState; cash: number; text: string }

const incomeId = (player: PlayerState) => `venture_${player.id}`
const pay = (player: PlayerState, cost: number): PlayerState =>
  ({ ...player, finances: { ...player.finances, cashBalance: player.finances.cashBalance - cost } })

/** Stop doing the work yourself: the wage for it ends and the hours come back. */
function stopWorking(player: PlayerState): PlayerState {
  const held = player.venture?.hoursHeld ?? 0
  return {
    ...player,
    freeTimeUnits: Math.min(player.timeCapacity, player.freeTimeUnits + held),
    finances: { ...player.finances, incomeSources: player.finances.incomeSources.filter((i) => i.id !== incomeId(player)) },
  }
}

/** What people say when they don't pay, from worthless to nearly there. */
const NOT_CASH: { evidence: Venture['evidence']; text: string }[] = [
  { evidence: 'praise', text: 'People said they love it. Praise costs them nothing, so it proves nothing.' },
  { evidence: 'time', text: 'Someone gave you an hour to talk it through. That is interest, not a sale.' },
  { evidence: 'name', text: 'Someone introduced you to a friend. Their name is at stake, but nobody has paid.' },
]
const EVIDENCE_ORDER: Venture['evidence'][] = ['none', 'praise', 'time', 'name', 'cash']
const strongest = (a: Venture['evidence'], b: Venture['evidence']) =>
  EVIDENCE_ORDER.indexOf(a) >= EVIDENCE_ORDER.indexOf(b) ? a : b

/** Take one step. Null when it isn't possible now. The same seed and turn always give the same result. */
export function takeVentureStep(player: PlayerState, step: VentureStep, seed: number, turn: number): StepResult | null {
  const { venture } = player
  const rng = createRng((seed ^ Math.imul(turn, 0x85ebca6b)) >>> 0)

  if (step.do === 'drop') {
    if (!venture || venture.stage === 'running') return null
    return { player: { ...stopWorking(player), venture: undefined }, cash: 0, text: `dropped ${venture.name}` }
  }
  if (step.do === 'idea') {
    if (venture || stepTaken(player, turn)) return null
    const idea = VENTURE_IDEAS[Math.floor(rng() * VENTURE_IDEAS.length)]
    const truth = dealVenture(ideaCard(idea), seed, turn).necstTruth!
    const next: Venture = { ideaId: idea.id, name: idea.name, truth, stage: 'idea', evidence: 'none', spent: 0, hoursHeld: 0, tests: 0, news: [] }
    return { player: { ...player, venture: next, ventureTurn: turn }, cash: 0, text: `is thinking about a venture: ${idea.name}` }
  }

  if (!venture || venture.stage !== STAGE_OF[step.do]) return null

  if (step.do === 'judge') {
    const card = ventureCard(venture)
    const { outcome, misread } = judgeVenture(card, step.answers, IDEA_BAR)
    if (outcome === 'turned_down') {
      return { player: { ...player, venture: undefined }, cash: 0, text: `turned down ${venture.name}` }
    }
    // Going ahead with a weak idea isn't the end of it: the weak spots show up in the stages that follow.
    const news = misread.length > 0 ? misreadNotes(card, misread) : ['You read all five correctly.']
    return { player: { ...player, venture: { ...venture, stage: 'customers', news } }, cash: 0, text: `went ahead with ${venture.name}` }
  }

  const cost = stepCost(player, step.do)
  if (stepTaken(player, turn) || player.finances.cashBalance < cost) return null
  const paid = { ...pay(player, cost), ventureTurn: turn }
  const spent = venture.spent + cost
  const result = (next: PlayerState, changes: Partial<Venture>, news: string, text: string): StepResult =>
    ({ player: { ...next, venture: { ...venture, spent, ...changes, news: [news] } }, cash: -cost, text })

  switch (step.do) {
    case 'sell': {
      if (rng() < payChance(venture)) {
        return result(paid, { stage: 'launch', evidence: 'cash' }, 'A stranger paid a deposit. That is a customer.', `found a paying customer for ${venture.name}`)
      }
      const said = NOT_CASH[Math.floor(rng() * NOT_CASH.length)]
      return result(paid, { evidence: strongest(venture.evidence, said.evidence) }, said.text, `looked for customers for ${venture.name}, and nobody paid`)
    }
    case 'launch': {
      const held = hoursToHold(player)
      const income = ventureIncome(venture.truth)
      const source = { id: incomeId(player), label: `${venture.name} (your work)`, monthlyAmount: income, isPassive: false }
      const working = {
        ...paid,
        freeTimeUnits: player.freeTimeUnits - held,
        finances: { ...paid.finances, incomeSources: [...paid.finances.incomeSources, source] },
      }
      return result(working, { stage: 'deliver', hoursHeld: held }, `It earns ${formatCurrency(income)} a month, as long as you do the work.`, `opened ${venture.name}`)
    }
    case 'write':
      return result(paid, { stage: 'handover' }, 'Every step is on paper. Now see whether somebody else can follow it.', `wrote down how ${venture.name} works`)
    case 'test': {
      if (rng() >= handoverChance(venture)) {
        return result(paid, { tests: venture.tests + 1 }, 'They had to call you. You fixed the step they got stuck on, so the next test is likelier to work.', `let somebody else run ${venture.name}, and they needed help`)
      }
      // Its price is what went into it. That is already paid, so put it back for the purchase to take.
      const owner = applyCardEffect(pay(stopWorking(paid), -spent), {
        type: 'acquire_asset',
        asset: {
          name: venture.name, assetClass: 'business', purchasePrice: spent, currentValue: spent,
          monthlyPassiveIncome: ventureIncome(venture.truth), monthlyExpense: 0, leverageUsed: false, liabilityAmount: 0, cardId: venture.ideaId,
        },
      }, turn)
      return result(owner, { stage: 'running', hoursHeld: 0 }, 'They never called you. The income is passive now, and your hours are yours again.', `built ${venture.name} into a business that runs without them`)
    }
  }
}
