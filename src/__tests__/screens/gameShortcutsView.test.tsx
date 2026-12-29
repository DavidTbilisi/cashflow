import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { GameScreen } from '../../screens/GameScreen'
import { useGameStore } from '../../store/gameStore'
import { useUIStore } from '../../store/uiStore'
import { STARTING_PROFILES } from '../../domain/data/startingProfiles'

;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let container: HTMLDivElement
let root: Root

const press = (key: string, target: EventTarget = window) =>
  act(() => { target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })) })
const phase = () => useGameStore.getState().game?.currentTurnPhase

beforeEach(() => {
  localStorage.clear()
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

describe('GameScreen — keys only play the turn while the table is showing', () => {
  it('rolls with Enter on the table', () => {
    press('Enter')
    expect(phase()).toBe('rolling')
  })

  for (const view of ['sheet', 'codex'] as const) {
    it(`ignores Enter on the ${view} page and returns to the table with Escape`, () => {
      act(() => {
        useUIStore.getState().setGameView(view)
        // Same tick as the switch: nothing has re-rendered yet.
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
      })
      press('Enter')
      expect(phase()).toBe('idle')
      press('Escape')
      expect(useUIStore.getState().gameView).toBe('table')
      press('Enter')
      expect(phase()).toBe('rolling')
    })
  }

  it('leaves Enter to a focused button', () => {
    const tab = [...container.querySelectorAll('button')].find((b) => /Financial sheet/.test(b.textContent ?? ''))!
    press('Enter', tab)
    expect(phase()).toBe('idle')
  })
})
