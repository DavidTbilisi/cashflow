import type { FinancialStatement, PlayerState } from '../entities/types'
import { checkBankruptcy, maxBankLoan, sellAsset } from '../services/financialCalc'
import { absorbLoss } from './profitFirst'

/** An asset the bank will take right now, for half of what was paid down on it. */
export interface RescueSale {
  assetId: string
  assetName: string
  cash: number
  /** Monthly income lost with the asset. */
  income: number
}

/** Cover an overdraft from the sealed Tax and Profit envelopes, as card losses already do. */
export function openEnvelopes(fin: FinancialStatement): FinancialStatement {
  return fin.cashBalance < 0 ? absorbLoss({ ...fin, cashBalance: 0 }, -fin.cashBalance) : fin
}

/** The loan that brings cash back to zero or more, or 0 when the bank won't lend that much. */
export function rescueLoan(player: PlayerState): number {
  if (player.boardTrack !== 'rat_race' || player.finances.cashBalance >= 0) return 0
  const needed = Math.ceil(-player.finances.cashBalance / 1000) * 1000
  return needed <= maxBankLoan(player) ? needed : 0
}

/** What the bank would take, most cash first. */
export function rescueSales(player: PlayerState): RescueSale[] {
  return player.finances.assets
    .map((a) => ({
      assetId: a.id,
      assetName: a.name,
      cash: Math.round((a.purchasePrice - a.liabilityAmount) / 2),
      income: a.monthlyPassiveIncome - a.monthlyExpense,
    }))
    .filter((s) => s.cash > 0)
    .sort((a, b) => b.cash - a.cash)
}

/** Hand an asset to the bank: its loan goes with it, and half the down payment comes back. */
export function sellToBank(player: PlayerState, assetId: string): PlayerState {
  const sale = rescueSales(player).find((s) => s.assetId === assetId)
  if (!sale) return player
  const owed = player.finances.liabilities.find((l) => l.assetId === assetId)?.totalOwed ?? 0
  return sellAsset(player, assetId, sale.cash + owed)
}

/** Can borrowing, or selling assets (largest first) and then borrowing, still save this player? */
export function canBeRescued(player: PlayerState): boolean {
  let p = player
  while (checkBankruptcy(p.finances)) {
    if (rescueLoan(p) > 0) return true
    const [next] = rescueSales(p)
    if (!next) return false
    p = sellToBank(p, next.assetId)
  }
  return true
}
