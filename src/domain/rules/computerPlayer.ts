import type { Asset, Card, CardEffect, ComputerLevel, GameState, NECSTAnswers, PlayerState, TurnEvent } from '../entities/types'
import { canDecline } from '../services/cardService'
import { computeSummary, dealFinancing } from '../services/financialCalc'
import { DREAM_NEUTRALIZE_COST } from '../services/socialService'
import { rescueLoan, rescueSales } from './bankruptcy'
import { whoActs } from './trading'
import { NECST_QUESTIONS } from './necstTest'
import { canEnterFastTrack } from './winRules'
import { formatCurrency } from '../../utils/currency'

/** A computer plays through the same store actions as the buttons, so the same rules hold for it. */
export type ComputerMove =
  | { name: 'dispatch'; args: [TurnEvent] }
  | { name: 'chooseDeal'; args: ['small' | 'big'] }
  | { name: 'resolveCard'; args: [Card, boolean] }
  | { name: 'resolveNECST'; args: [NECSTAnswers] }
  | { name: 'sellMarketAsset' | 'sellToBank'; args: [string] }
  | { name: 'payOffDebt'; args: [string, number] }
  | { name: 'answerTrade'; args: [boolean, string?] }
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
  /** Months of income it pays for an asset in a trade, and asks for one of its own. Asking more keeps it from being milked. */
  buysAt: number
  sellsAt: number
}

const STYLES: Record<ComputerLevel, Style> = {
  beginner: { reads: 0.6, reserve: 1000, bigDealCash: 60000, hesitates: 0.6, splurges: 0.9, buysAt: 30, sellsAt: 36 },
  expert: { reads: 0.92, reserve: 1000, bigDealCash: 20000, hesitates: 0, splurges: 0, buysAt: 24, sellsAt: 48 },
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

/** What an asset is worth in a trade: its income for so many months, or a share of the money put into it. */
function worth(asset: Asset, months: number, share: number): number {
  const monthly = asset.monthlyPassiveIncome - asset.monthlyExpense
  const paidIn = Math.max(asset.purchasePrice - asset.liabilityAmount, 0)
  return monthly < 0 ? monthly * months : Math.max(monthly * months, paidIn * share)
}

/** Take a trade when it gets at least what it gives up, and says how far off a poor one is. */
function answerTrade(game: GameState, player: PlayerState, style: Style): ComputerMove {
  const { from, give, get, cash } = game.trade!
  const pick = (who: PlayerState | undefined, ids: string[]) => who?.finances.assets.filter((a) => ids.includes(a.id)) ?? []
  const gains = pick(game.players.find((p) => p.id === from), give).reduce((sum, a) => sum + worth(a, style.buysAt, 0.5), 0)
  const loses = pick(player, get).reduce((sum, a) => sum + worth(a, style.sellsAt, 1.25), 0)
  const short = Math.ceil((loses - gains - cash) / 100) * 100
  if (short > 0) return { name: 'answerTrade', args: [false, `They wanted about ${formatCurrency(short)} more.`] }
  if (cash < 0 && player.finances.cashBalance + cash < style.reserve) return { name: 'answerTrade', args: [false, 'They can’t spare that much cash.'] }
  return { name: 'answerTrade', args: [true] }
}

/** What the computer that has to move or answer does next. */
export function computerMove(game: GameState, rng: () => number = Math.random): ComputerMove {
  const player = whoActs(game)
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

    case 'trade':
      return answerTrade(game, player, style)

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
