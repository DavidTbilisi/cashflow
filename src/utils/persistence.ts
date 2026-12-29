import type { GameState } from '../domain/entities/types'

// Keeps the game's old name on purpose: renaming the key would lose players' data.
const KEY = 'cashflow_save'

export function saveGame(state: GameState): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
  } catch {
    // storage full or unavailable — ignore
  }
}

export function loadGame(): GameState | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const state = JSON.parse(raw) as GameState
    state.history ??= {}
    state.turnLog ??= []
    return state
  } catch {
    return null
  }
}

export function clearSave(): void {
  localStorage.removeItem(KEY)
}
