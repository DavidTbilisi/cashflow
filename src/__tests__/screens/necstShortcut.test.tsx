import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { GameScreen } from '../../screens/GameScreen'
import { useGameStore } from '../../store/gameStore'
import { useUIStore } from '../../store/uiStore'
import { STARTING_PROFILES } from '../../domain/data/startingProfiles'
import { assetCards } from '../../domain/data/cards/assetCards'
import { bigDealCards } from '../../domain/data/cards/bigDealCards'
import { decisionCards } from '../../domain/data/cards/decisionCards'
import { systemCards } from '../../domain/data/cards/systemCards'
import { computeSummary } from '../../domain/services/financialCalc'
import type { Card, FinancialStatement } from '../../domain/entities/types'

;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const ventures = [...assetCards, ...bigDealCards, ...decisionCards, ...systemCards].filter((c) => c.requiresNECST)

let container: HTMLDivElement
let root: Root

const monthlyIncome = (f: FinancialStatement) => computeSummary(f).totalMonthlyIncome
const game = () => useGameStore.getState().game!
const finances = () => game().players[0].finances
const button = (label: RegExp) => [...container.querySelectorAll('button')].find((b) => label.test(b.textContent ?? ''))!
const pressEnter = () =>
  act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })) })

/** Put `card` in front of a player with `cash`, by default enough for any venture. */
const deal = (card: Card, cash = 200_000) => act(() => {
  const g = game()
  const player = { ...g.players[0], finances: { ...g.players[0].finances, cashBalance: cash } }
  useGameStore.setState({ game: { ...g, players: [player], currentTurnPhase: 'action', activeCard: card } })
})
const answer = (count: number) => {
  const boxes = [...container.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')]
  for (const box of boxes.slice(0, count)) act(() => box.click())
  act(() => button(/Submit answers/).click())
}

beforeEach(() => {
  localStorage.clear()
  useUIStore.getState().closeModal()
  useUIStore.getState().setGameView('table')
  useGameStore.getState().initGame([{ name: 'Maya', color: '#fff', profile: STARTING_PROFILES[0] }])
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => root.render(<GameScreen />))
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

describe('Ventures that need the NECST test', () => {
  it('covers every venture in the decks', () => {
    expect(ventures.length).toBeGreaterThan(0)
  })

  for (const card of ventures) {
    describe(card.title, () => {
      it('opens the test with Enter instead of resolving the card', () => {
        deal(card)
        pressEnter()
        expect(useUIStore.getState().modalOpen).toBe('necst')
        expect(game().activeCard?.id).toBe(card.id)
        expect(finances().cashBalance).toBe(200_000)
      })

      it('gives the player the venture after passing', () => {
        const before = finances()
        deal(card)
        pressEnter()
        answer(5)
        expect(monthlyIncome(finances())).toBeGreaterThan(monthlyIncome(before))
        expect(game().activeCard).toBeNull()
      })

      it('gives the player nothing after failing', () => {
        const before = finances()
        deal(card)
        pressEnter()
        answer(0)
        expect(finances().assets).toEqual(before.assets)
        expect(monthlyIncome(finances())).toBe(monthlyIncome(before))
      })
    })
  }
})

describe('Ventures the player has to borrow for', () => {
  const purchases = ventures.filter((c) => c.effects.some((e) => e.type === 'acquire_asset'))
  const loan = () => finances().liabilities.find((l) => l.id === 'bank_loan')?.totalOwed ?? 0

  it('covers the plain purchases', () => {
    expect(purchases.map((c) => c.title)).toEqual(['Small Business Purchase', 'Sandwich Franchise'])
  })

  for (const card of purchases) {
    for (const [how, open] of [
      ['Enter', pressEnter],
      ['the button', () => act(() => button(/Evaluate this venture/).click())],
    ] as const) {
      it(`${card.title}: ${how} opens the test before any loan, and passing borrows and buys`, () => {
        const owned = finances().assets.length
        deal(card, 500)
        expect(button(/^Borrow/)).toBeUndefined()
        open()
        expect(useUIStore.getState().modalOpen).toBe('necst')
        expect(loan()).toBe(0)
        expect(container.textContent).toContain('If it passes, you borrow')

        answer(3)
        expect(finances().assets).toHaveLength(owned + 1)
        expect(loan()).toBeGreaterThan(0)
        expect(finances().cashBalance).toBeGreaterThanOrEqual(0)
        expect(finances().cashBalance).toBeLessThan(1000)
        expect(game().turnLog.some((l) => l.text.includes(`and bought ${card.title}`))).toBe(true)
      })
    }

    it(`${card.title}: failing borrows and buys nothing`, () => {
      const owned = finances().assets.length
      deal(card, 500)
      pressEnter()
      answer(2)
      expect(finances().assets).toHaveLength(owned)
      expect(loan()).toBe(0)
      expect(finances().cashBalance).toBe(500)
    })

    it(`${card.title}: the store refuses to borrow and buy untested`, () => {
      deal(card, 500)
      act(() => useGameStore.getState().borrowAndBuy(card))
      expect(loan()).toBe(0)
      expect(game().activeCard?.id).toBe(card.id)
    })
  }
})
