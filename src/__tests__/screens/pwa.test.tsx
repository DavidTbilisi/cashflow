import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import App from '../../App'
import { checkForUpdate, startPwa, usePwaStore } from '../../pwa'
import { useGameStore } from '../../store/gameStore'

;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

/** A service worker registration with only the parts the game uses. */
class FakeRegistration extends EventTarget {
  installing: EventTarget | null = null
  waiting: { postMessage: ReturnType<typeof vi.fn> } | null = null
  update = vi.fn(() => Promise.resolve())
  /** A version finishes downloading and waits. */
  download() {
    const worker = this.installing = new EventTarget()
    this.dispatchEvent(new Event('updatefound'))
    this.installing = null
    this.waiting = { postMessage: vi.fn() }
    worker.dispatchEvent(new Event('statechange'))
  }
}

let reg: FakeRegistration
let workers: EventTarget & { controller: object | null; register: ReturnType<typeof vi.fn> }
let container: HTMLDivElement
let root: Root
const button = (text: string) => [...container.querySelectorAll('button')].find((b) => b.textContent === text)
const click = (text: string) => act(async () => button(text)!.click())
const start = () => act(async () => startPwa())

beforeEach(() => {
  localStorage.clear()
  useGameStore.getState().resetGame()
  usePwaStore.setState({ updateReady: false, install: null })
  reg = new FakeRegistration()
  workers = Object.assign(new EventTarget(), { controller: {}, register: vi.fn(() => Promise.resolve(reg)) })
  Object.defineProperty(navigator, 'serviceWorker', { value: workers, configurable: true })
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
  act(() => root.render(<App />))
})
afterEach(() => {
  act(() => root.unmount())
  container.remove()
  delete (navigator as { serviceWorker?: unknown }).serviceWorker
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('updates', () => {
  it('says nothing on the first visit', async () => {
    workers.controller = null
    await start()
    act(() => reg.download())
    expect(button('Update now')).toBeUndefined()
  })

  it('offers a version that was already waiting', async () => {
    reg.waiting = { postMessage: vi.fn() }
    await start()
    expect(button('Update now')).toBeDefined()
  })

  it('switches only when asked', async () => {
    await start()
    act(() => reg.download())
    expect(reg.waiting!.postMessage).not.toHaveBeenCalled()
    await click('Update now')
    expect(reg.waiting!.postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' })
  })

  it('does not interrupt a game', async () => {
    await start()
    await click('New game')
    const go = [...container.querySelectorAll('button')].find((b) => /^Start/.test(b.textContent ?? ''))!
    await act(async () => go.click())
    expect(useGameStore.getState().game?.status).toBe('in_progress')
    act(() => reg.download())
    expect(usePwaStore.getState().updateReady).toBe(true)
    expect(button('Update now')).toBeUndefined()
  })

  it('stays quiet when a check fails offline', async () => {
    await start()
    reg.update.mockRejectedValueOnce(new Error('offline'))
    checkForUpdate()
    await Promise.resolve()
    expect(reg.update).toHaveBeenCalled()
  })

  it('keeps working when the browser blocks service workers', async () => {
    workers.register.mockRejectedValueOnce(new Error('blocked'))
    await start()
    expect(button('New game')).toBeDefined()
  })
})

describe('installing', () => {
  it('shows the button only once the browser allows it, and uses the prompt once', async () => {
    await start()
    expect(button('Install the app')).toBeUndefined()
    const prompt = vi.fn(() => Promise.resolve({ outcome: 'dismissed' }))
    act(() => { window.dispatchEvent(Object.assign(new Event('beforeinstallprompt'), { prompt })) })
    await click('Install the app')
    expect(prompt).toHaveBeenCalledTimes(1)
    expect(button('Install the app')).toBeUndefined()
  })

  it('explains how on an iPhone, but not inside the installed app', async () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)')
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    await start()
    expect(container.textContent).not.toContain('Add to Home Screen')
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    await start()
    expect(container.textContent).toContain('Add to Home Screen')
  })
})
