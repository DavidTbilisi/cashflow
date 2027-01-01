import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import App from '../../App'
import { DEFAULT_SETTINGS } from '../../domain/planner/data'
import { usePlannerStore } from '../../store/plannerStore'

;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let container: HTMLDivElement
let root: Root
const plan = () => usePlannerStore.getState().plans[0]
const click = (label: RegExp, within: ParentNode = container) => act(() => {
  [...within.querySelectorAll('button')].find((b) => label.test(b.textContent ?? ''))!.click()
})
const field = (label: string) => {
  const l = [...container.querySelectorAll('label')].find((x) => x.textContent === label)!
  return document.getElementById(l.htmlFor) as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
}
const fill = (label: string, value: string) => act(() => {
  const el = field(label)
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value')!.set!.call(el, value)
  el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }))
})

beforeEach(() => {
  localStorage.clear()
  usePlannerStore.setState({ plans: [], settings: DEFAULT_SETTINGS, settingsSet: false })
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => root.render(<App />))
  click(/Plan your own business/)
})
afterEach(() => { act(() => root.unmount()); container.remove() })

describe('The planner page', () => {
  it('plans a business from the menu to a monthly result', () => {
    fill('What you need a month', '1000')
    click(/^New business$/)
    fill('Name of the business', 'Violin lessons')
    fill('Add an income line', 'service')
    click(/Count the money/)
    fill('Price', '12.5')
    fill('Hours of work a week', '12')
    fill('Tax rate on profit', '10')
    expect(plan().rungs[0]).toMatchObject({ price: 12.5, units: 1, hoursPerWeek: 12 })
    expect(plan().tax.manualRate).toBeCloseTo(0.1)
    expect(container.querySelector('[aria-label="Your position"]')!.textContent).toContain('585 USD')
    expect(container.querySelector('[aria-label="Your position"]')!.textContent).toContain('59%')
    click(/All businesses/)
    expect(container.textContent).toContain('Violin lessons')
  })

  it('opens each stage without an error, even on an empty plan', () => {
    click(/^New business$/)
    for (const name of [/Count the money/, /Make the first sale/, /Build the offers/, /Hand it over/, /Decide/, /Check the idea/]) {
      click(name, container.querySelector('nav')!)
      expect(container.querySelector('h2')!.textContent).toMatch(name)
    }
  })

  it('clears an answer when it is pressed again', () => {
    click(/^New business$/)
    const pain = container.querySelector('[role="group"][aria-label="1. Pain"]')!
    click(/^Clear$/, pain)
    expect(plan().questions.pain.state).toBe('pass')
    click(/^Clear$/, pain)
    expect(plan().questions.pain.state).toBe('unset')
  })

  it('shows an example that cannot be changed, and starts a plan from it', () => {
    click(/Maths exam course/)
    expect(usePlannerStore.getState().plans).toHaveLength(0)
    expect(container.querySelector('fieldset')!.disabled).toBe(true)
    expect(container.textContent).not.toContain('You are here')
    click(/Start from this example/)
    expect(plan()).toMatchObject({ name: 'Maths exam course', evidence: null })
    expect(container.querySelector('fieldset')!.disabled).toBe(false)
    expect(container.textContent).toContain('You are here')
  })

  it('has a picture for every example and every part of every stage', () => {
    const missing = () => [...container.querySelectorAll('img')].filter((i) => !i.getAttribute('src')).length
    const examples = container.querySelectorAll('[aria-label="Examples"] button')
    expect([...examples].every((b) => b.querySelector('img'))).toBe(true)
    expect(missing()).toBe(0)
    click(/Maths exam course/)
    for (const tile of container.querySelectorAll<HTMLButtonElement>('nav[aria-label="Stages"] button')) {
      act(() => tile.click())
      expect([...container.querySelectorAll('fieldset section')].every((s) => s.querySelector('img'))).toBe(true)
      expect(missing()).toBe(0)
    }
  })

  it('asks before deleting', () => {
    click(/^New business$/)
    click(/^Delete$/)
    expect(usePlannerStore.getState().plans).toHaveLength(1)
    click(/for good/)
    expect(usePlannerStore.getState().plans).toHaveLength(0)
    expect(container.textContent).toContain('No businesses yet')
  })
})
