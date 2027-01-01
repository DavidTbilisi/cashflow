import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { ResultsScreen } from '../../screens/ResultsScreen'
import { STARTING_PROFILES } from '../../domain/data/startingProfiles'
import { BANKRUPT_REASON } from '../../domain/rules/winRules'
import type { ComputerLevel, GameState } from '../../domain/entities/types'
import { useGameStore } from '../../store/gameStore'
import { useDiscoveryStore } from '../../store/discoveryStore'

;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let container: HTMLDivElement
let root: Root

function show(computers: (ComputerLevel | undefined)[], end: Partial<GameState>) {
  useGameStore.getState().initGame(computers.map((computer, i) => ({ name: `P${i}`, color: '#fff', profile: STARTING_PROFILES[i], computer })), 5)
  useGameStore.setState({ game: { ...useGameStore.getState().game!, ...end } })
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => root.render(<ResultsScreen onPlayAgain={() => {}} />))
}
const button = (label: string) => [...container.querySelectorAll('button')].find((b) => b.textContent === label)

beforeEach(() => {
  localStorage.clear()
  useDiscoveryStore.getState().reset()
})
afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

describe('the results page', () => {
  it('rains coins for a person who wins, but not for a computer', () => {
    show([undefined, 'expert'], { status: 'completed_win', winnerId: 'p0' })
    expect(container.querySelectorAll('.coin').length).toBeGreaterThan(0)
    act(() => root.unmount())
    container.remove()
    show([undefined, 'expert'], { status: 'completed_win', winnerId: 'p1' })
    expect(container.querySelectorAll('.coin')).toHaveLength(0)
    expect(container.textContent).toContain('Beaten this time')
  })

  it('gives every player a story, and only people a takeaway', () => {
    show([undefined, 'expert'], { status: 'completed_win', winnerId: 'p1' })
    expect(container.querySelectorAll('section[aria-label^="P"] ol')).toHaveLength(2)
    expect([...container.querySelectorAll('button')].filter((b) => b.textContent === 'Read about it')).toHaveLength(1)
  })

  it('opens the takeaway in the Codex as discovered, and comes back', () => {
    show([undefined], { status: 'completed_fail', failureReason: BANKRUPT_REASON })
    expect(container.textContent).toContain('Out of money')
    act(() => button('Read about it')!.click())
    expect(useDiscoveryStore.getState().discovered['room-for-error']).toBe(true)
    expect(container.querySelector('article h2')?.textContent).toBe('Room for Error')
    act(() => button('Back to results')!.click())
    expect(container.textContent).toContain('Out of money')
  })
})
