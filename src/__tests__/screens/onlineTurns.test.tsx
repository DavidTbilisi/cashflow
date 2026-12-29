import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { GameScreen } from '../../screens/GameScreen'
import { useGameStore } from '../../store/gameStore'
import { useRoomStore } from '../../online/roomStore'
import { useUIStore } from '../../store/uiStore'
import { STARTING_PROFILES } from '../../domain/data/startingProfiles'
import { bigDealCards } from '../../domain/data/cards/bigDealCards'

;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let container: HTMLDivElement
let root: Root
const seat = (i: number, name: string) => ({ id: `s${i}`, name, job: i, dreamId: 'd', color: '#fff', connected: true, isHost: i === 0 })
const buttons = () => [...container.querySelectorAll('button')].map((b) => b.textContent ?? '')
const turnOf = (i: number, patch = {}) => act(() => useGameStore.setState({ game: { ...useGameStore.getState().game!, currentPlayerIndex: i, ...patch } }))

beforeEach(() => {
  localStorage.clear()
  useUIStore.getState().closeModal()
  useGameStore.getState().initGame([
    { name: 'Maya', color: '#fff', profile: STARTING_PROFILES[0] },
    { name: 'Anna', color: '#eee', profile: STARTING_PROFILES[1] },
  ], 7)
  // This screen belongs to Anna, a guest.
  useRoomStore.setState({ role: 'guest', code: 'ABC234', phase: 'playing', seats: [seat(0, 'Maya'), seat(1, 'Anna')], mySeatId: 's1' })
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
  act(() => root.render(<GameScreen />))
})
afterEach(() => {
  act(() => root.unmount())
  container.remove()
  useRoomStore.setState({ role: null, seats: [], mySeatId: null, code: null, reconnecting: false })
})

describe('a friend’s screen', () => {
  it('keeps showing their own money while someone else plays', () => {
    expect(container.querySelector('[aria-label="Your position"]')!.textContent).toContain('Anna')
    turnOf(1)
    expect(container.querySelector('[aria-label="Your position"]')!.textContent).toContain('Anna')
  })

  it('has no roll button or keys until it is their turn', () => {
    expect(buttons().some((b) => /Roll die/.test(b))).toBe(false)
    act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })) })
    expect(useGameStore.getState().game!.currentTurnPhase).toBe('idle')
    turnOf(1)
    expect(buttons().some((b) => /Roll die/.test(b))).toBe(true)
    expect(document.title).toMatch(/Your turn/)
  })

  it('shows the card someone else drew, without its buttons', () => {
    const card = bigDealCards[0]
    turnOf(0, { currentTurnPhase: 'action', activeCard: card })
    expect(container.textContent).toContain(card.title)
    expect(buttons().some((b) => /Pass|Buy|Evaluate|Borrow/.test(b))).toBe(false)
  })

  it('cannot borrow from the financial sheet out of turn', () => {
    act(() => useUIStore.getState().setGameView('sheet'))
    expect(buttons().some((b) => /Borrow|Repay|Pay off/.test(b))).toBe(false)
    turnOf(1)
    expect(buttons().some((b) => /Borrow \$1,000/.test(b))).toBe(true)
  })

  it('closes an unfinished NECST test when the turn moves on', () => {
    turnOf(1, { currentTurnPhase: 'action', activeCard: bigDealCards[0] })
    act(() => useUIStore.getState().openModal('necst'))
    turnOf(0, { currentTurnPhase: 'idle', activeCard: null })
    expect(useUIStore.getState().modalOpen).toBeNull()
  })
})
