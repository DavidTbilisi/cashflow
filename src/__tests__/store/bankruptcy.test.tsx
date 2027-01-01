import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { useGameStore } from '../../store/gameStore'
import { useUIStore } from '../../store/uiStore'
import { GameScreen } from '../../screens/GameScreen'
import { buildActiveShortcuts, type ShortcutActions } from '../../hooks/gameShortcuts'
import { checkAction } from '../../online/protocol'
import { computeSummary, maxBankLoan } from '../../domain/services/financialCalc'
import type { Asset, PlayerState } from '../../domain/entities/types'
import { makeFinances, makeGame, makePlayer } from '../fixtures'

;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const s = () => useGameStore.getState()
const game = () => s().game!
const me = () => game().players[0]

const asset = (id: string, price: number, loan: number, income: number): Asset => ({
  id, name: id, assetClass: 'real_estate', purchasePrice: price, currentValue: price, monthlyPassiveIncome: income,
  monthlyExpense: 0, leverageUsed: loan > 0, liabilityAmount: loan, acquiredAtTurn: 1, cardId: '',
})
const mortgage = { id: 'home', label: 'Mortgage', totalOwed: 200_000, monthlyPayment: 0 }

/** Salary 4,000 and expenses 1,500 by default, so the bank lends up to 24,000. */
function endTurnWith(finances: Parameters<typeof makeFinances>[0], others: PlayerState[] = [], extra: Partial<PlayerState> = {}) {
  const player = makePlayer({ finances: makeFinances({ liabilities: [mortgage], ...finances }), ...extra })
  useGameStore.setState({ game: { ...makeGame(), players: [player, ...others], currentTurnPhase: 'end_check' } })
  s().dispatch({ type: 'END_TURN' })
}

describe('avoiding bankruptcy', () => {
  beforeEach(() => localStorage.clear())

  it('pauses the turn instead of ending the game, and counts it only once', () => {
    endTurnWith({ cashBalance: -2500 })
    expect(game()).toMatchObject({ status: 'in_progress', currentTurnPhase: 'rescue', turn: 1 })
    expect(game().history.p0 ?? []).toHaveLength(0)

    s().takeRescueLoan()
    expect(me().finances.cashBalance).toBe(500)
    expect(computeSummary(me().finances).monthlyCashFlow).toBe(2200)
    expect(game().currentTurnPhase).toBe('end_check')

    s().dispatch({ type: 'END_TURN' })
    expect(game()).toMatchObject({ status: 'in_progress', currentTurnPhase: 'idle', turn: 2 })
    expect(game().history.p0).toHaveLength(1)
  })

  it('uses sealed savings first', () => {
    endTurnWith({ cashBalance: -2500, taxAccount: 2000, profitAccount: 1000 })
    expect(me().finances).toMatchObject({ cashBalance: 0, taxAccount: 0, profitAccount: 500 })
    expect(game()).toMatchObject({ status: 'in_progress', currentTurnPhase: 'idle' })
  })

  it('sells an asset for half the down payment, with its loan', () => {
    const house = asset('House', 90_000, 30_000, 400)
    endTurnWith({
      cashBalance: -28_000,
      assets: [house],
      incomeSources: [{ id: 'sal', label: 'Salary', monthlyAmount: 4000, isPassive: false }, { id: 'rent_in', label: 'House', monthlyAmount: 400, isPassive: true, assetId: 'House' }],
      liabilities: [mortgage, { id: 'house_loan', label: 'House loan', totalOwed: 30_000, monthlyPayment: 0, assetId: 'House' }],
    })
    s().takeRescueLoan() // 28,000 is within the limit while the house still earns
    expect(me().finances.cashBalance).toBe(0)

    endTurnWith({ cashBalance: -29_000, assets: [house], liabilities: [mortgage, { id: 'house_loan', label: 'House loan', totalOwed: 30_000, monthlyPayment: 0, assetId: 'House' }] })
    s().takeRescueLoan() // over the limit: refused
    expect(game().currentTurnPhase).toBe('rescue')
    s().sellToBank('House')
    expect(me().finances.cashBalance).toBe(1000)
    expect(me().finances.assets).toHaveLength(0)
    expect(me().finances.liabilities).toEqual([mortgage])
    expect(game().currentTurnPhase).toBe('end_check')
  })

  it('goes straight to bankruptcy when nothing could help', () => {
    endTurnWith({ cashBalance: -60_000, assets: [asset('Shed', 2000, 0, 0)] })
    expect(game().status).toBe('completed_fail')
    expect(game().failureReason).toMatch(/bankrupt/i)
  })

  it('offers a sale but no loan on the Fast Track', () => {
    endTurnWith({ cashBalance: -900, assets: [asset('Shed', 2000, 0, 0)] }, [], { boardTrack: 'fast_track' })
    s().takeRescueLoan()
    expect(game().currentTurnPhase).toBe('rescue')
    s().sellToBank('Shed')
    expect(me().finances.cashBalance).toBe(100)
  })

  it('giving up ends a solo game, and only drops the player from a shared one', () => {
    endTurnWith({ cashBalance: -2500 })
    s().giveUp()
    expect(game().status).toBe('completed_fail')

    endTurnWith({ cashBalance: -2500 }, [makePlayer({ id: 'p1' }), makePlayer({ id: 'p2' })])
    s().giveUp()
    expect(game()).toMatchObject({ status: 'in_progress', currentPlayerIndex: 1, currentTurnPhase: 'idle' })
    expect(me().out).toBe(true)
  })

  it('does nothing outside the rescue step', () => {
    useGameStore.setState({ game: makeGame() })
    const before = game()
    s().takeRescueLoan(); s().sellToBank('x'); s().giveUp()
    expect(game()).toBe(before)
  })
})

describe('the bank’s limit', () => {
  it('lends only while cash flow stays above zero', () => {
    expect(maxBankLoan(makePlayer())).toBe(24_000)
    expect(maxBankLoan(makePlayer({ finances: makeFinances({ incomeSources: [] }) }))).toBe(0)
    useGameStore.setState({ game: makeGame() })
    s().takeLoan(25_000)
    expect(me().finances.liabilities).toHaveLength(0)
    s().takeLoan(24_000)
    expect(computeSummary(me().finances).monthlyCashFlow).toBe(100)
  })
})

describe('the rescue prompt', () => {
  let container: HTMLDivElement
  let root: Root
  beforeEach(() => {
    localStorage.clear()
    useUIStore.getState().closeModal()
    endTurnWith({ cashBalance: -2500, assets: [asset('Shed', 2000, 0, 50)] })
    container = document.body.appendChild(document.createElement('div'))
    root = createRoot(container)
    act(() => root.render(<GameScreen />))
  })
  afterEach(() => { act(() => root.unmount()); container.remove() })
  const button = (label: RegExp) => [...container.querySelectorAll('button')].find((b) => label.test(b.textContent ?? ''))!

  it('takes the place of the turn card, and borrows on click', () => {
    expect(button(/Sell Shed/)).toBeTruthy()
    expect(button(/End turn/)).toBeUndefined()
    act(() => button(/Borrow \$3,000/).click())
    expect(me().finances.cashBalance).toBe(500)
    expect(button(/End turn/)).toBeTruthy()
  })

  it('has a key for the loan and none for giving up', () => {
    endTurnWith({ cashBalance: -2500 })
    expect(buildActiveShortcuts(game(), null, {} as ShortcutActions).map((k) => k.id)).toEqual(['primary'])
  })

  it('works for a guest in an online room', () => {
    endTurnWith({ cashBalance: -2500 })
    expect(checkAction(game(), 'takeRescueLoan', [])).toEqual([])
    expect(checkAction(game(), 'sellToBank', ['Shed'])).toEqual(['Shed'])
    expect(checkAction(game(), 'sellToBank', [5])).toBeNull()
    expect(checkAction({ ...game(), currentTurnPhase: 'idle' }, 'sellToBank', ['Shed'])).toBeNull()
  })
})
