import type { Card, CardEffect, ComputerLevel, GameState, NECSTAnswers, PlayerState, TurnEvent } from '../entities/types'
import { canDecline } from '../services/cardService'
import { computeSummary, dealFinancing } from '../services/financialCalc'
import { DREAM_NEUTRALIZE_COST } from '../services/socialService'
import { rescueLoan, rescueSales } from './bankruptcy'
import { NECST_QUESTIONS } from './necstTest'
import { canEnterFastTrack } from './winRules'

/** A computer plays through the same store actions as the buttons, so the same rules hold for it. */
export type ComputerMove =
  | { name: 'dispatch'; args: [TurnEvent] }
  | { name: 'chooseDeal'; args: ['small' | 'big'] }
  | { name: 'resolveCard'; args: [Card, boolean] }
  | { name: 'resolveNECST'; args: [NECSTAnswers] }
  | { name: 'sellMarketAsset' | 'sellToBank'; args: [string] }
  | { name: 'payOffDebt'; args: [string, number] }
  | { name: 'declineCharity' | 'passMarket' | 'buyPending' | 'skipPending' | 'neutralizeDreamMarker' | 'moveToFastTrack' | 'takeRescueLoan' | 'giveUp'; args: [] }

interface Style {
  /** Chance of reading one NECST fact correctly. */
  reads: number
  /** Cash it likes to keep back. */
  reserve: number
  /** Cash it wants before looking at big deals. */
  bigDealCash: number
  /** Chance of letting a good deal go. */
  hesitates: number
  /** Chance of giving in to a Want. */
  splurges: number
}

const STYLES: Record<ComputerLevel, Style> = {
  beginner: { reads: 0.6, reserve: 1000, bigDealCash: 60000, hesitates: 0.6, splurges: 0.9 },
  expert: { reads: 0.92, reserve: 1000, bigDealCash: 20000, hesitates: 0, splurges: 0 },
}

/** What saying yes to a card costs now, and what it changes each month. */
function terms(card: Card): { cost: number; monthly: number } {
  let cost = 0
  let monthly = 0
  const add = (e: CardEffect) => {
    if (e.type === 'cash_loss') cost += e.amount
    else if (e.type === 'acquire_asset') {
      cost += e.asset.purchasePrice - e.asset.liabilityAmount
      monthly += e.asset.monthlyPassiveIncome - e.asset.monthlyExpense
    } else if (e.type === 'gain_income') monthly += e.monthlyAmount
    else if (e.type === 'add_expense') monthly -= e.monthlyAmount
    else if (e.type === 'add_liability') monthly -= e.monthlyPayment
    else if (e.type === 'necst_gate') e.onPass.forEach(add)
  }
  card.effects.forEach(add)
  return { cost, monthly }
}

/** Judge a venture as a person would: fact by fact, now and then misreading one. */
function judge(card: Card, reads: number, rng: () => number): NECSTAnswers {
  return Object.fromEntries(NECST_QUESTIONS.map(({ key }) => {
    const holds = card.necstTruth?.[key] ?? false
    return [key, rng() < reads ? holds : !holds]
  })) as unknown as NECSTAnswers
}

const NOTHING_HOLDS: NECSTAnswers = { need: false, entry: false, control: false, scale: false, time: false }

function answerCard(card: Card, player: PlayerState, style: Style, rng: () => number): ComputerMove {
  const { cost, monthly } = terms(card)
  const affordable = cost === 0 || cost + style.reserve <= player.finances.cashBalance
  if (card.requiresNECST) {
    return { name: 'resolveNECST', args: [affordable ? judge(card, style.reads, rng) : NOTHING_HOLDS] }
  }
  if (!canDecline(card)) return { name: 'resolveCard', args: [card, true] }
  if (card.lifestyleCategory === 'want') return { name: 'resolveCard', args: [card, affordable && rng() < style.splurges] }
  // Without cash for the down payment the card can't be bought, whatever the reserve.
  const canPay = affordable && dealFinancing(player, card).borrowAmount === 0
  return { name: 'resolveCard', args: [card, monthly > 0 && canPay && rng() >= style.hesitates] }
}

/** Bank loans cost 10% of what's owed every month, so clear them before anything else. */
function repayLoan(player: PlayerState, style: Style): ComputerMove | null {
  const owed = player.finances.liabilities.find((l) => l.id === 'bank_loan')?.totalOwed ?? 0
  const units = Math.floor(Math.min(owed, player.finances.cashBalance - style.reserve) / 1000)
  return units > 0 ? { name: 'payOffDebt', args: ['bank_loan', units] } : null
}

/** What the computer whose turn it is does next. */
export function computerMove(game: GameState, rng: () => number = Math.random): ComputerMove {
  const player = game.players[game.currentPlayerIndex]
  const style = STYLES[player.computer ?? 'expert']
  const { cashBalance, assets } = player.finances

  switch (game.currentTurnPhase) {
    case 'idle':
      if (canEnterFastTrack(player)) return { name: 'moveToFastTrack', args: [] }
      return (player.boardTrack === 'rat_race' && player.skipTurns === 0 && repayLoan(player, style))
        || { name: 'dispatch', args: [{ type: 'ROLL_DICE' }] }

    case 'rolling':
      return { name: 'dispatch', args: [{ type: 'MOVE_COMPLETE' }] }

    case 'choose_deal':
      return { name: 'chooseDeal', args: [cashBalance >= style.bigDealCash ? 'big' : 'small'] }

    case 'charity_prompt':
      return { name: 'declineCharity', args: [] }

    case 'market_prompt': {
      const best = (game.marketOffer ?? [])
        .flatMap((o) => {
          const asset = assets.find((a) => a.id === o.assetId)
          return asset ? [{ id: o.assetId, profit: o.salePrice - asset.purchasePrice }] : []
        })
        .filter((o) => o.profit > 0)
        .sort((a, b) => b.profit - a.profit)[0]
      return best ? { name: 'sellMarketAsset', args: [best.id] } : { name: 'passMarket', args: [] }
    }

    case 'rescue': {
      if (rescueLoan(player) > 0 && computeSummary(player.finances).monthlyCashFlow > rescueLoan(player) * 0.1) {
        return { name: 'takeRescueLoan', args: [] }
      }
      const [sale] = rescueSales(player)
      if (sale) return { name: 'sellToBank', args: [sale.assetId] }
      return rescueLoan(player) > 0 ? { name: 'takeRescueLoan', args: [] } : { name: 'giveUp', args: [] }
    }

    case 'end_check':
      return { name: 'dispatch', args: [{ type: 'END_TURN' }] }
  }

  const offer = game.pendingPurchase
  if (offer) {
    const dreamId = game.boardSpaces.find((s) => s.id === offer.spaceId)?.dreamId
    // Someone else's Dream wins nothing.
    const wanted = offer.kind === 'business' || player.dreamId == null || dreamId === player.dreamId
    if (wanted && cashBalance >= offer.cost) return { name: 'buyPending', args: [] }
    if (wanted && dreamId && (game.dreamMarkers[dreamId] ?? 0) > 0 && player.socialCapital >= DREAM_NEUTRALIZE_COST) {
      return { name: 'neutralizeDreamMarker', args: [] }
    }
    return { name: 'skipPending', args: [] }
  }
  if (game.activeCard) return answerCard(game.activeCard, player, style, rng)
  return { name: 'dispatch', args: [{ type: 'CARD_RESOLVED' }] }
}
