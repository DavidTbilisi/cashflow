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

/** Put `card` in front of a player who can afford it. */
const deal = (card: Card) => act(() => {
  const g = game()
  const player = { ...g.players[0], finances: { ...g.players[0].finances, cashBalance: 200_000 } }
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
