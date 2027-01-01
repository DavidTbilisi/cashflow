import { describe, it, expect, beforeEach } from 'vitest'
import { useGameStore } from '../../store/gameStore'
import { STARTING_PROFILES } from '../../domain/data/startingProfiles'
import { smallDealCards } from '../../domain/data/cards/smallDealCards'
import { bigDealCards } from '../../domain/data/cards/bigDealCards'
import { marketCards } from '../../domain/data/cards/marketCards'
import { RAT_RACE_SPACES } from '../../domain/data/boardSpaces'
import type { Asset, Card } from '../../domain/entities/types'

const game = () => useGameStore.getState().game!
const byId = (deck: Card[], id: string) => deck.find((c) => c.id === id)!
const bought = (c: Card) => c.effects.flatMap((e) => (e.type === 'acquire_asset' ? [e.asset] : []))[0]
const deals = [...smallDealCards, ...bigDealCards]

/** Give the player these deals, then land them on a Market space that draws `marketId`. */
function offers(dealIds: string[], marketId: string, change: (a: Asset) => Asset = (a) => a) {
  const g = game()
  const assets = dealIds.map((id, i) => change({ ...bought(byId(deals, id)), id: `a${i}`, acquiredAtTurn: 1 }))
  const market = RAT_RACE_SPACES.findIndex((s) => s.type === 'market')
  useGameStore.setState({
    game: {
      ...g,
      currentTurnPhase: 'idle',
      players: [{ ...g.players[0], boardPosition: market - 3, finances: { ...g.players[0].finances, assets } }],
      drawDecks: { ...g.drawDecks, market: [byId(marketCards, marketId)] },
    },
  })
  useGameStore.getState().forceNextDice([3])
  useGameStore.getState().dispatch({ type: 'ROLL_DICE' })
  useGameStore.getState().dispatch({ type: 'MOVE_COMPLETE' })
  return (game().marketOffer ?? []).map((o) => o.salePrice)
}

beforeEach(() => {
  useGameStore.getState().initGame([{ name: 'A', color: '#fff', profile: STARTING_PROFILES[0] }], 1)
})

describe('deal decks', () => {
  it('keep to the entry prices printed on the choice', () => {
    for (const c of smallDealCards) expect(bought(c).purchasePrice - bought(c).liabilityAmount, c.id).toBeLessThanOrEqual(5000)
    for (const c of bigDealCards) expect(bought(c).purchasePrice - bought(c).liabilityAmount, c.id).toBeGreaterThanOrEqual(6000)
  })

  it('have unique ids, and every asset points back at its card', () => {
    expect(new Set(deals.map((c) => c.id)).size).toBe(deals.length)
    for (const c of deals) expect(bought(c).cardId).toBe(c.id)
  })

  it('print the same numbers that the purchase uses', () => {
    const money = (n: number) => `$${n.toLocaleString('en-US')}`
    for (const c of deals) {
      const a = bought(c)
      expect(c.description, c.id).toContain(money(a.purchasePrice - a.liabilityAmount))
      if (a.monthlyPassiveIncome > 0) expect(c.description, c.id).toContain(`+${money(a.monthlyPassiveIncome)}/mo`)
      if (a.shares) {
        expect(c.description, c.id).toContain(`$${a.purchasePrice / a.shares}/share`)
        expect(c.description, c.id).toContain(`${a.shares} shares`)
      }
    }
  })

  it('every named Market buyer wants something a deal can give you', () => {
    const names = new Set(deals.map((c) => bought(c).name))
    for (const c of marketCards) if (c.marketEvent?.assetName) expect(names, c.id).toContain(c.marketEvent.assetName)
  })
})

describe('selling at the Market', () => {
  it('pays for each share, so a cheaper buy earns more', () => {
    expect(offers(['sd_ok4u_low', 'sd_ok4u', 'sd_ok4u_high'], 'mkt_ok4u_high')).toEqual([9000, 7500, 4500])
  })

  it('offers less than you paid when the price falls', () => {
    expect(offers(['sd_ok4u'], 'mkt_ok4u_low')).toEqual([2000])
  })

  it('one buyer fits every house, whatever it cost', () => {
    expect(offers(['sd_house_cheap', 'sd_house_dear', 'sd_condo'], 'mkt_house_buyer')).toEqual([65000, 65000])
  })

  it('still buys stock from a game saved before shares were counted', () => {
    expect(offers(['sd_ok4u'], 'mkt_ok4u_high', ({ shares: _, ...a }) => a)).toEqual([7500])
  })
})
