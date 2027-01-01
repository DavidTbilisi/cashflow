import type { Asset, GameState, PlayerState, TradeOffer } from '../entities/types'
import { checkBankruptcy, nextId } from '../services/financialCalc'
import { formatCurrency } from '../../utils/currency'

/** Enough to haggle, without pestering a friend or feeling out a computer's exact price. */
export const OFFERS_PER_TURN = 3

const TRADE_PHASES: GameState['currentTurnPhase'][] = ['idle', 'end_check', 'rescue']

const owns = (player: PlayerState, ids: string[]) => ids.every((id) => player.finances.assets.some((a) => a.id === id))
const addCash = (player: PlayerState, amount: number): PlayerState =>
  ({ ...player, finances: { ...player.finances, cashBalance: player.finances.cashBalance + amount } })

/** Who has to do something now: the player asked to trade while an offer is open, otherwise whoever's turn it is. */
export const whoActs = (game: GameState): PlayerState =>
  game.players.find((p) => p.id === game.trade?.to) ?? game.players[game.currentPlayerIndex]

/** Everything is done on your own turn, except answering an offer made to you. */
export const mayAct = (game: GameState, playerId: string, action: string): boolean =>
  action === 'answerTrade' ? game.trade?.to === playerId : game.players[game.currentPlayerIndex].id === playerId

/** Who the current player could trade with right now. Empty when they can't trade at all. */
export function tradePartners(game: GameState): PlayerState[] {
  const me = game.players[game.currentPlayerIndex]
  if (game.status !== 'in_progress' || !TRADE_PHASES.includes(game.currentTurnPhase)) return []
  if (me.boardTrack !== 'rat_race' || (game.offersMade ?? 0) >= OFFERS_PER_TURN) return []
  return game.players.filter((p) =>
    p.id !== me.id && !p.out && p.boardTrack === 'rat_race' && me.finances.assets.length + p.finances.assets.length > 0)
}

/** Move one asset with everything tied to it: its income, its upkeep and its loan. */
function moveAsset(from: PlayerState, to: PlayerState, assetId: string, turn: number): [PlayerState, PlayerState] {
  const asset = from.finances.assets.find((a) => a.id === assetId)
  if (!asset) return [from, to]
  const a = from.finances
  const b = to.finances
  // New ids: games saved by older versions can use the same id for two players' assets.
  const id = nextId()
  const moved = <T extends { id: string; assetId?: string }>(lines: T[]) =>
    lines.filter((l) => l.assetId === assetId).map((l) => ({ ...l, id: nextId(), assetId: id }))
  const kept = <T extends { assetId?: string }>(lines: T[]) => lines.filter((l) => l.assetId !== assetId)
  // The price stays what was first paid, so a made-up trade price can't raise what the Market or the bank pays.
  const received: Asset = { ...asset, id, acquiredAtTurn: turn, traded: true }
  return [
    { ...from, finances: { ...a, assets: a.assets.filter((x) => x.id !== assetId), incomeSources: kept(a.incomeSources), expenseLines: kept(a.expenseLines), liabilities: kept(a.liabilities) } },
    {
      ...to,
      finances: {
        ...b,
        assets: [...b.assets, received],
        incomeSources: [...b.incomeSources, ...moved(a.incomeSources)],
        expenseLines: [...b.expenseLines, ...moved(a.expenseLines)],
        liabilities: [...b.liabilities, ...moved(a.liabilities)],
      },
    },
  ]
}

/** Both players as they would be after the trade: first the one offering, then the one asked. */
export function afterTrade(from: PlayerState, to: PlayerState, offer: TradeOffer, turn: number): [PlayerState, PlayerState] {
  let a = addCash(from, -offer.cash)
  let b = addCash(to, offer.cash)
  for (const id of offer.give) [a, b] = moveAsset(a, b, id, turn)
  for (const id of offer.get) [b, a] = moveAsset(b, a, id, turn)
  return [a, b]
}

/** Why this trade can't go ahead, in words for the player offering it. Null when it can. */
export function tradeProblem(game: GameState, offer: TradeOffer): string | null {
  const from = game.players[game.currentPlayerIndex]
  const to = game.players.find((p) => p.id === offer.to)
  if (!to || to.id === from.id || to.out || from.boardTrack !== 'rat_race' || to.boardTrack !== 'rat_race') return 'You can’t trade with them now.'
  if (!Number.isSafeInteger(offer.cash)) return 'Cash must be a whole number.'
  if (new Set(offer.give).size !== offer.give.length || new Set(offer.get).size !== offer.get.length
    || !owns(from, offer.give) || !owns(to, offer.get)) return 'Something in this trade has changed hands.'
  if (offer.give.length + offer.get.length === 0) return 'Choose at least one asset to trade.'
  if (offer.give.length === 0 && offer.cash <= 0) return `Offer ${to.name} something in return.`
  if (offer.get.length === 0 && offer.cash >= 0) return `Ask ${to.name} for something in return.`
  if (offer.cash > 0 && offer.cash > from.finances.cashBalance) return `You have ${formatCurrency(from.finances.cashBalance)} in cash.`
  if (offer.cash < 0 && -offer.cash > to.finances.cashBalance) return `${to.name} has ${formatCurrency(to.finances.cashBalance)} in cash.`
  const after = afterTrade(from, to, offer, game.turn)
  if (!checkBankruptcy(from.finances) && checkBankruptcy(after[0].finances)) return 'This trade would bankrupt you.'
  if (!checkBankruptcy(to.finances) && checkBankruptcy(after[1].finances)) return `This trade would bankrupt ${to.name}.`
  return null
}

/** What each side hands over, as words: "Vending Route and $500". */
export function tradeSides(game: GameState, offer: TradeOffer & { from: string }): { given: string; gotten: string } {
  const names = (playerId: string, ids: string[]) =>
    ids.map((id) => game.players.find((p) => p.id === playerId)?.finances.assets.find((a) => a.id === id)?.name ?? 'an asset')
  const list = (items: string[]) => items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`
  return {
    given: list([...names(offer.from, offer.give), ...(offer.cash > 0 ? [formatCurrency(offer.cash)] : [])]),
    gotten: list([...names(offer.to, offer.get), ...(offer.cash < 0 ? [formatCurrency(-offer.cash)] : [])]),
  }
}
