import { create } from 'zustand'

// index.html reads the same key before the first paint.
const KEY = 'freedom_street_theme'
const PAGE = { light: '#F5F2E9', dark: '#101A16' }

const deviceIsDark = () => typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches

function saved(): 'light' | 'dark' | null {
  try {
    const value = localStorage.getItem(KEY)
    return value === 'light' || value === 'dark' ? value : null
  } catch { return null }
}

const isDark = () => (saved() ?? (deviceIsDark() ? 'dark' : 'light')) === 'dark'

interface ThemeState {
  dark: boolean
  toggle: () => void
}

export const useThemeStore = create<ThemeState>((set, get) => ({
  dark: isDark(),
  toggle: () => {
    const dark = !get().dark
    try {
      // Back to what the device uses: follow the device again instead of pinning a choice.
      if (dark === deviceIsDark()) localStorage.removeItem(KEY)
      else localStorage.setItem(KEY, dark ? 'dark' : 'light')
    } catch { /* storage blocked: it lasts until the page closes */ }
    set({ dark })
  },
}))

/** Paints the page in the chosen theme, and follows the device until someone chooses. */
export function startTheme() {
  const paint = ({ dark }: ThemeState) => {
    if (dark) document.documentElement.dataset.theme = 'dark'
    else delete document.documentElement.dataset.theme
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? PAGE.dark : PAGE.light)
  }
  paint(useThemeStore.getState())
  useThemeStore.subscribe(paint)
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => useThemeStore.setState({ dark: isDark() }))
}
