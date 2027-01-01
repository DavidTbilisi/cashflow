import { DREAMS } from '../data/fastTrack'
import type { AnchorId, GameState, PlayerState } from '../entities/types'
import { computeSummary } from '../services/financialCalc'
import { formatCurrency } from '../../utils/currency'
import { BANKRUPT_REASON } from './winRules'

/** How a finished game ended, for the results page. `principleId` picks its picture. */
export interface Ending {
  kind: 'dream' | 'cashflow_day' | 'last_standing' | 'bankrupt' | 'trapped' | 'over'
  title: string
  detail: string
  principleId: string
}

export interface StoryMoment { turn: number; text: string }

/** What to take from the game: one principle, and how it showed up. */
export interface Takeaway { principleId: string; text: string }

const reachedDayGoal = (p: PlayerState) =>
  p.boardTrack === 'fast_track' && p.cashflowDayGoal > 0 && p.cashflowDayIncome >= p.cashflowDayGoal

/** The Dream this player owns: the chosen one when they have it. */
function ownedDream(game: GameState, player: PlayerState) {
  const ids = player.dreamsOwned.map((spaceId) => game.boardSpaces.find((s) => s.id === spaceId)?.dreamId)
  return DREAMS.find((d) => d.id === (ids.includes(player.dreamId ?? '') ? player.dreamId : player.dreamId == null ? ids[0] : undefined))
}

export function endingOf(game: GameState): Ending {
  const winner = game.players.find((p) => p.id === game.winnerId)
  if (winner) {
    const beaten = !winner.isHuman
    const title = (own: string) => (beaten ? 'Beaten this time' : own)
    const dream = ownedDream(game, winner)
    if (dream) {
      return { kind: 'dream', title: title('A dream come true'), detail: `${winner.name} bought their Dream: ${dream.label}. ${dream.description}`, principleId: 'passive-income-freedom' }
    }
    if (reachedDayGoal(winner)) {
      return { kind: 'cashflow_day', title: title('Financial freedom'), detail: `${winner.name} grew their CASHFLOW Day income to ${formatCurrency(winner.cashflowDayIncome)}, past the ${formatCurrency(winner.cashflowDayGoal)} goal.`, principleId: 'fastlane-equation' }
    }
    return { kind: 'last_standing', title: title('Last one standing'), detail: `${winner.name} won by staying in the game when everyone else was out.`, principleId: 'getting-vs-staying-wealthy' }
  }
  const why = game.failureReason ?? ''
  if (why === BANKRUPT_REASON) return { kind: 'bankrupt', title: 'Out of money', detail: why, principleId: 'debt-spiral' }
  if (why.startsWith('Trapped')) return { kind: 'trapped', title: 'Stuck in the Rat Race', detail: why, principleId: 'rat-race' }
  return { kind: 'over', title: 'Game over', detail: why, principleId: 'luck-and-risk' }
}

/** What the player bought on a turn, if they still own it and it pays. */
const boughtOn = (player: PlayerState, turn: number) =>
  player.finances.assets.find((a) => a.acquiredAtTurn === turn && a.monthlyPassiveIncome > 0)?.name

/** Why this player's own game ended early, or undefined if it didn't. */
function lostBecause(game: GameState, player: PlayerState): string | undefined {
  if (player.out) return player.outReason ?? 'Out of the game.'
  // At a shared table the failure belongs to whoever is out, not to the players still in.
  return game.status === 'completed_fail' && game.players.length === 1 ? game.failureReason ?? undefined : undefined
}

/** One player's game as a few dated moments, oldest first. */
export function storyOf(game: GameState, player: PlayerState): StoryMoment[] {
  const history = game.history[player.id] ?? []
  const moments: StoryMoment[] = []
  const add = (turn: number | undefined, text: string) => { if (turn !== undefined) moments.push({ turn, text }) }

  add(1, player.profession ? `Started out with a job: ${player.profession}.` : 'Started out in the Rat Race.')

  const first = history.find((h) => h.passiveIncome > 0)
  const from = (turn: number) => { const name = boughtOn(player, turn); return name ? ` from ${name}` : '' }
  if (first) add(first.turn, `First passive income: ${formatCurrency(first.passiveIncome)} a month${from(first.turn)}.`)

  // The biggest jump after that first one, whether an asset, a card or a promotion caused it.
  const jump = history.reduce<{ turn: number; by: number } | undefined>((top, h, i) => {
    const by = i > 0 ? h.passiveIncome - history[i - 1].passiveIncome : 0
    return h !== first && by > (top?.by ?? 0) ? { turn: h.turn, by } : top
  }, undefined)
  if (jump) add(jump.turn, `Biggest step: ${formatCurrency(jump.by)} more passive income a month${from(jump.turn)}.`)

  const worst = history.reduce<(typeof history)[number] | undefined>((low, h) => (h.cashFlow < (low?.cashFlow ?? 0) ? h : low), undefined)
  if (worst) add(worst.turn, `Toughest month: spending ${formatCurrency(-worst.cashFlow)} more than came in.`)

  const safe = player.anchors.find((a) => a.anchorId === 'safe' && a.unlocked)
  add(safe?.unlockedAtTurn, 'Six months of expenses saved.')
  add(player.fastTrackTurn, 'Left the Rat Race for the Fast Track.')

  moments.sort((a, b) => a.turn - b.turn)

  const lost = lostBecause(game, player)
  const lastTurn = player.outTurn ?? game.turn
  if (player.id === game.winnerId) {
    const { kind } = endingOf(game)
    moments.push({ turn: game.turn, text: kind === 'dream' ? `Bought their Dream: ${ownedDream(game, player)!.label}.` : kind === 'cashflow_day' ? 'Reached the CASHFLOW Day goal.' : 'Won as the last one standing.' })
  } else if (lost) {
    moments.push({ turn: lastTurn, text: lost === BANKRUPT_REASON ? 'Went bankrupt.' : lost.startsWith('Trapped') ? 'Trapped in the Rat Race.' : lost === 'They left.' ? 'Left the game.' : lost })
  }
  return moments
}

const NEXT_STEP: Record<AnchorId, Takeaway> = {
  door: { principleId: 'specific-knowledge', text: 'Next time, start with the Door: income that arrives every month.' },
  scale: { principleId: 'pay-yourself-first', text: 'Next time, start with the Scale: end three turns in a row with money left over.' },
  safe: { principleId: 'emergency-buffer', text: 'The next step was the Safe: six months of expenses in cash.' },
  chain: { principleId: 'good-vs-bad-debt', text: 'The next step was the Chain: a loan that buys something which pays it back.' },
  engine: { principleId: 'passive-income-ladder', text: 'The next step was the Engine: a first investment that pays every month.' },
  shield: { principleId: 'passive-income-freedom', text: 'The next step was the Shield: passive income that covers half of your expenses.' },
}

export function takeawayOf(game: GameState, player: PlayerState): Takeaway | null {
  const lost = lostBecause(game, player)
  if (lost === 'They left.') return null
  if (lost === BANKRUPT_REASON) return { principleId: 'room-for-error', text: 'Next time, keep more cash back before you borrow or buy, so one bad turn can’t end the game.' }
  if (lost?.startsWith('Trapped')) return { principleId: 'lifestyle-creep', text: 'Next time, skip the wants and pay off a loan early, so income stays above expenses.' }

  // Outlasting everyone isn't freedom yet, so that winner gets their next step below instead.
  if (player.id === game.winnerId && endingOf(game).kind !== 'last_standing') {
    const passive = computeSummary(player.finances).totalPassiveIncome
    const [best] = player.finances.incomeSources.filter((source) => source.isPassive).sort((a, b) => b.monthlyAmount - a.monthlyAmount)
    if (!best || passive <= 0) return { principleId: 'getting-vs-staying-wealthy', text: 'Staying in the game was enough to win it.' }
    const share = Math.min(100, Math.round((best.monthlyAmount / passive) * 100))
    if (player.finances.assets.some((a) => a.id === best.assetId && a.isProductocracy)) {
      return { principleId: 'productocracy', text: `${best.label} passed every test, then brought in ${share}% of the passive income.` }
    }
    return share >= 50
      ? { principleId: 'tails-drive-everything', text: `One source did most of the work: ${best.label} brought in ${share}% of the passive income.` }
      : { principleId: 'diversification', text: `Nothing carried this game alone. Even the biggest source, ${best.label}, was only ${share}% of the passive income.` }
  }

  if (player.boardTrack === 'fast_track') {
    const short = player.cashflowDayGoal - player.cashflowDayIncome
    return { principleId: 'fastlane-equation', text: `So close: ${formatCurrency(Math.max(0, short))} more CASHFLOW Day income would have won it.` }
  }
  const next = player.anchors.find((a) => !a.unlocked)
  return next ? NEXT_STEP[next.anchorId] : { principleId: 'passive-income-freedom', text: 'Every anchor was secured. The Fast Track was the next step.' }
}
