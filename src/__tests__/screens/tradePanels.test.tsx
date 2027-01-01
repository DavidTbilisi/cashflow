import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { GameScreen } from '../../screens/GameScreen'
import { useGameStore } from '../../store/gameStore'
import { useRoomStore } from '../../online/roomStore'
import { useUIStore } from '../../store/uiStore'
import { STARTING_PROFILES } from '../../domain/data/startingProfiles'
import { applyCardEffect } from '../../domain/services/financialCalc'

;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let container: HTMLDivElement
let root: Root
const game = () => useGameStore.getState().game!
const button = (text: string) => [...container.querySelectorAll('button')].find((b) => b.textContent?.startsWith(text))
const click = (text: string) => act(() => button(text)!.click())
const press = (key: string) => act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true })) })
const seat = (i: number, name: string) => ({ id: `s${i}`, name, job: i, dreamId: 'd', color: '#fff', connected: true, isHost: i === 0 })
const online = (me: string, seats = [seat(0, 'Maya'), seat(1, 'Anna')]) =>
  act(() => useRoomStore.setState({ role: 'guest', code: 'ABC234', phase: 'playing', seats, mySeatId: me }))

beforeEach(() => {
  localStorage.clear()
  useUIStore.getState().closeModal()
  useGameStore.getState().initGame(['Maya', 'Anna'].map((name, i) => ({ name, color: '#fff', profile: STARTING_PROFILES[i] })), 7)
  const shop = { name: 'Corner Shop', assetClass: 'business' as const, purchasePrice: 2000, currentValue: 2000, monthlyPassiveIncome: 100, monthlyExpense: 0, leverageUsed: false, liabilityAmount: 0, cardId: '' }
  useGameStore.setState({ game: { ...game(), players: game().players.map((p, i) => (i ? p : applyCardEffect(p, { type: 'acquire_asset', asset: shop }, 1))) } })
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
  act(() => root.render(<GameScreen />))
})
afterEach(() => {
  act(() => root.unmount())
  container.remove()
  useRoomStore.setState({ role: null, seats: [], mySeatId: null, code: null })
})

function typeCash(value: string) {
  const input = container.querySelector<HTMLInputElement>('input[type=number]')!
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}
function sendOffer() {
  click('Offer a trade')
  act(() => container.querySelector<HTMLInputElement>('input[type=checkbox]')!.click())
  click('Anna pays')
  typeCash('500')
  click('Send the offer')
}

describe('on one device', () => {
  it('offer, hand over, accept', () => {
    sendOffer()
    expect(container.textContent).toContain('hand over the device')
    click('Accept the trade')
    expect(game().players[1].finances.assets.map((a) => a.name)).toEqual(['Corner Shop'])
    expect(container.querySelector('[aria-label="Turn action"]')!.textContent).toContain('Maya traded with Anna')
  })

  it('won’t send until both sides give something', () => {
    click('Offer a trade')
    expect(button('Send the offer')!.disabled).toBe(true)
    act(() => container.querySelector<HTMLInputElement>('input[type=checkbox]')!.click())
    expect(container.textContent).toContain('Ask Anna for something in return.')
    expect(button('Send the offer')!.disabled).toBe(true)
  })

  it('opens with T, closes with Esc, and no key rolls or accepts by accident', () => {
    press('t')
    expect(button('Send the offer')).toBeTruthy()
    press('Enter')
    expect(game().currentTurnPhase).toBe('idle')
    press('Escape')
    expect(button('Send the offer')).toBeFalsy()
    sendOffer()
    press('Enter')
    press('Escape')
    expect(game().currentTurnPhase).toBe('trade')
  })

  it('doesn’t carry an unfinished offer into the next turn', () => {
    press('t')
    act(() => useGameStore.getState().skipTurn())
    expect(useUIStore.getState().modalOpen).toBeNull()
  })
})

describe('online', () => {
  const offered = () => act(() => {
    const give = [game().players[0].finances.assets[0].id]
    useGameStore.getState().offerTrade({ to: 'p1', give, get: [], cash: -500 })
  })

  it('the friend answers on their own screen, whatever page they were on', () => {
    online('s1')
    act(() => useUIStore.getState().setGameView('sheet'))
    offered()
    expect(button('Accept the trade')).toBeTruthy()
    expect(container.textContent).not.toContain('hand over')
    expect(document.title).toMatch(/Trade offer/)
  })

  it('the one who offered waits, and can take it back', () => {
    online('s0')
    offered()
    expect(button('Accept the trade')).toBeFalsy()
    click('Take it back')
    expect(game().trade).toBeNull()
  })

  it('can’t offer to someone who lost connection', () => {
    online('s0', [seat(0, 'Maya'), { ...seat(1, 'Anna'), connected: false }])
    expect(button('Offer a trade')).toBeFalsy()
  })
})
