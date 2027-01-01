import { create } from 'zustand'
import { subscribeWithSelector } from 'zustand/middleware'
import type { GameState, PlayerState, TradeOffer, Asset, Card, CardType, ComputerLevel, BoardSpace, NECSTAnswers, TurnEvent, MarketEvent, PlayerHistoryPoint, TurnLogEntry, VentureStep } from '../domain/entities/types'
import { ALL_BOARD_SPACES } from '../domain/data/boardSpaces'
import { DREAMS, FAST_TRACK_BUSINESSES } from '../domain/data/fastTrack'
import { buildDecks, drawCard } from '../domain/services/cardService'
import { initDice, rollDice, diceCountFor, diceTotal } from '../domain/services/diceService'
import { makeDefaultAnchors, evaluateAnchors } from '../domain/rules/anchorRules'
import { evaluateQuadrant } from '../domain/rules/quadrantRules'
import {
  applyCardEffect,
  computeSummary,
  buyoutIncome,
  takeBankLoan,
  maxBankLoan,
  checkBankruptcy,
  dealFinancing,
  payOffLiability,
  sellAsset,
  scaleDoodadToPlayer,
} from '../domain/services/financialCalc'
import { evaluateWinConditions, canEnterFastTrack, countTrappedTurn, BANKRUPT_REASON } from '../domain/rules/winRules'
import { canBeRescued, openEnvelopes, rescueLoan, rescueSales, sellToBank } from '../domain/rules/bankruptcy'
import { OFFERS_PER_TURN, afterTrade, tradePartners, tradeProblem, tradeSides } from '../domain/rules/trading'
import { dealVenture, judgeVenture, misreadNotes, ventureLoss } from '../domain/rules/necstTest'
import { takeVentureStep, ventureOpen } from '../domain/rules/ownVenture'
import { isProductocracy, applyProductocracyBonus } from '../domain/rules/productocracy'
import { allocatePayday, distributeProfit, currentQuarter } from '../domain/rules/profitFirst'
import type { StartingProfile } from '../domain/data/startingProfiles'
import { TIME_BASE, TIME_CAPACITY, DOODAD_NEGOTIATE_COST } from '../domain/services/timeService'
import { SOCIAL_BASE, SOCIAL_CAP, CHARITY_SOCIAL_GAIN, NECST_DISCOUNT_COST, DREAM_NEUTRALIZE_COST, clampSocial } from '../domain/services/socialService'
import { formatCurrency } from '../utils/currency'
import { saveGame } from '../utils/persistence'
import { useTutorialStore } from './tutorialStore'

// Forces the result of the next ROLL_DICE (consumed once). Set by the tutorial
// to script deterministic landings, or by dev shortcuts.
let _forcedDice: number[] | null = null

/** Actions a player takes on their own turn. In an online room these go through the gate. */
export const TURN_ACTIONS = [
  'dispatch', 'negotiateDoodad', 'rollDiceWith', 'resolveCard', 'resolveNECST', 'chooseDeal',
  'acceptCharity', 'declineCharity', 'sellMarketAsset', 'passMarket', 'buyPending',
  'neutralizeDreamMarker', 'skipPending', 'takeLoan', 'payOffDebt', 'moveToFastTrack', 'borrowAndBuy',
  'takeRescueLoan', 'sellToBank', 'giveUp', 'offerTrade', 'answerTrade', 'withdrawTrade', 'ventureStep',
] as const
export type TurnAction = (typeof TURN_ACTIONS)[number]
const DEBUG_ACTIONS = ['debugSetDice', 'debugGiveMoney', 'debugForceTrack'] as const

/** Decides whether an action runs here. Returns false when it is someone else's turn, or was sent to the host. */
export type ActionGate = (name: TurnAction | (typeof DEBUG_ACTIONS)[number], args: unknown[]) => boolean
let _gate: ActionGate | null = null

/** Installed while an online room is open; null means everyone shares this device. */
export function setActionGate(gate: ActionGate | null) {
  _gate = gate
}

/** Run an action the host has already checked, past the gate. */
export function runUngated(run: () => void) {
  const gate = _gate
  _gate = () => true
  try { run() } finally { _gate = gate }
}

function gated(store: GameStore): GameStore {
  const wrapped = { ...store } as unknown as Record<string, (...args: unknown[]) => void>
  for (const name of [...TURN_ACTIONS, ...DEBUG_ACTIONS]) {
    const run = wrapped[name]
    wrapped[name] = (...args) => { if (!_gate || _gate(name, args)) run(...args) }
  }
  return wrapped as unknown as GameStore
}

/** Online rooms and the tutorial never replace the game saved on this device. */
function autosave(game: GameState) {
  if (!_gate && !useTutorialStore.getState().active) saveGame(game)
}

interface GameStore {
  game: GameState | null
  initGame: (players: Array<{ name: string; color: string; profile: StartingProfile; dreamId?: string | null; computer?: ComputerLevel }>, seed?: number) => void
  dispatch: (event: TurnEvent) => void
  /** Spend 2 time units to halve the active Doodad's expense. One use per card. */
  negotiateDoodad: () => void
  /** Fast Track Charity perk: roll a chosen number of dice (1–3). */
  rollDiceWith: (count: number) => void
  resolveCard: (card: Card, accepted: boolean) => void
  resolveNECST: (answers: NECSTAnswers, useSocialDiscount?: boolean) => void
  // Rulebook interactions:
  chooseDeal: (size: 'small' | 'big') => void
  acceptCharity: () => void
  declineCharity: () => void
  sellMarketAsset: (assetId: string) => void
  passMarket: () => void
  buyPending: () => void
  neutralizeDreamMarker: () => void
  skipPending: () => void
  takeLoan: (amount: number) => void
  payOffDebt: (liabilityId: string, units?: number) => void
  moveToFastTrack: () => void
  /** Borrow the shortfall and purchase a deal card atomically — logged as one event.
   *  Cards that need the NECST test are refused: they borrow in resolveNECST, on a pass. */
  borrowAndBuy: (card: Card) => void
  /** About to go bankrupt: borrow enough to get back to zero. */
  takeRescueLoan: () => void
  /** About to go bankrupt: hand the bank an asset for half its down payment. */
  sellToBank: (assetId: string) => void
  /** About to go bankrupt: accept it. */
  giveUp: () => void
  /** Offer another player a trade. Play waits for their answer. */
  offerTrade: (offer: TradeOffer) => void
  /** The player asked says yes or no. `why` is a computer's reason for saying no. */
  answerTrade: (accepted: boolean, why?: string) => void
  withdrawTrade: () => void
  /** Work on a venture of your own: one step a turn. */
  ventureStep: (step: VentureStep) => void
  /** Move on without playing the current player's turn. */
  skipTurn: () => void
  /** Take a player out of the game; the others play on. */
  removePlayer: (playerId: string) => void
  resetGame: () => void
  /** Save the game as it stands, even mid-turn, and close it. */
  leaveGame: () => void
  /** Force the result of the next dice roll (consumed once). Used by the tutorial. */
  forceNextDice: (values: number[]) => void
  // Dev-only debug actions (no-op in production builds):
  debugSetDice: (values: number[]) => void
  debugGiveMoney: (amount: number) => void
  debugForceTrack: (track: 'rat_race' | 'fast_track') => void
}

function borrowBuyEntry(game: GameState, player: PlayerState, card: Card, downPayment: number, borrowAmount: number): TurnLogEntry {
  return {
    id: `log_${game.turn}_borrow_buy`,
    turn: game.turn,
    round: game.round,
    playerId: player.id,
    playerName: player.name,
    kind: 'purchase',
    cashDelta: -downPayment,
    text: `T${game.turn} ${player.name} borrowed ${formatCurrency(borrowAmount)} and bought ${card.title}`,
  }
}

function makePlayer(
  id: string,
  name: string,
  color: string,
  profile: StartingProfile,
  dreamId: string | null = null,
  computer?: ComputerLevel,
): PlayerState {
  // Rulebook setup: starting cash = Monthly Cash Flow + Savings.
  const startingCash = computeSummary(profile.finances).monthlyCashFlow + profile.savings
  return {
    id,
    name,
    color,
    isHuman: !computer,
    computer,
    profession: profile.label,
    quadrant: profile.quadrant,
    boardTrack: 'rat_race',
    boardPosition: 0,
    finances: { ...profile.finances, cashBalance: startingCash },
    anchors: makeDefaultAnchors(),
    turnsStuckInRatRace: 0,
    positiveCashFlowTurns: 0,
    bankruptcyCount: 0,
    handCards: [],
    roundsPlayed: 0,
    lastProfitQuarter: 0,
    extraDiceTurns: 0,
    fastTrackDiceChoice: false,
    skipTurns: 0,
    dreamId,
    cashflowDayIncome: 0,
    cashflowDayGoal: 0,
    businessesOwned: [],
    dreamsOwned: [],
    freeTimeUnits: TIME_BASE[profile.quadrant],
    timeCapacity: TIME_CAPACITY[profile.quadrant],
    socialCapital: SOCIAL_BASE[profile.quadrant],
    socialCapitalCap: SOCIAL_CAP[profile.quadrant],
  }
}

function fresh(state: GameState): GameState {
  return { ...state, updatedAt: new Date().toISOString() }
}

const LOG_CAP = 200
const HISTORY_CAP = 300

function appendLog(state: GameState, entry: TurnLogEntry): GameState {
  const log = [...state.turnLog, entry]
  return { ...state, turnLog: log.length > LOG_CAP ? log.slice(-LOG_CAP) : log }
}

function appendHistory(state: GameState, playerId: string, point: PlayerHistoryPoint): GameState {
  const existing = state.history[playerId] ?? []
  const updated = [...existing, point]
  return {
    ...state,
    history: {
      ...state.history,
      [playerId]: updated.length > HISTORY_CAP ? updated.slice(-HISTORY_CAP) : updated,
    },
  }
}

function setPlayer(state: GameState, idx: number, player: PlayerState): GameState {
  return { ...state, players: state.players.map((p, i) => (i === idx ? player : p)) }
}

/** Hand the turn to the next player still in the game. */
function nextTurn(state: GameState): GameState {
  const from = state.currentPlayerIndex
  const count = state.players.length
  let next = (from + 1) % count
  while (state.players[next].out && next !== from) next = (next + 1) % count
  return fresh({
    ...state,
    currentPlayerIndex: next,
    currentTurnPhase: 'idle',
    round: next <= from ? state.round + 1 : state.round,
    turn: state.turn + 1,
    lastDiceRoll: null,
    activeCard: null,
    pendingPurchase: null,
    marketOffer: null,
    doodadNegotiated: false,
    trade: null,
    offersMade: 0,
  })
}

/** Put an offer away and go back to where the turn was. */
function closeTrade(state: GameState): GameState {
  return state.trade ? { ...state, currentTurnPhase: state.trade.resume, trade: null } : state
}

/** Take a player out. If only one is left at a shared table, that player wins. With only computers left, the game is over. */
function dropPlayer(before: GameState, playerId: string, why: string): GameState {
  const state = before.trade && [before.trade.from, before.trade.to].includes(playerId) ? closeTrade(before) : before
  const idx = state.players.findIndex((p) => p.id === playerId)
  const player = state.players[idx]
  const dropped = appendLog(setPlayer(state, idx, { ...player, out: true, outTurn: state.turn, outReason: why }), {
    id: `log_${state.turn}_out_${playerId}`,
    turn: state.turn,
    round: state.round,
    playerId,
    playerName: player.name,
    kind: 'note',
    text: `${player.name} is out of the game. ${why}`,
  })
  const left = dropped.players.filter((p) => !p.out)
  if (left.length === 1) return fresh({ ...dropped, status: 'completed_win', winnerId: left[0].id, currentTurnPhase: 'idle' })
  if (!left.some((p) => p.isHuman)) return fresh({ ...dropped, status: 'completed_fail', failureReason: why, currentTurnPhase: 'idle' })
  return dropped
}

/** Move to the end-of-turn check, clearing any open prompts. */
function endCheck(state: GameState): GameState {
  return { ...state, currentTurnPhase: 'end_check', activeCard: null, pendingPurchase: null, marketOffer: null, doodadNegotiated: false }
}

/** A line in the turn log about the current player's money. */
function moneyNote(state: GameState, what: string, cashDelta: number, text: string): GameState {
  const player = state.players[state.currentPlayerIndex]
  return appendLog(state, {
    id: `log_${state.turn}_${what}`,
    turn: state.turn,
    round: state.round,
    playerId: player.id,
    playerName: player.name,
    kind: 'note',
    cashDelta,
    text: `${player.name} ${text}`,
  })
}

/** The current player is bankrupt: out of a shared game, or the end of a solo one. */
function goBankrupt(state: GameState): GameState {
  if (state.players.length === 1) {
    return fresh({ ...state, status: 'completed_fail', failureReason: BANKRUPT_REASON, currentTurnPhase: 'idle' })
  }
  const dropped = dropPlayer(state, state.players[state.currentPlayerIndex].id, BANKRUPT_REASON)
  return dropped.status === 'in_progress' ? nextTurn(dropped) : dropped
}

function eventCard(title: string, description: string): Card {
  return { id: `evt_${title}`, type: 'event', title, description, effects: [] }
}

/** What a Market card pays for one asset. */
function offerFor(asset: Asset, ev: MarketEvent): number {
  if (ev.priceMultiple) return Math.round(asset.purchasePrice * ev.priceMultiple)
  if (ev.pricePerShare && asset.shares) return asset.shares * ev.pricePerShare
  return ev.salePrice ?? 0
}

/** Assets on the player matching a Market card's sell offer. */
function matchingSellable(player: PlayerState, ev: MarketEvent) {
  return player.finances.assets
    .filter((a) => (ev.assetName ? a.name === ev.assetName : ev.assetClass ? a.assetClass === ev.assetClass : false))
    .map((a) => ({ assetId: a.id, assetName: a.name, salePrice: offerFor(a, ev) }))
}

function businessTaken(state: GameState, spaceId: string): boolean {
  return state.players.some((p) => p.businessesOwned.includes(spaceId))
}

/** Promote the current player onto the Fast Track with their buyout income. */
function enterFastTrack(state: GameState, idx: number): PlayerState {
  const player = state.players[idx]
  const dayIncome = buyoutIncome(player.finances)
  return {
    ...player,
    boardTrack: 'fast_track',
    boardPosition: 0,
    cashflowDayIncome: dayIncome,
    cashflowDayGoal: dayIncome + 50000,
  }
}

/** Apply movement, collecting Pay Check / CASHFLOW Day income for every tile passed. */
function applyMovement(state: GameState, idx: number): { player: PlayerState; landed: BoardSpace } {
  const player = state.players[idx]
  const steps = diceTotal(state.lastDiceRoll ?? [0])
  const spaces = state.boardSpaces.filter((s) => s.track === player.boardTrack)
  const len = spaces.length
  const onRatRace = player.boardTrack === 'rat_race'
  const payAmount = onRatRace ? computeSummary(player.finances).monthlyCashFlow : player.cashflowDayIncome

  // Sum the paydays passed, then settle once. On the Rat Race the income is run
  // through Profit First allocation (skim Profit/Tax first); on the Fast Track —
  // the "won" state — it lands straight in spendable cash.
  let paydayTotal = 0
  for (let k = 1; k <= steps; k++) {
    const tile = spaces[(player.boardPosition + k) % len]
    if (tile.type === 'payday' || tile.type === 'cashflow_day') paydayTotal += payAmount
  }
  const finances = onRatRace
    ? allocatePayday(player.finances, paydayTotal)
    : { ...player.finances, cashBalance: player.finances.cashBalance + paydayTotal }
  const newPos = (player.boardPosition + steps) % len
  return {
    player: { ...player, boardPosition: newPos, finances },
    landed: spaces[newPos],
  }
}

/** Decide what happens when the current player lands on `space`. */
function routeLanding(state: GameState, space: BoardSpace): GameState {
  const idx = state.currentPlayerIndex
  const player = state.players[idx]
  const drawFrom = (type: CardType) => {
    const { card, deck } = drawCard(state.drawDecks[type] ?? [], state.discardPiles[type] ?? [])
    return { card, decks: { ...state.drawDecks, [type]: deck } }
  }
  const addToDiscard = (s: GameState, card: Card): GameState => {
    if (card.type === 'event') return s
    const pile = s.discardPiles[card.type] ?? []
    return { ...s, discardPiles: { ...s.discardPiles, [card.type]: [...pile, card] } }
  }

  switch (space.type) {
    case 'payday':
    case 'cashflow_day':
      return endCheck(state) // income already collected during movement

    case 'opportunity':
      return { ...state, currentTurnPhase: 'choose_deal' }

    case 'charity':
      return { ...state, currentTurnPhase: 'charity_prompt' }

    case 'doodad': {
      const { card, decks } = drawFrom('doodad')
      if (!card) return endCheck({ ...state, drawDecks: decks })
      const scaled = scaleDoodadToPlayer(card, player)
      return { ...state, activeCard: scaled, currentTurnPhase: 'action', drawDecks: decks }
    }

    case 'market': {
      const { card, decks } = drawFrom('market')
      if (!card) return endCheck({ ...state, drawDecks: decks })
      const next = { ...state, drawDecks: decks }
      if (card.marketEvent) {
        const offer = matchingSellable(player, card.marketEvent)
        if (offer.length > 0) {
          return { ...next, activeCard: card, marketOffer: offer, currentTurnPhase: 'market_prompt' }
        }
      }
      return { ...next, activeCard: card, currentTurnPhase: 'action' }
    }

    case 'card_draw': {
      const type = space.cardDeckFilter?.[0] ?? 'decision_temptation'
      const { card, decks } = drawFrom(type)
      if (!card) return endCheck({ ...state, drawDecks: decks })
      return { ...state, activeCard: dealVenture(card, state.rngSeed, state.turn), currentTurnPhase: 'action', drawDecks: decks }
    }

    case 'baby': {
      const updated = applyCardEffect(player, { type: 'add_child' }, state.turn)
      const at = updated.finances.numberOfChildren
      const msg = at > player.finances.numberOfChildren
        ? `A new arrival! You now have ${at} ${at === 1 ? 'child' : 'children'} — a per-child expense of ${formatCurrency(updated.finances.perChildExpense)}/mo is added.`
        : 'Your family is already at the limit of 3 children — no change.'
      return { ...setPlayer(state, idx, updated), activeCard: eventCard('Baby!', msg), currentTurnPhase: 'action' }
    }

    case 'downsized': {
      const expenses = computeSummary(player.finances).totalMonthlyExpenses
      const updated: PlayerState = {
        ...player,
        finances: { ...player.finances, cashBalance: player.finances.cashBalance - expenses },
        skipTurns: 2,
        extraDiceTurns: 0, // ends the Charity effect
      }
      const msg = `You temporarily lost your job. Pay your total expenses (${formatCurrency(expenses)}) and lose 2 turns.`
      return { ...setPlayer(state, idx, updated), activeCard: eventCard('Downsized!', msg), currentTurnPhase: 'action' }
    }

    case 'fast_track_entry':
      return canEnterFastTrack(player) ? endCheck(setPlayer(state, idx, enterFastTrack(state, idx))) : endCheck(state)

    case 'business_investment': {
      if (businessTaken(state, space.id)) return endCheck(state)
      const biz = FAST_TRACK_BUSINESSES.find((b) => b.id === space.businessId)
      if (!biz) return endCheck(state)
      return {
        ...state,
        pendingPurchase: { kind: 'business', spaceId: space.id, label: biz.label, cost: biz.downPayment, cashFlow: biz.cashFlow },
        currentTurnPhase: 'action',
      }
    }

    case 'dream': {
      const dream = DREAMS.find((d) => d.id === space.dreamId)
      if (!dream || !space.dreamId) return endCheck(state)
      const dreamId = space.dreamId
      const chosenByOther = state.players.some((p, i) => i !== idx && p.dreamId === dreamId)
      const mine = player.dreamId === dreamId

      // Landing on another player's chosen Dream: place a marker, raising their cost by 100%.
      if (chosenByOther && !mine) {
        const markers = { ...state.dreamMarkers, [dreamId]: (state.dreamMarkers[dreamId] ?? 0) + 1 }
        const owner = state.players.find((p) => p.dreamId === dreamId)
        return {
          ...state,
          dreamMarkers: markers,
          activeCard: eventCard(
            dream.label,
            `You landed on ${owner?.name ?? 'another player'}'s Dream and left a marker — their cost to buy it rises by ${formatCurrency(dream.cost)}.`,
          ),
          currentTurnPhase: 'action',
        }
      }

      // Your own (or an unchosen) Dream: buyable, at base cost × (1 + markers left by others).
      const cost = dream.cost * (1 + (state.dreamMarkers[dreamId] ?? 0))
      return {
        ...state,
        pendingPurchase: { kind: 'dream', spaceId: space.id, label: dream.label, cost, cashFlow: 0 },
        currentTurnPhase: 'action',
      }
    }

    case 'tax_audit':
    case 'lawsuit': {
      const loss = Math.floor(player.finances.cashBalance / 2)
      const updated = { ...player, finances: { ...player.finances, cashBalance: player.finances.cashBalance - loss } }
      const title = space.type === 'tax_audit' ? 'Tax Audit' : 'Lawsuit'
      return { ...setPlayer(state, idx, updated), activeCard: eventCard(title, `You lose half your cash on hand: ${formatCurrency(loss)}.`), currentTurnPhase: 'action' }
    }

    case 'divorce': {
      const loss = player.finances.cashBalance
      const updated = { ...player, finances: { ...player.finances, cashBalance: 0 } }
      return { ...setPlayer(state, idx, updated), activeCard: eventCard('Divorce', `You lose all your cash on hand: ${formatCurrency(loss)}.`), currentTurnPhase: 'action' }
    }

    default:
      return endCheck(state)
  }
}

export const useGameStore = create<GameStore>()(
  subscribeWithSelector((set, get) => gated({
    game: null,

    initGame: (players, seed = 12345) => {
      initDice(seed)
      const decks = buildDecks(seed)
      const game: GameState = {
        id: `game_${seed}`,
        status: 'in_progress',
        players: players.map((p, i) => makePlayer(`p${i}`, p.name, p.color, p.profile, p.dreamId ?? null, p.computer)),
        currentPlayerIndex: 0,
        currentTurnPhase: 'idle',
        round: 1,
        turn: 1,
        boardSpaces: ALL_BOARD_SPACES,
        drawDecks: decks,
        discardPiles: {},
        activeCard: null,
        activeNECSTAnswers: null,
        pendingPurchase: null,
        marketOffer: null,
        dreamMarkers: {},
        lastDiceRoll: null,
        doodadNegotiated: false,
        winnerId: null,
        failureReason: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        rngSeed: seed,
        history: {},
        turnLog: [],
      }
      set({ game })
    },

    dispatch: (event) => {
      const { game } = get()
      if (!game || game.status !== 'in_progress') return
      const idx = game.currentPlayerIndex
      const player = game.players[idx]

      if (event.type === 'ROLL_DICE' && game.currentTurnPhase === 'idle') {
        // Skip a turn (Downsized / Bankruptcy / lose-turn cards) without rolling.
        if (player.skipTurns > 0) {
          let skipped = setPlayer(game, idx, { ...player, skipTurns: player.skipTurns - 1 })
          skipped = appendLog(skipped, {
            id: `log_${game.turn}_skip`,
            turn: game.turn,
            round: game.round,
            playerId: player.id,
            playerName: player.name,
            kind: 'note',
            text: `${player.name} skipped their turn (${player.skipTurns - 1} remaining)`,
          })
          set({ game: nextTurn(skipped) })
          return
        }
        const roll = _forcedDice ?? rollDice(diceCountFor(player))
        _forcedDice = null
        set({ game: fresh({ ...game, currentTurnPhase: 'rolling', lastDiceRoll: roll }) })
        return
      }

      if (event.type === 'MOVE_COMPLETE' && game.currentTurnPhase === 'rolling') {
        const cashBefore = player.finances.cashBalance
        const fromPos = player.boardPosition
        const { player: moved, landed } = applyMovement(game, idx)
        const cashDelta = moved.finances.cashBalance - cashBefore
        const roll = diceTotal(game.lastDiceRoll ?? [0])
        const afterMove = setPlayer(game, idx, moved)
        let next = routeLanding(afterMove, landed)
        next = appendLog(next, {
          id: `log_${game.turn}_land`,
          turn: game.turn,
          round: game.round,
          playerId: player.id,
          playerName: player.name,
          kind: 'landing',
          spaceId: landed.id,
          fromPos,
          toPos: moved.boardPosition,
          roll,
          cashDelta,
          text: `${player.name} rolled ${roll} → ${landed.label} (pos ${moved.boardPosition})${cashDelta !== 0 ? ` · ${cashDelta > 0 ? '+' : ''}${formatCurrency(cashDelta)}` : ''}`,
        })
        set({ game: fresh(next) })
        return
      }

      if (event.type === 'CARD_RESOLVED' && game.currentTurnPhase === 'action') {
        set({ game: fresh(endCheck(game)) })
        return
      }

      if (event.type === 'END_TURN' && game.currentTurnPhase === 'end_check') {
        let state = { ...game }
        // Before a bankruptcy counts: open the sealed envelopes, then offer a loan or a sale.
        // This comes first so that a turn paused here is only counted once.
        if (checkBankruptcy(player.finances)) {
          const finances = openEnvelopes(player.finances)
          const used = finances.cashBalance - player.finances.cashBalance
          if (used > 0) {
            state = moneyNote(setPlayer(state, idx, { ...player, finances }), 'envelopes', used, `used ${formatCurrency(used)} of sealed savings to cover what they owed`)
          }
          if (checkBankruptcy(finances) && canBeRescued(state.players[idx])) {
            set({ game: fresh({ ...state, currentTurnPhase: 'rescue' }) })
            return
          }
        }
        // Evaluate anchors + ESBI quadrant (custom layer) for the player who just acted.
        let acted = evaluateAnchors(state.players[idx], state.turn)
        const prevQuadrant = acted.quadrant
        acted = countTrappedTurn(evaluateQuadrant(acted))
        // Quadrant advance: reset time to the new quadrant's base (systems = more freedom).
        if (acted.quadrant !== prevQuadrant) {
          // Network widens with the quadrant: raise the cap, keep banked SC (clamped).
          const socialCapitalCap = SOCIAL_CAP[acted.quadrant]
          acted = {
            ...acted,
            // Hours tied up in a venture stay tied up.
            freeTimeUnits: Math.max(0, TIME_BASE[acted.quadrant] - (acted.venture?.hoursHeld ?? 0)),
            timeCapacity: TIME_CAPACITY[acted.quadrant],
            socialCapitalCap,
            socialCapital: clampSocial(acted.socialCapital, socialCapitalCap),
          }
        }
        // Charity's extra die counts down each Rat Race turn.
        if (acted.extraDiceTurns > 0 && acted.boardTrack === 'rat_race') {
          acted = { ...acted, extraDiceTurns: acted.extraDiceTurns - 1 }
        }
        // Profit First: on this player's first turn of a new quarter, distribute
        // half the sealed Profit account to them as a felt, spendable reward.
        let profitWindfall = 0
        const quarter = currentQuarter(state.round)
        if (acted.boardTrack === 'rat_race' && (acted.lastProfitQuarter ?? 0) < quarter) {
          const dist = distributeProfit(acted, quarter)
          acted = dist.player
          profitWindfall = dist.windfall
        }
        // Stamped here because both a card and the player's own choice can lead onto the Fast Track.
        if (acted.boardTrack === 'fast_track') acted = { ...acted, fastTrackTurn: acted.fastTrackTurn ?? state.turn }
        state = setPlayer(state, idx, acted)
        if (profitWindfall > 0) {
          state = appendLog(state, {
            id: `log_${state.turn}_profit`,
            turn: state.turn,
            round: state.round,
            playerId: acted.id,
            playerName: acted.name,
            kind: 'income',
            cashDelta: profitWindfall,
            text: `${acted.name} took a quarterly Profit distribution · +${formatCurrency(profitWindfall)}`,
          })
        }

        const snap = computeSummary(acted.finances)
        const histPoint: PlayerHistoryPoint = {
          turn: state.turn,
          netWorth: snap.netWorth,
          passiveIncome: snap.totalPassiveIncome,
          totalIncome: snap.totalMonthlyIncome,
          totalExpenses: snap.totalMonthlyExpenses,
          cashFlow: snap.monthlyCashFlow,
          cashBalance: acted.finances.cashBalance,
        }
        state = appendHistory(state, acted.id, histPoint)

        let result = evaluateWinConditions(state)
        // At a shared table a bankrupt player drops out and the others play on.
        while (result.status === 'fail' && state.players.length > 1) {
          state = dropPlayer(state, result.loserId, result.reason)
          if (state.status !== 'in_progress') { set({ game: state }); autosave(state); return }
          result = evaluateWinConditions(state)
        }
        if (result.status === 'win') {
          const done = fresh({ ...state, status: 'completed_win', winnerId: result.winnerId, currentTurnPhase: 'idle' })
          set({ game: done }); autosave(done); return
        }
        if (result.status === 'fail') {
          const done = fresh({ ...state, status: 'completed_fail', failureReason: result.reason, currentTurnPhase: 'idle' })
          set({ game: done }); autosave(done); return
        }

        const advanced = nextTurn(state)
        set({ game: advanced }); autosave(advanced)
        return
      }
    },

    rollDiceWith: (count) => {
      const { game } = get()
      if (!game || game.status !== 'in_progress' || game.currentTurnPhase !== 'idle') return
      const player = game.players[game.currentPlayerIndex]
      if (player.skipTurns > 0) return // skip is handled by ROLL_DICE
      const n = Math.max(1, Math.min(3, Math.round(count)))
      set({ game: fresh({ ...game, currentTurnPhase: 'rolling', lastDiceRoll: rollDice(n) }) })
    },

    resolveCard: (card, accepted) => {
      const { game } = get()
      if (!game || !game.activeCard) return
      const idx = game.currentPlayerIndex
      let state = { ...game }

      if (card.type !== 'event') {
        const pile = state.discardPiles[card.type] ?? []
        state = { ...state, discardPiles: { ...state.discardPiles, [card.type]: [...pile, card] } }
      }

      const effects = accepted ? card.effects : card.choice?.declineEffects ?? []
      if (effects.length > 0) {
        let player = state.players[idx]
        for (const effect of effects) {
          if (effect.type === 'necst_gate') continue // resolved via the NECST modal
          player = applyCardEffect(player, effect, state.turn)
        }
        state = setPlayer(state, idx, player)
      }
      set({ game: fresh(endCheck(state)) })
    },

    resolveNECST: (answers, useSocialDiscount = false) => {
      const { game } = get()
      if (!game || !game.activeCard?.requiresNECST) return
      const idx = game.currentPlayerIndex
      const card = game.activeCard
      const discardedPiles = card.type !== 'event'
        ? { ...game.discardPiles, [card.type]: [...(game.discardPiles[card.type] ?? []), card] }
        : game.discardPiles
      const baseThreshold = card.necstPassThreshold ?? 3

      let player = game.players[idx]
      // Social Capital sink: spend SC to have an advisor vouch — lowers the bar by 1.
      const discountApplies = useSocialDiscount && baseThreshold > 1 && player.socialCapital >= NECST_DISCOUNT_COST
      const threshold = discountApplies ? baseThreshold - 1 : baseThreshold
      const { outcome, held, misread } = judgeVenture(card, answers, threshold)
      const passed = outcome === 'works'
      // Nobody calls in a favor for a venture they turn down.
      if (discountApplies && outcome !== 'turned_down') {
        player = applyCardEffect(player, { type: 'spend_social', amount: NECST_DISCOUNT_COST }, game.turn)
      }

      // Productocracy: a perfect (all-5) CENTS pass on a productocracy card yields a
      // self-selling asset with boosted passive income. The discount can't buy this —
      // it requires genuinely clearing all five commandments.
      const perfect = card.productocracy === true && passed && isProductocracy(card.necstTruth ?? answers)

      // Short on cash: the bank lends the rest, but only once the venture has passed.
      const { downPayment, borrowAmount } = dealFinancing(player, card)
      const borrows = passed && borrowAmount > 0
      if (borrows) player = takeBankLoan(player, borrowAmount)

      for (const effect of outcome === 'turned_down' ? [] : card.effects) {
        if (effect.type === 'necst_gate') {
          const branch = passed
            ? applyProductocracyBonus(effect.onPass, perfect)
            : effect.onFail
          for (const e of branch) {
            player = applyCardEffect(player, e, game.turn)
          }
        } else if (passed) {
          // Cards that list a plain purchase behind the test only get it by passing.
          player = applyCardEffect(player, effect, game.turn)
        }
      }
      let state = setPlayer({ ...game, discardPiles: discardedPiles }, idx, player)
      if (borrows) state = appendLog(state, borrowBuyEntry(game, player, card, downPayment, borrowAmount))
      const [title, description] =
        outcome === 'works' ? ['The venture works', `${held} of 5 criteria held.${perfect ? ' It sells itself, so it earns half as much again.' : ''}`]
          : outcome === 'fails' ? ['The venture fails', `Only ${held} of 5 criteria held, and it needed ${threshold}. You lose ${formatCurrency(ventureLoss(card))}.`]
            : ['You turned it down', held >= threshold ? `It would have worked: ${held} of 5 criteria held.` : `Good call. Only ${held} of 5 criteria held, and it needed ${threshold}.`]
      const result: Card = {
        ...eventCard(title, description),
        notes: misread.length > 0 ? misreadNotes(card, misread) : ['You read all five correctly.'],
      }
      set({ game: fresh({ ...endCheck(state), activeCard: result, currentTurnPhase: 'action', activeNECSTAnswers: answers }) })
    },

    chooseDeal: (size) => {
      const { game } = get()
      if (!game || game.currentTurnPhase !== 'choose_deal') return
      const type: CardType = size === 'small' ? 'small_deal' : 'big_deal'
      const { card, deck } = drawCard(game.drawDecks[type] ?? [], game.discardPiles[type] ?? [])
      if (!card) {
        set({ game: fresh(endCheck({ ...game, drawDecks: { ...game.drawDecks, [type]: deck } })) })
        return
      }
      set({ game: fresh({ ...game, activeCard: dealVenture(card, game.rngSeed, game.turn), currentTurnPhase: 'action', drawDecks: { ...game.drawDecks, [type]: deck } }) })
    },

    acceptCharity: () => {
      const { game } = get()
      if (!game || game.currentTurnPhase !== 'charity_prompt') return
      const idx = game.currentPlayerIndex
      const player = game.players[idx]
      const tithe = Math.round(computeSummary(player.finances).totalMonthlyIncome * 0.1)
      const updated: PlayerState = {
        ...player,
        finances: { ...player.finances, cashBalance: player.finances.cashBalance - tithe },
        extraDiceTurns: player.boardTrack === 'rat_race' ? 3 : player.extraDiceTurns,
        fastTrackDiceChoice: player.boardTrack === 'fast_track' ? true : player.fastTrackDiceChoice,
        // Generosity also builds the network — Charity earns Social Capital.
        socialCapital: clampSocial(player.socialCapital + CHARITY_SOCIAL_GAIN, player.socialCapitalCap),
      }
      set({ game: fresh(endCheck(setPlayer(game, idx, updated))) })
    },

    declineCharity: () => {
      const { game } = get()
      if (!game || game.currentTurnPhase !== 'charity_prompt') return
      set({ game: fresh(endCheck(game)) })
    },

    sellMarketAsset: (assetId) => {
      const { game } = get()
      if (!game || !game.marketOffer) return
      const idx = game.currentPlayerIndex
      const offer = game.marketOffer.find((o) => o.assetId === assetId)
      if (!offer) return
      const card = game.activeCard
      let state = game
      if (card && card.type !== 'event') {
        const pile = state.discardPiles[card.type] ?? []
        state = { ...state, discardPiles: { ...state.discardPiles, [card.type]: [...pile, card] } }
      }
      const updated = sellAsset(state.players[idx], assetId, offer.salePrice)
      set({ game: fresh(endCheck(setPlayer(state, idx, updated))) })
    },

    passMarket: () => {
      const { game } = get()
      if (!game) return
      const card = game.activeCard
      let state = game
      if (card && card.type !== 'event') {
        const pile = state.discardPiles[card.type] ?? []
        state = { ...state, discardPiles: { ...state.discardPiles, [card.type]: [...pile, card] } }
      }
      set({ game: fresh(endCheck(state)) })
    },

    buyPending: () => {
      const { game } = get()
      if (!game || !game.pendingPurchase) return
      const idx = game.currentPlayerIndex
      const player = game.players[idx]
      const pp = game.pendingPurchase
      if (player.finances.cashBalance < pp.cost) return // not enough cash — UI disables
      let updated: PlayerState
      if (pp.kind === 'business') {
        updated = {
          ...player,
          finances: { ...player.finances, cashBalance: player.finances.cashBalance - pp.cost },
          businessesOwned: [...player.businessesOwned, pp.spaceId],
          cashflowDayIncome: player.cashflowDayIncome + pp.cashFlow,
        }
      } else {
        updated = {
          ...player,
          finances: { ...player.finances, cashBalance: player.finances.cashBalance - pp.cost },
          dreamsOwned: [...player.dreamsOwned, pp.spaceId],
        }
      }
      set({ game: fresh(endCheck(setPlayer(game, idx, updated))) })
    },

    neutralizeDreamMarker: () => {
      const { game } = get()
      if (!game || game.pendingPurchase?.kind !== 'dream') return
      const idx = game.currentPlayerIndex
      const player = game.players[idx]
      const pp = game.pendingPurchase
      const dreamId = game.boardSpaces.find((s) => s.id === pp.spaceId)?.dreamId
      const dream = dreamId ? DREAMS.find((d) => d.id === dreamId) : undefined
      if (!dreamId || !dream) return
      const markers = game.dreamMarkers[dreamId] ?? 0
      // Only worth it if a rival marker exists and you can afford the favor.
      if (markers <= 0 || player.socialCapital < DREAM_NEUTRALIZE_COST) return
      const newMarkers = markers - 1
      const updated = applyCardEffect(player, { type: 'spend_social', amount: DREAM_NEUTRALIZE_COST }, game.turn)
      set({
        game: fresh({
          ...setPlayer(game, idx, updated),
          dreamMarkers: { ...game.dreamMarkers, [dreamId]: newMarkers },
          pendingPurchase: { ...pp, cost: dream.cost * (1 + newMarkers) },
        }),
      })
    },

    skipPending: () => {
      const { game } = get()
      if (!game) return
      set({ game: fresh(endCheck(game)) })
    },

    takeLoan: (amount) => {
      const { game } = get()
      if (!game || game.trade) return
      const idx = game.currentPlayerIndex
      const player = game.players[idx]
      if (player.boardTrack !== 'rat_race') return // no borrowing on the Fast Track
      if (amount > maxBankLoan(player)) return
      set({ game: fresh(setPlayer(game, idx, takeBankLoan(player, amount))) })
    },

    takeRescueLoan: () => {
      const { game } = get()
      if (!game || game.currentTurnPhase !== 'rescue') return
      const idx = game.currentPlayerIndex
      const amount = rescueLoan(game.players[idx])
      if (amount === 0) return
      const state = setPlayer(game, idx, takeBankLoan(game.players[idx], amount))
      set({ game: fresh(endCheck(moneyNote(state, 'rescue_loan', amount, `borrowed ${formatCurrency(amount)} to avoid bankruptcy`))) })
    },

    sellToBank: (assetId) => {
      const { game } = get()
      if (!game || game.currentTurnPhase !== 'rescue') return
      const idx = game.currentPlayerIndex
      const sale = rescueSales(game.players[idx]).find((s) => s.assetId === assetId)
      if (!sale) return
      const player = sellToBank(game.players[idx], assetId)
      const state = moneyNote(setPlayer(game, idx, player), `rescue_sale_${assetId}`, sale.cash, `sold ${sale.assetName} to the bank for ${formatCurrency(sale.cash)}`)
      if (!checkBankruptcy(player.finances)) { set({ game: fresh(endCheck(state)) }); return }
      if (canBeRescued(player)) { set({ game: fresh(state) }); return }
      const done = goBankrupt(state)
      set({ game: done }); autosave(done)
    },

    giveUp: () => {
      const { game } = get()
      if (!game || game.currentTurnPhase !== 'rescue') return
      const done = goBankrupt(game)
      set({ game: done }); autosave(done)
    },

    offerTrade: (offer) => {
      const { game } = get()
      if (!game || !tradePartners(game).some((p) => p.id === offer.to) || tradeProblem(game, offer)) return
      set({
        game: fresh({
          ...game,
          currentTurnPhase: 'trade',
          trade: { to: offer.to, give: offer.give, get: offer.get, cash: offer.cash, from: game.players[game.currentPlayerIndex].id, resume: game.currentTurnPhase },
          offersMade: (game.offersMade ?? 0) + 1,
        }),
      })
    },

    answerTrade: (accepted, why) => {
      const { game } = get()
      if (!game?.trade || game.currentTurnPhase !== 'trade') return
      const { trade } = game
      const state = closeTrade(game)
      const to = state.players.findIndex((p) => p.id === trade.to)
      const partner = state.players[to]
      const what = `trade_${game.offersMade}`
      if (!accepted || tradeProblem(state, trade)) {
        const left = OFFERS_PER_TURN - (game.offersMade ?? 0)
        const more = left > 0 ? '' : ' That was the last offer this turn.'
        set({ game: fresh(moneyNote(state, what, 0, `offered ${partner.name} a trade, and ${partner.name} said no.${why ? ` ${why}` : ''}${more}`)) })
        return
      }
      const idx = state.currentPlayerIndex
      const { given, gotten } = tradeSides(state, trade)
      const [me, them] = afterTrade(state.players[idx], partner, trade, state.turn)
      const traded = moneyNote(setPlayer(setPlayer(state, idx, me), to, them), what, -trade.cash, `traded with ${partner.name}: gave ${given}, got ${gotten}`)
      // A trade can also be the way out of bankruptcy.
      set({ game: fresh(trade.resume === 'rescue' && !checkBankruptcy(me.finances) ? endCheck(traded) : traded) })
    },

    withdrawTrade: () => {
      const { game } = get()
      if (game?.trade) set({ game: fresh(closeTrade(game)) })
    },

    ventureStep: (step) => {
      const { game } = get()
      if (!game || !ventureOpen(game)) return
      const idx = game.currentPlayerIndex
      const done = takeVentureStep(game.players[idx], step, game.rngSeed, game.turn)
      if (!done) return
      set({ game: fresh(moneyNote(setPlayer(game, idx, done.player), `venture_${step.do}`, done.cash, done.text)) })
    },

    payOffDebt: (liabilityId, units = 1) => {
      const { game } = get()
      if (!game || game.trade) return
      const idx = game.currentPlayerIndex
      set({ game: fresh(setPlayer(game, idx, payOffLiability(game.players[idx], liabilityId, units))) })
    },

    moveToFastTrack: () => {
      const { game } = get()
      if (!game || game.currentTurnPhase !== 'idle') return
      const idx = game.currentPlayerIndex
      if (!canEnterFastTrack(game.players[idx])) return
      set({ game: fresh(setPlayer(game, idx, enterFastTrack(game, idx))) })
    },

    borrowAndBuy: (card) => {
      const { game } = get()
      if (!game || !game.activeCard || card.requiresNECST) return
      const idx = game.currentPlayerIndex
      const player = game.players[idx]
      const { downPayment, borrowAmount } = dealFinancing(player, card)
      if (borrowAmount === 0) return

      let state = { ...game }
      if (card.type !== 'event') {
        const pile = state.discardPiles[card.type] ?? []
        state = { ...state, discardPiles: { ...state.discardPiles, [card.type]: [...pile, card] } }
      }

      let updated = takeBankLoan(player, borrowAmount)
      for (const effect of card.effects) {
        if (effect.type === 'necst_gate') continue
        updated = applyCardEffect(updated, effect, state.turn)
      }
      state = setPlayer(state, idx, updated)
      state = appendLog(state, borrowBuyEntry(game, player, card, downPayment, borrowAmount))
      set({ game: fresh(endCheck(state)) })
    },

    negotiateDoodad: () => {
      const { game } = get()
      if (!game || game.currentTurnPhase !== 'action') return
      if (!game.activeCard || game.activeCard.type !== 'doodad') return
      if (game.activeCard.lifestyleCategory !== 'want') return
      if (game.doodadNegotiated) return
      const idx = game.currentPlayerIndex
      const player = game.players[idx]
      if (player.freeTimeUnits < DOODAD_NEGOTIATE_COST) return

      // Halve every cash_loss effect on the card (ceiling so odd values round up).
      const halved = {
        ...game.activeCard,
        effects: game.activeCard.effects.map((e) =>
          e.type === 'cash_loss' ? { ...e, amount: Math.ceil(e.amount / 2) } : e,
        ),
      }
      const updated: PlayerState = { ...player, freeTimeUnits: player.freeTimeUnits - DOODAD_NEGOTIATE_COST }
      set({ game: fresh(setPlayer({ ...game, activeCard: halved, doodadNegotiated: true }, idx, updated)) })
    },

    skipTurn: () => {
      const { game } = get()
      if (!game || game.status !== 'in_progress') return
      const player = game.players[game.currentPlayerIndex]
      set({
        game: nextTurn(appendLog(game, {
          id: `log_${game.turn}_away`,
          turn: game.turn,
          round: game.round,
          playerId: player.id,
          playerName: player.name,
          kind: 'note',
          text: `${player.name} was away, so their turn was skipped`,
        })),
      })
    },

    removePlayer: (playerId) => {
      const { game } = get()
      if (!game || game.status !== 'in_progress') return
      const player = game.players.find((p) => p.id === playerId)
      if (!player || player.out) return
      const wasTheirTurn = game.players[game.currentPlayerIndex].id === playerId
      const dropped = dropPlayer(game, playerId, 'They left.')
      set({ game: wasTheirTurn && dropped.status === 'in_progress' ? nextTurn(dropped) : fresh(dropped) })
    },

    resetGame: () => {
      _forcedDice = null // dice the tutorial queued must not reach the next game
      set({ game: null })
    },
    leaveGame: () => {
      const { game } = get()
      if (game) autosave(game)
      get().resetGame()
    },

    forceNextDice: (values) => {
      _forcedDice = values
    },

    debugSetDice: (values) => {
      if (!import.meta.env.DEV) return
      _forcedDice = values
    },

    debugGiveMoney: (amount) => {
      if (!import.meta.env.DEV) return
      const { game } = get()
      if (!game) return
      const idx = game.currentPlayerIndex
      const player = game.players[idx]
      const updated = { ...player, finances: { ...player.finances, cashBalance: player.finances.cashBalance + amount } }
      set({ game: fresh(setPlayer(game, idx, updated)) })
    },

    debugForceTrack: (track) => {
      if (!import.meta.env.DEV) return
      const { game } = get()
      if (!game) return
      const idx = game.currentPlayerIndex
      const player = game.players[idx]
      if (track === 'fast_track') {
        set({ game: fresh(setPlayer(game, idx, enterFastTrack(game, idx))) })
      } else {
        set({ game: fresh(setPlayer(game, idx, { ...player, boardTrack: 'rat_race', boardPosition: 0 })) })
      }
    },
  })),
)

export const selectCurrentPlayer = (store: GameStore) =>
  store.game ? store.game.players[store.game.currentPlayerIndex] : null
