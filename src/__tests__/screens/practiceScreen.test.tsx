import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { CodexScreen } from '../../screens/CodexScreen'
import { practiceCaseFor } from '../../domain/data/practiceCases'
import { principleById } from '../../domain/data/principles'
import { useDiscoveryStore } from '../../store/discoveryStore'
import { useGameStore } from '../../store/gameStore'

;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let container: HTMLDivElement
let root: Root

const button = (label: RegExp) =>
  [...container.querySelectorAll('button')].find((b) => label.test(b.getAttribute('aria-label') ?? b.textContent ?? ''))
const click = (label: RegExp) => {
  const b = button(label)
  expect(b, `no button matching ${label}`).toBeTruthy()
  act(() => b!.click())
}
const title = () => container.querySelector('h1')?.textContent
const text = () => container.textContent ?? ''
const discovered = () => useDiscoveryStore.getState().discovered

function mount(focusId: string | null = null) {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => root.render(<CodexScreen onBack={() => {}} focusId={focusId} />))
}

beforeEach(() => {
  localStorage.clear()
  useDiscoveryStore.getState().reset()
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

const mrMarket = practiceCaseFor('mr-market')!

describe('practice decisions in the Codex', () => {
  it('goes list → case → result → list → Codex', () => {
    mount()
    click(/^Practice$/)
    expect(title()).toBe('Practice decisions')
    expect(text()).toContain('48 decisions')

    click(/^Mr\. Market/)
    expect(title()).toBe('Mr. Market')
    expect(text()).toContain(mrMarket.situation)
    expect(text()).not.toContain(mrMarket.options[0].outcome)

    click(/Choose this option: Use your valuation/)
    expect(text()).toContain(mrMarket.options[0].outcome)
    expect(text()).not.toContain(mrMarket.options[1].outcome)

    click(/^Back to decisions$/)
    expect(title()).toBe('Practice decisions')
    expect(button(/^Mr\. Market/)!.textContent).toContain('Discovered')
    click(/^Back to Codex$/)
    expect(title()).toBe('Wealth Codex')
  })

  it('discovers the principle only through the choice that shows it at work', () => {
    mount('mr-market')
    click(/^Practice this decision$/)
    click(/Choose this option: Treat the quote as the value/)
    expect(discovered()['mr-market']).toBeUndefined()
    expect(button(/^Read principle$/)).toBeUndefined()

    click(/^Try another choice$/)
    click(/Choose this option: Use your valuation/)
    expect(discovered()['mr-market']).toBe(true)
    expect(text()).toContain('Principle discovered: 1 / 54')
    // Announced on the page, so no toast is left waiting for the next game.
    expect(useDiscoveryStore.getState().toastQueue).toEqual([])

    click(/^Read principle$/)
    expect(title()).toBe('Wealth Codex')
    expect(text()).toContain(principleById('mr-market')!.detail)
  })

  it('announces a discovery once', () => {
    useDiscoveryStore.getState().discover(['mr-market'], true)
    mount('mr-market')
    click(/^Practice this decision$/)
    click(/Choose this option: Use your valuation/)
    expect(text()).toContain('Decision result')
    expect(text()).not.toContain('Principle discovered')
  })

  it('returns to the principle when its case was opened from there', () => {
    mount('mr-market')
    click(/^Practice this decision$/)
    click(/^Back$/)
    expect(title()).toBe('Wealth Codex')
    expect(container.querySelector('article')!.textContent).toContain('Mr. Market')
  })

  it('offers no practice for a principle without a case', () => {
    mount('compounding')
    expect(button(/^Practice this decision$/)).toBeUndefined()
  })

  it('leaves the game and the save untouched', () => {
    const before = useGameStore.getState().game
    mount('mr-market')
    click(/^Practice this decision$/)
    click(/Choose this option: Use your valuation/)
    expect(useGameStore.getState().game).toBe(before)
    expect(localStorage.getItem('cashflow_save')).toBeNull()
  })
})
