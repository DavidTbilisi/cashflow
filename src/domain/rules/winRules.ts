import type { GameState, PlayerState } from '../entities/types'
import { computeSummary, checkBankruptcy } from '../services/financialCalc'
import { allAnchorsUnlocked } from './anchorRules'
import { hasSelfSufficientProductocracy } from './productocracy'

export type WinResult =
  | { status: 'continue' }
  | { status: 'win'; reason: string; winnerId: string }
  | { status: 'fail'; reason: string; loserId: string }

/** Own turns in a row without positive cash flow that lose the game in the Rat Race. */
export const TRAPPED_TURNS = 3

const isTrapped = (player: PlayerState) =>
  player.boardTrack === 'rat_race' && computeSummary(player.finances).monthlyCashFlow <= 0

/** Count the turn this player just ended toward being trapped, or start over if they earn more than they spend. */
export function countTrappedTurn(player: PlayerState): PlayerState {
  return { ...player, turnsStuckInRatRace: isTrapped(player) ? player.turnsStuckInRatRace + 1 : 0 }
}

/** Turns left (this one included) to get cash flow above zero, or null when the player isn't in danger. */
export function trappedTurnsLeft(player: PlayerState): number | null {
  return isTrapped(player) ? Math.max(1, TRAPPED_TURNS - player.turnsStuckInRatRace) : null
}

/**
 * Rulebook page 5: you may leave the Rat Race at the start of any turn on which
 * your Passive Income is greater than your Total Expenses.
 */
export function canEnterFastTrack(player: PlayerState): boolean {
  if (player.boardTrack !== 'rat_race') return false
  // Unscripted: a single self-sufficient productocracy is escape velocity on its own —
  // you don't need to stack a portfolio of small deals to clear the Rat Race.
  if (hasSelfSufficientProductocracy(player)) return true
  const s = computeSummary(player.finances)
  return s.totalPassiveIncome > s.totalMonthlyExpenses
}

export function evaluateWinConditions(state: GameState): WinResult {
  for (const player of state.players) {
    if (player.out) continue
    const summary = computeSummary(player.finances)
    const onFastTrack = player.boardTrack === 'fast_track'

    // ── Official Fast Track victories (rulebook "How to Win") ──
    // Buying your *chosen* Dream wins (if no dream was chosen, any owned Dream counts).
    const ownsChosenDream =
      player.dreamsOwned.length > 0 &&
      (player.dreamId == null ||
        player.dreamsOwned.some((spaceId) => state.boardSpaces.find((s) => s.id === spaceId)?.dreamId === player.dreamId))
    if (onFastTrack && ownsChosenDream) {
      return { status: 'win', reason: 'Bought their Dream on the Fast Track!', winnerId: player.id }
    }
    if (onFastTrack && player.cashflowDayGoal > 0 && player.cashflowDayIncome >= player.cashflowDayGoal) {
      return { status: 'win', reason: 'Reached +$50,000 CASHFLOW Day income on the Fast Track!', winnerId: player.id }
    }

    // ── Custom victory paths (kept from the original design) ──
    if (allAnchorsUnlocked(player)) {
      return { status: 'win', reason: 'All six financial anchors established!', winnerId: player.id }
    }
    if ((player.quadrant === 'B' || player.quadrant === 'I') && onFastTrack) {
      return { status: 'win', reason: 'Reached the B/I quadrant on the Fast Track!', winnerId: player.id }
    }

    // ── Failure ──
    if (checkBankruptcy(player.finances)) {
      return { status: 'fail', reason: 'Bankruptcy — net worth dropped below zero.', loserId: player.id }
    }
    if (player.turnsStuckInRatRace >= TRAPPED_TURNS && player.boardTrack === 'rat_race') {
      return { status: 'fail', reason: 'Trapped in the Rat Race — expenses used up all the income for three turns in a row.', loserId: player.id }
    }
  }

  return { status: 'continue' }
}
