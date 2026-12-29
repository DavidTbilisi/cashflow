import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import App from '../../App'
import { useGameStore } from '../../store/gameStore'
import { useTutorialStore } from '../../store/tutorialStore'
import { STARTING_PROFILES } from '../../domain/data/startingProfiles'
import { bigDealCards } from '../../domain/data/cards/bigDealCards'
import { loadGame, saveGame } from '../../utils/persistence'

;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let container: HTMLDivElement
let root: Root
const click = (text: string) => act(() => {
  const button = [...container.querySelectorAll('button')].find((b) => b.textContent === text)
  if (!button) throw new Error(`no "${text}" button`)
  button.click()
})
const game = () => useGameStore.getState().game!

/** Leaves Maya's game saved on this device, partway through a turn. */
function saveMidTurn() {
  useGameStore.getState().initGame([{ name: 'Maya', color: '#fff', profile: STARTING_PROFILES[0] }], 7)
  saveGame({ ...game(), turn: 9, currentTurnPhase: 'action', activeCard: bigDealCards[0] })
  useGameStore.getState().resetGame()
}

beforeEach(() => {
  localStorage.clear()
  useGameStore.getState().resetGame()
  useTutorialStore.getState().skip()
  saveMidTurn()
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
  act(() => root.render(<App />))
})
afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

describe('the main menu button', () => {
  it('saves a half-played turn, and Continue picks it up again', () => {
    click('Continue your game')
    act(() => useGameStore.setState({ game: { ...game(), turn: 10 } })) // played on since the last save
    click('Main menu')
    expect(container.textContent).toContain('Continue your game')
    expect(useGameStore.getState().game).toBeNull()

    click('Continue your game')
    expect(game().turn).toBe(10)
    expect(game().activeCard?.id).toBe(bigDealCards[0].id)
  })

  it('leaves the saved game alone when you quit the tutorial', () => {
    click('Play the tutorial')
    expect(game().players[0].name).toBe('You')
    click('Main menu')
    expect(useTutorialStore.getState().active).toBe(false)
    expect(loadGame()?.players[0].name).toBe('Maya')
  })

  it('does not carry the tutorial’s dice into the next game', () => {
    click('Play the tutorial')
    act(() => useGameStore.getState().forceNextDice([99]))
    click('Main menu')
    act(() => {
      useGameStore.getState().initGame([{ name: 'Anna', color: '#fff', profile: STARTING_PROFILES[0] }], 3)
      useGameStore.getState().dispatch({ type: 'ROLL_DICE' })
    })
    expect(game().lastDiceRoll).not.toEqual([99])
  })
})

it('a tutorial turn never overwrites the saved game', () => {
  click('Play the tutorial')
  act(() => {
    useGameStore.setState({ game: { ...game(), currentTurnPhase: 'end_check' } })
    useGameStore.getState().dispatch({ type: 'END_TURN' })
  })
  expect(game().turn).toBe(2)
  expect(loadGame()?.players[0].name).toBe('Maya')
})
