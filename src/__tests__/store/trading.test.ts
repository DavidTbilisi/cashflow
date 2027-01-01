import { beforeEach, describe, expect, it } from 'vitest'
import { useGameStore } from '../../store/gameStore'
import { finishComputerTurns, playComputerMove } from '../../store/computerTurns'
import { afterTrade, tradePartners, tradeProblem } from '../../domain/rules/trading'
import { applyCardEffect, computeSummary, sellAsset } from '../../domain/services/financialCalc'
import { STARTING_PROFILES } from '../../domain/data/startingProfiles'
import { smallDealCards } from '../../domain/data/cards/smallDealCards'
import { bigDealCards } from '../../domain/data/cards/bigDealCards'
import { checkAction } from '../../online/protocol'
import { createRng } from '../../utils/randomSeed'
import type { CardEffect, ComputerLevel, GameState, PlayerState, TradeOffer } from '../../domain/entities/types'

const store = () => useGameStore.getState()
const game = () => store().game!
const start = (...levels: (ComputerLevel | undefined)[]) =>
  store().initGame(levels.map((computer, i) => ({ name: `P${i}`, color: '#fff', profile: STARTING_PROFILES[i], computer })), 5)
const change = (i: number, edit: (p: PlayerState) => PlayerState, patch: Partial<GameState> = {}) =>
  useGameStore.setState({ game: { ...game(), ...patch, players: game().players.map((p, j) => (j === i ? edit(p) : p)) } })
const cash = (i: number, amount: number) => change(i, (p) => ({ ...p, finances: { ...p.finances, cashBalance: amount } }))
/** Give a player a deal from the real decks, with its income and loan, and return the asset's id. */
function own(i: number, cardId: string): string {
  const find = (effects: CardEffect[]): CardEffect | undefined => effects.flatMap((e) => (e.type === 'necst_gate' ? e.onPass : [e])).find((e) => e.type === 'acquire_asset')
  const buy = find([...smallDealCards, ...bigDealCards].find((c) => c.id === cardId)!.effects)!
  const before = game().players[i].finances.cashBalance
  change(i, (p) => applyCardEffect(p, buy, 1))
  cash(i, before)
  return game().players[i].finances.assets.at(-1)!.id
}
const offer = (o: Partial<TradeOffer>): TradeOffer => ({ to: 'p1', give: [], get: [], cash: 0, ...o })
const names = (i: number) => game().players[i].finances.assets.map((a) => a.name)
const monthly = (i: number) => computeSummary(game().players[i].finances).monthlyCashFlow
const HOUSE = 'sd_house_3_2'

beforeEach(() => {
  localStorage.clear()
  start(undefined, undefined)
  cash(0, 10_000)
  cash(1, 10_000)
})

describe('a trade both players agree to', () => {
  it('moves the asset with its income and its loan, and the cash the other way', () => {
    const before = [monthly(0), monthly(1)]
    const house = own(0, HOUSE)
    const { monthlyPassiveIncome: income, liabilityAmount: loan, purchasePrice } = game().players[0].finances.assets[0]
    expect(loan).toBeGreaterThan(0)
    store().offerTrade(offer({ give: [house], cash: -6000 }))
    store().answerTrade(true)

    const [a, b] = game().players
    expect([a.finances.cashBalance, b.finances.cashBalance]).toEqual([16_000, 4000])
    expect(a.finances.assets).toEqual([])
    expect(a.finances.liabilities.some((l) => l.assetId)).toBe(false)
    expect([monthly(0), monthly(1)]).toEqual([before[0], before[1] + income])
    expect(b.finances.liabilities.find((l) => l.assetId)?.totalOwed).toBe(loan)
    // A made-up trade price must not change what the Market or the bank pays for it later.
    expect(b.finances.assets[0]).toMatchObject({ purchasePrice, traded: true })
    // Everything still hangs together for its new owner.
    const sold = sellAsset(b, b.finances.assets[0].id, purchasePrice)
    expect(sold.finances.liabilities.some((l) => l.assetId)).toBe(false)
    expect(computeSummary(sold.finances).monthlyCashFlow).toBe(before[1])
  })

  it('swaps assets both ways, and leaves the money in the game unchanged', () => {
    const worth = () => game().players.reduce((sum, p) => sum + computeSummary(p.finances).netWorth, 0)
    const house = own(0, HOUSE)
    const route = own(1, 'sd_coins')
    const before = worth()
    const mine = names(0), theirs = names(1)
    store().offerTrade(offer({ give: [house], get: [route], cash: 500 }))
    store().answerTrade(true)
    expect([names(0), names(1)]).toEqual([theirs, mine])
    expect(worth()).toBe(before)
    expect(game().turnLog.at(-1)!.text).toBe(`P0 traded with P1: gave ${mine[0]} and $500, got ${theirs[0]}`)
  })

  it('keeps assets apart that share an id in an older save', () => {
    const house = own(0, HOUSE)
    own(1, 'sd_coins')
    change(1, (p) => ({ ...p, finances: { ...p.finances, assets: p.finances.assets.map((a) => ({ ...a, id: house })) } }))
    store().offerTrade(offer({ give: [house], cash: -100 }))
    store().answerTrade(true)
    expect(new Set(game().players[1].finances.assets.map((a) => a.id)).size).toBe(2)
  })
})

describe('while an offer is open', () => {
  let house: string
  beforeEach(() => {
    house = own(0, HOUSE)
    change(0, (p) => p, { currentTurnPhase: 'end_check' })
    store().offerTrade(offer({ give: [house], cash: -1000 }))
  })

  it('the turn waits, and nobody can borrow or end it', () => {
    const before = game()
    store().dispatch({ type: 'END_TURN' })
    store().dispatch({ type: 'ROLL_DICE' })
    store().takeLoan(1000)
    store().offerTrade(offer({ give: [house], cash: -1 }))
    expect(game()).toBe(before)
  })

  it('a no changes nothing and goes back to the same step', () => {
    const before = game().players
    store().answerTrade(false)
    expect(game().players).toEqual(before)
    expect(game()).toMatchObject({ currentTurnPhase: 'end_check', trade: null })
    expect(game().turnLog.at(-1)!.text).toContain('P1 said no')
  })

  it('can be taken back', () => {
    store().withdrawTrade()
    expect(game()).toMatchObject({ currentTurnPhase: 'end_check', trade: null })
    store().answerTrade(true)
    expect(names(0)).toHaveLength(1)
  })

  it('counts as a no when the cash is no longer there', () => {
    cash(1, 10)
    store().answerTrade(true)
    expect(names(0)).toHaveLength(1)
    expect(game().players[1].finances.cashBalance).toBe(10)
  })

  it('goes away when either player leaves', () => {
    start(undefined, undefined, undefined)
    const mine = own(0, HOUSE)
    store().offerTrade(offer({ give: [mine], cash: -100 }))
    store().removePlayer('p1')
    expect(game()).toMatchObject({ currentTurnPhase: 'idle', trade: null, currentPlayerIndex: 0 })
    store().offerTrade(offer({ to: 'p2', give: [mine], cash: -100 }))
    store().removePlayer('p0')
    expect(game()).toMatchObject({ trade: null, status: 'completed_win', winnerId: 'p2' })
  })
})

describe('trades that aren’t allowed', () => {
  it('need an asset, something from both sides, and cash that is really there', () => {
    const house = own(0, HOUSE)
    const coins = own(1, 'sd_coins')
    const bad: Partial<TradeOffer>[] = [
      {}, { cash: 500 }, { give: [house] }, { get: [coins] }, { give: [house], cash: 100 }, { get: [coins], cash: -100 },
      { get: [coins], cash: 10_001 }, { give: [house], cash: -10_001 }, { give: [house, house], cash: -1 }, { give: [coins], cash: -1 },
      { give: [house], cash: -0.5 }, { give: [house], cash: NaN }, { to: 'p0', give: [house], cash: -1 }, { to: 'p9', give: [house], cash: -1 },
    ]
    for (const o of bad) {
      expect(tradeProblem(game(), offer(o)), JSON.stringify(o)).toBeTruthy()
      store().offerTrade(offer(o))
      expect(game().trade ?? null, JSON.stringify(o)).toBeNull()
    }
  })

  it('stop after three offers a turn', () => {
    const house = own(0, HOUSE)
    for (let i = 0; i < 3; i++) {
      store().offerTrade(offer({ give: [house], cash: -100 }))
      store().answerTrade(false)
    }
    expect(tradePartners(game())).toEqual([])
    change(0, (p) => p, { currentTurnPhase: 'end_check' })
    store().dispatch({ type: 'END_TURN' })
    expect(tradePartners(game()).map((p) => p.id)).toEqual(['p0'])
  })

  it('leave out the Fast Track, people who are out, and the middle of a move', () => {
    own(0, HOUSE)
    const now = game()
    const without = (patch: Partial<PlayerState>, i = 1) => tradePartners({ ...now, players: now.players.map((p, j) => (i === j ? { ...p, ...patch } : p)) })
    expect(tradePartners(now)).toHaveLength(1)
    expect(without({ boardTrack: 'fast_track' })).toEqual([])
    expect(without({ boardTrack: 'fast_track' }, 0)).toEqual([])
    expect(without({ out: true })).toEqual([])
    for (const currentTurnPhase of ['rolling', 'action', 'choose_deal', 'market_prompt'] as const) expect(tradePartners({ ...now, currentTurnPhase })).toEqual([])
  })
})

it('a sale to another player can save someone from bankruptcy', () => {
  const house = own(0, HOUSE)
  cash(0, -2000)
  change(0, (p) => ({ ...p, finances: { ...p.finances, liabilities: [...p.finances.liabilities, { id: 'x', label: 'Debt', totalOwed: 900_000, monthlyPayment: 0 }] } }), { currentTurnPhase: 'end_check' })
  store().dispatch({ type: 'END_TURN' })
  expect(game().currentTurnPhase).toBe('rescue')
  store().offerTrade(offer({ give: [house], cash: -3000 }))
  store().answerTrade(true)
  expect(game().currentTurnPhase).toBe('end_check')
  store().dispatch({ type: 'END_TURN' })
  expect(game()).toMatchObject({ status: 'in_progress', currentPlayerIndex: 1 })
})

describe('computers', () => {
  const ask = (o: Partial<TradeOffer>) => {
    store().offerTrade(offer(o))
    expect(game().trade).toBeTruthy()
    expect(playComputerMove()).toBe(true)
    return game().turnLog.at(-1)!.text
  }

  it.each(['beginner', 'expert'] as const)('a %s takes a good offer and turns down a poor one, saying what was missing', (level) => {
    start(undefined, level)
    cash(0, 10_000)
    cash(1, 10_000)
    const house = own(0, HOUSE)
    expect(ask({ give: [house], cash: -9000 })).toMatch(/said no\. They wanted about \$[\d,]+ more/)
    expect(ask({ give: [house], cash: -3000 })).toContain('traded with')
    const theirs = game().players[1].finances.assets[0].id
    expect(ask({ get: [theirs], cash: 3000 })).toContain('said no')
  })

  it('accept once the missing amount is added', () => {
    start(undefined, 'expert')
    cash(0, 50_000)
    const house = own(1, HOUSE)
    const more = Number(ask({ get: [house], cash: 1000 }).match(/\$([\d,]+) more/)![1].replace(',', ''))
    expect(ask({ get: [house], cash: 1000 + more })).toContain('traded with')
  })

  it.each(['beginner', 'expert'] as const)('a %s can’t be milked by selling it something and buying it back', (level) => {
    start(undefined, level)
    for (const id of [...smallDealCards, ...bigDealCards].map((c) => c.id)) {
      start(undefined, level)
      cash(1, 10_000_000)
      let asset: string
      try { asset = own(0, id) } catch { continue }
      // The most it pays, then the least it takes.
      const sells = Number(ask({ give: [asset], cash: -5_000_000 }).match(/\$([\d,]+) more/)![1].replaceAll(',', ''))
      const most = 5_000_000 - sells
      if (most <= 0) continue
      expect(ask({ give: [asset], cash: -most }), id).toContain('traded with')
      const got = game().players[1].finances.assets[0].id
      expect(ask({ get: [got], cash: most }), id).toContain('said no')
    }
  })

  it('keep some cash back', () => {
    start(undefined, 'expert')
    cash(1, 1500)
    expect(ask({ give: [own(0, HOUSE)], cash: -1000 })).toContain('can’t spare')
  })

  it('answer before the person’s turn goes on', () => {
    start(undefined, 'expert')
    cash(1, 10_000)
    store().offerTrade(offer({ give: [own(0, HOUSE)], cash: -500 }))
    finishComputerTurns(createRng(1))
    expect(game()).toMatchObject({ currentPlayerIndex: 0, currentTurnPhase: 'idle', trade: null })
  })
})

it('the host checks the shape of an offer from a guest', () => {
  const ok = offer({ give: ['a'], cash: -5 })
  expect(checkAction(game(), 'offerTrade', [{ ...ok, extra: 1 }])).toEqual([ok])
  for (const o of [undefined, null, {}, { ...ok, give: 'a' }, { ...ok, get: [1] }, { ...ok, cash: '5' }, { ...ok, cash: Infinity }]) {
    expect(checkAction(game(), 'offerTrade', [o])).toBeNull()
  }
  expect(checkAction(game(), 'answerTrade', [true])).toBeNull()
  expect(checkAction({ ...game(), currentTurnPhase: 'trade' }, 'answerTrade', [true, 'a made-up reason'])).toEqual([true])
})

it('previewing a trade changes nobody', () => {
  const house = own(0, HOUSE)
  const before = JSON.stringify(game().players)
  afterTrade(game().players[0], game().players[1], offer({ give: [house], cash: -10 }), 1)
  expect(JSON.stringify(game().players)).toBe(before)
})
