import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import App from '../../App'
import { useGameStore } from '../../store/gameStore'
import { useTutorialStore } from '../../store/tutorialStore'

;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let container: HTMLDivElement
let root: Root
const game = () => useGameStore.getState().game!
const button = (text: string) => [...container.querySelectorAll('button')].find((b) => b.textContent?.startsWith(text))
const click = (text: string) => act(() => {
  const b = button(text)
  if (!b) throw new Error(`no "${text}" button`)
  b.click()
})
const endMyTurn = () => act(() => {
  useGameStore.setState({ game: { ...game(), currentTurnPhase: 'end_check', activeCard: null } })
  useGameStore.getState().dispatch({ type: 'END_TURN' })
})
const position = () => container.querySelector('[aria-label="Your position"]')!.textContent

beforeEach(() => {
  vi.useFakeTimers()
  localStorage.clear()
  useGameStore.getState().resetGame()
  useTutorialStore.getState().skip()
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
  act(() => root.render(<App />))
  click('New game')
  click('Add a computer')
  click('Start game')
})
afterEach(() => {
  act(() => root.unmount())
  container.remove()
  vi.useRealTimers()
})

describe('playing against a computer', () => {
  it('is set up from the lobby', () => {
    expect(game().players.map((p) => [p.name, p.isHuman, p.computer])).toEqual([['Player 1', true, undefined], ['Ada', false, 'beginner']])
  })

  it('shows its turn, keeps showing your own position, and ignores your keys', () => {
    endMyTurn()
    expect(container.textContent).toContain('Ada’s turn')
    expect(position()).toContain('Player 1')
    expect(button('Roll die')).toBeUndefined()
    act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })) })
    expect(game().currentTurnPhase).toBe('idle')
  })

  it('plays by itself until you are up again', () => {
    endMyTurn()
    for (let i = 0; i < 40 && game().currentPlayerIndex === 1; i++) act(() => { vi.advanceTimersByTime(2500) })
    expect(game().currentPlayerIndex).toBe(0)
    expect(game().currentTurnPhase).toBe('idle')
    const turn = game().turn
    act(() => { vi.advanceTimersByTime(20_000) })
    expect(game().turn).toBe(turn)
  })

  it('can be skipped ahead', () => {
    endMyTurn()
    click('Skip to your turn')
    expect(game().currentPlayerIndex).toBe(0)
  })
})
