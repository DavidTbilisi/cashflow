import { create } from 'zustand'

/** Chrome and Edge fire this when the game can be installed; TypeScript doesn't know it yet. */
interface InstallPrompt extends Event {
  prompt: () => Promise<{ outcome: 'accepted' | 'dismissed' }>
}

interface PwaState {
  /** A newer version is downloaded and waits to be switched on. */
  updateReady: boolean
  /** How this browser installs the game, or null when it can't or already has. */
  install: 'prompt' | 'ios' | null
  update: () => void
  promptInstall: () => Promise<void>
}

let registration: ServiceWorkerRegistration | undefined
let installPrompt: InstallPrompt | null = null

export const usePwaStore = create<PwaState>((set) => ({
  updateReady: false,
  install: null,

  update: () => {
    const waiting = registration?.waiting
    // Another tab may have switched it on already, and then a reload is all that's left.
    if (!waiting) return location.reload()
    // Only the page that asked reloads: a game in another tab carries on undisturbed.
    navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true })
    waiting.postMessage({ type: 'SKIP_WAITING' })
  },

  promptInstall: async () => {
    const prompt = installPrompt
    if (!prompt) return
    // The browser lets each prompt be shown once, and sends a new one if it was dismissed.
    installPrompt = null
    set({ install: null })
    await prompt.prompt()
  },
}))

/** Looks for a newer version now; `updateReady` turns true once it is downloaded. */
export function checkForUpdate() {
  registration?.update().catch(() => { /* offline: keep playing this version */ })
}

/** Makes the game installable and playable offline. */
export function startPwa() {
  watchInstall()
  if ('serviceWorker' in navigator) void register()
}

async function register() {
  try {
    registration = await navigator.serviceWorker.register('./sw.js')
  } catch {
    return // blocked, as in some private windows: the game still works online
  }
  const reg = registration
  // With no controller this is the first visit, so what's installing isn't an update.
  const ready = () => { if (reg.waiting && navigator.serviceWorker.controller) usePwaStore.setState({ updateReady: true }) }
  ready()
  reg.addEventListener('updatefound', () => reg.installing?.addEventListener('statechange', ready))
  // An installed game can stay open for days, so look again each time it comes back.
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkForUpdate() })
}

function watchInstall() {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    installPrompt = e as InstallPrompt
    usePwaStore.setState({ install: 'prompt' })
  })
  window.addEventListener('appinstalled', () => {
    installPrompt = null
    usePwaStore.setState({ install: null })
  })
  // iPhones and iPads never offer it themselves. An iPad calls itself a Mac, but has a touch screen.
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
  const installed = matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone
  if (ios && !installed) usePwaStore.setState({ install: 'ios' })
}
