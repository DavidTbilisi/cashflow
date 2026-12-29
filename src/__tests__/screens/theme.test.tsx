import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const KEY = 'freedom_street_theme'
let device: { dark: boolean; change: () => void }

/** Loads the page fresh, as a visit would. */
async function visit() {
  vi.resetModules()
  const theme = await import('../../theme')
  theme.startTheme()
  return theme.useThemeStore
}
const painted = () => document.documentElement.dataset.theme ?? 'light'

beforeEach(() => {
  localStorage.clear()
  delete document.documentElement.dataset.theme
  device = { dark: false, change: () => {} }
  vi.stubGlobal('matchMedia', () => ({
    get matches() { return device.dark },
    addEventListener: (_: string, listener: () => void) => { device.change = listener },
  }))
})
afterEach(() => vi.unstubAllGlobals())

describe('theme', () => {
  it('follows the device until someone chooses', async () => {
    await visit()
    expect(painted()).toBe('light')
    device.dark = true
    device.change()
    expect(painted()).toBe('dark')
  })

  it('remembers a choice, whatever the device does', async () => {
    (await visit()).getState().toggle()
    expect(painted()).toBe('dark')
    delete document.documentElement.dataset.theme
    await visit()
    expect(painted()).toBe('dark')
    device.change()
    expect(painted()).toBe('dark')
  })

  it('follows the device again after switching back to match it', async () => {
    const store = await visit()
    store.getState().toggle()
    store.getState().toggle()
    expect(localStorage.getItem(KEY)).toBeNull()
    device.dark = true
    device.change()
    expect(painted()).toBe('dark')
  })

  it('ignores a damaged setting', async () => {
    localStorage.setItem(KEY, 'purple')
    await visit()
    expect(painted()).toBe('light')
  })
})
