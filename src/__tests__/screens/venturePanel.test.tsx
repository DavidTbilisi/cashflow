import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { GameScreen } from '../../screens/GameScreen'
import { useGameStore } from '../../store/gameStore'
import { useUIStore } from '../../store/uiStore'
import { STARTING_PROFILES } from '../../domain/data/startingProfiles'
import { checkAction } from '../../online/protocol'
import type { PlayerState, Venture } from '../../domain/entities/types'

;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let container: HTMLDivElement
let root: Root
const game = () => useGameStore.getState().game!
const button = (label: RegExp) => [...container.querySelectorAll('button')].find((b) => label.test(b.textContent ?? ''))
const click = (label: RegExp) => act(() => button(label)!.click())
const press = (key: string) => act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })) })
const change = (p: Partial<PlayerState>) => act(() => {
  const g = game()
  useGameStore.setState({ game: { ...g, players: [{ ...g.players[0], ...p }] } })
})
const delivering: Venture = {
  ideaId: 'own_meals', name: 'Night Shift Meals', stage: 'deliver', evidence: 'cash', spent: 1100, hoursHeld: 2, tests: 0, news: [],
  truth: { need: true, entry: true, control: true, scale: true, time: true },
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
afterEach(() => { act(() => root.unmount()); container.remove() })

describe('The venture page', () => {
  it('leads from an idea to looking for a customer', () => {
    click(/Start a venture/)
    click(/Think of an idea/)
    expect(button(/Turn it down/)).toBeDefined()
    for (const box of container.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')) act(() => box.click())
    click(/^Go ahead$/)
    expect(game().players[0].venture!.stage).toBe('customers')
    expect(button(/Look for a customer/)!.disabled).toBe(true) // the idea was this turn's step
    expect(container.textContent).toContain('One step a turn')
  })

  it('keeps Enter from rolling behind it, and Esc goes back', () => {
    click(/Start a venture/)
    press('Enter')
    expect(game().currentTurnPhase).toBe('idle')
    press('Escape')
    expect(button(/Roll die/)).toBeDefined()
  })

  it('asks twice before dropping', () => {
    change({ venture: delivering })
    expect(container.textContent).toContain('Earns, but needs you')
    click(/Night Shift Meals/)
    click(/Drop this venture/)
    expect(game().players[0].venture).toBeDefined()
    click(/Drop it and lose the \$1,100/)
    expect(game().players[0].venture).toBeUndefined()
  })

  it('keeps the hours tied up when the quadrant changes', () => {
    const f = game().players[0].finances
    change({ venture: delivering, quadrant: 'E', finances: { ...f, incomeSources: [...f.incomeSources, { id: 'venture_p0', label: 'x', monthlyAmount: 375, isPassive: false }] } })
    act(() => useGameStore.setState({ game: { ...game(), currentTurnPhase: 'end_check' } }))
    act(() => useGameStore.getState().dispatch({ type: 'END_TURN' }))
    expect(game().players[0].quadrant).toBe('S')
    expect(game().players[0].freeTimeUnits).toBe(1)
  })

  it('is closed in the middle of a turn, on the Fast Track and to online guests', () => {
    act(() => useGameStore.setState({ game: { ...game(), currentTurnPhase: 'rolling' } }))
    expect(button(/Start a venture/)).toBeUndefined()
    act(() => useGameStore.getState().ventureStep({ do: 'idea' }))
    expect(game().players[0].venture).toBeUndefined()
    act(() => useGameStore.setState({ game: { ...game(), currentTurnPhase: 'idle' } }))
    change({ boardTrack: 'fast_track' })
    expect(button(/Start a venture/)).toBeUndefined()
    expect(checkAction(game(), 'ventureStep', [{ do: 'idea' }])).toBeNull()
  })
})
