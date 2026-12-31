import { beforeEach, describe, expect, it } from 'vitest'
import { useGameStore } from '../../store/gameStore'
import { computeSummary } from '../../domain/services/financialCalc'
import { trappedTurnsLeft } from '../../domain/rules/winRules'
import { decisionCards } from '../../domain/data/cards/decisionCards'
import { obstacleCards } from '../../domain/data/cards/obstacleCards'
import { marketCards } from '../../domain/data/cards/marketCards'
import { smallDealCards } from '../../domain/data/cards/smallDealCards'
import { bigDealCards } from '../../domain/data/cards/bigDealCards'
import { RAT_RACE_SPACES } from '../../domain/data/boardSpaces'
import type { Card, GameState } from '../../domain/entities/types'
import { makeFinances, makePlayer } from '../fixtures'

const store = () => useGameStore.getState()
const game = () => store().game!
const player = () => game().players[0]
const patch = (p: Partial<GameState>) => useGameStore.setState({ game: { ...game(), ...p } })
const card = (deck: Card[], id: string) => deck.find((c) => c.id === id)!

function resolve(c: Card, accepted: boolean) {
  patch({ activeCard: c, currentTurnPhase: 'action' })
  store().resolveCard(c, accepted)
}

beforeEach(() => {
  store().resetGame()
  store().initGame([{ name: 'A', color: '#f00', profile: { quadrant: 'E', label: 'E', description: '', savings: 0, finances: makeFinances() } }], 42)
  patch({ players: [makePlayer({ finances: makeFinances({ cashBalance: 100000 }) })] })
})

describe('Business Buyer', () => {
  it('offers 1.5× what each business cost, not one flat price', () => {
    resolve(card(smallDealCards, 'sd_partnership'), true) // cost $3,000
    resolve(card(bigDealCards, 'bd_carwash'), true) // cost $120,000
    const market = RAT_RACE_SPACES.find((s) => s.type === 'market')!
    patch({
      players: [{ ...player(), boardPosition: market.index - 1 }],
      drawDecks: { ...game().drawDecks, market: [card(marketCards, 'mkt_business_buyer')] },
      currentTurnPhase: 'rolling',
      lastDiceRoll: [1],
    })
    store().dispatch({ type: 'MOVE_COMPLETE' })
    expect(game().marketOffer!.map((o) => o.salePrice)).toEqual([4500, 180000])
  })
})

describe('lose-a-turn cards', () => {
  it('make the player miss exactly one turn', () => {
    resolve(card(obstacleCards, 'obs_01'), true)
    expect(player().skipTurns).toBe(1)
    store().dispatch({ type: 'END_TURN' })
    store().dispatch({ type: 'ROLL_DICE' })
    expect(player().skipTurns).toBe(0)
    expect(game().currentTurnPhase).toBe('idle')
    store().dispatch({ type: 'ROLL_DICE' })
    expect(game().currentTurnPhase).toBe('rolling')
  })
})

describe('decision cards', () => {
  it('Lifestyle Temptation: investing adds income, the car adds an expense', () => {
    const before = computeSummary(player().finances)
    resolve(card(decisionCards, 'dec_01'), true)
    expect(computeSummary(player().finances).totalPassiveIncome).toBe(before.totalPassiveIncome + 500)
    resolve(card(decisionCards, 'dec_01'), false)
    expect(computeSummary(player().finances).totalMonthlyExpenses).toBe(before.totalMonthlyExpenses + 600)
  })

  it.each([['dec_02', 50000, 83], ['dec_08', 30000, 150]])('%s: the loan buys the asset and leaves cash alone', (id, loan, net) => {
    const before = computeSummary(player().finances)
    const cash = player().finances.cashBalance
    resolve(card(decisionCards, id), true)
    const after = computeSummary(player().finances)
    expect(player().finances.cashBalance).toBe(cash)
    expect(after.totalLiabilities).toBe(before.totalLiabilities + loan)
    expect(after.netWorth).toBe(before.netWorth)
    expect(after.monthlyCashFlow).toBe(before.monthlyCashFlow + net)
  })

  it('passing on a card without a second outcome changes nothing', () => {
    const before = player()
    resolve(card(decisionCards, 'dec_02'), false)
    expect(player()).toEqual(before)
  })

  it('every card outcome can happen: a NECST gate needs a NECST test', () => {
    for (const c of decisionCards) {
      if (c.effects.some((e) => e.type === 'necst_gate')) expect(c.requiresNECST, c.id).toBe(true)
    }
  })
})

describe('trapped in the Rat Race', () => {
  const broke = makeFinances({ cashBalance: 100000, incomeSources: [{ id: 's', label: 'Salary', monthlyAmount: 1500, isPassive: false }] })
  const endTurn = () => { patch({ currentTurnPhase: 'end_check' }); store().dispatch({ type: 'END_TURN' }) }

  it('loses after three turns in a row without positive cash flow, counting down first', () => {
    patch({ players: [makePlayer({ finances: broke })] })
    expect(trappedTurnsLeft(player())).toBe(3)
    endTurn()
    expect(trappedTurnsLeft(player())).toBe(2)
    endTurn()
    expect(trappedTurnsLeft(player())).toBe(1)
    expect(game().status).toBe('in_progress')
    endTurn()
    expect(game().status).toBe('completed_fail')
    expect(game().failureReason).toMatch(/trapped/i)
  })

  it('starts over once cash flow is positive', () => {
    patch({ players: [makePlayer({ finances: makeFinances(), turnsStuckInRatRace: 2 })] })
    expect(trappedTurnsLeft(player())).toBeNull()
    endTurn()
    expect(player().turnsStuckInRatRace).toBe(0)
    expect(game().status).toBe('in_progress')
  })
})
