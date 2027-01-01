import type { Card, NECSTAnswers } from '../entities/types'
import { VENTURE_FACTS, type FactPair } from '../data/ventureFacts'
import { VENTURE_IDEAS } from '../data/ventureIdeas'
import { createRng } from '../../utils/randomSeed'

export const NECST_QUESTIONS = [
  { key: 'need' as const, question: 'Is there a real market need — proven demand beyond your own excitement?' },
  { key: 'entry' as const, question: 'Is the barrier to entry high enough that competitors cannot copy this in a week?' },
  { key: 'control' as const, question: 'Do you own the platform, pricing, and data — not dependent on a third party?' },
  { key: 'scale' as const, question: 'Can it serve 10× more customers without requiring 10× more of your time?' },
  { key: 'time' as const, question: 'Does the income survive a 3-month absence — the Time Commandment test?' },
]

export function scoreNECST(answers: NECSTAnswers, threshold = 3): { passed: boolean; score: number } {
  const score = Object.values(answers).filter(Boolean).length
  return { passed: score >= threshold, score }
}

/** The facts about a venture, whether it was drawn as a card or is the player's own idea. */
const factPairs = (id: string): Record<keyof NECSTAnswers, FactPair> | undefined =>
  VENTURE_FACTS[id] ?? VENTURE_IDEAS.find((i) => i.id === id)?.facts

const KEYS = NECST_QUESTIONS.map((q) => q.key)

/** Why a weak fact doesn't meet its criterion. */
const WEAKNESS: Record<keyof NECSTAnswers, string> = {
  need: 'interest isn’t the same as customers who pay and come back',
  entry: 'what is easy for you to start is easy for others to copy',
  control: 'someone else can change the terms or cut you off',
  scale: 'more customers would take more of your hours',
  time: 'the income depends on you being there',
}

/**
 * Decide how good a newly drawn venture really is. Half are sound; the rest fall one or
 * two criteria short. The same seed and turn always give the same venture.
 */
export function dealVenture(card: Card, seed: number, turn: number): Card {
  if (!card.requiresNECST || !factPairs(card.id)) return card
  const rng = createRng((seed ^ Math.imul(turn, 0x9e3779b1)) >>> 0)
  const pick = (n: number) => Math.floor(rng() * n)
  const bar = card.necstPassThreshold ?? 3
  let strong = rng() < 0.5 ? bar + pick(KEYS.length - bar + 1) : Math.max(0, bar - 1 - pick(2))
  const truth = {} as NECSTAnswers
  // Hand out the strong facts at random: each key gets one with (left to give) / (keys left) odds.
  KEYS.forEach((key, i) => {
    truth[key] = rng() * (KEYS.length - i) < strong
    if (truth[key]) strong--
  })
  return { ...card, necstTruth: truth }
}

/** The fact to show for each criterion, or null for a venture that was drawn without any. */
export function ventureFacts(card: Card): Record<keyof NECSTAnswers, string> | null {
  const pairs = factPairs(card.id)
  const truth = card.necstTruth
  if (!pairs || !truth) return null
  return Object.fromEntries(KEYS.map((k) => [k, truth[k] ? pairs[k].strong : pairs[k].weak])) as Record<keyof NECSTAnswers, string>
}

/** What going ahead with a weak venture costs. */
export function ventureLoss(card: Card): number {
  return card.effects
    .flatMap((e) => (e.type === 'necst_gate' ? e.onFail : []))
    .reduce((sum, e) => sum + (e.type === 'cash_loss' ? e.amount : 0), 0)
}

export interface VentureVerdict {
  outcome: 'works' | 'fails' | 'turned_down'
  /** Criteria that really hold. */
  held: number
  misread: (keyof NECSTAnswers)[]
}

/** Your answers decide whether the venture goes ahead; the facts decide whether it works. */
export function judgeVenture(card: Card, answers: NECSTAnswers, threshold: number): VentureVerdict {
  const truth = card.necstTruth ?? answers // drawn before ventures had facts: take the player's word
  const real = scoreNECST(truth, threshold)
  return {
    outcome: !scoreNECST(answers, threshold).passed ? 'turned_down' : real.passed ? 'works' : 'fails',
    held: real.score,
    misread: KEYS.filter((k) => answers[k] !== truth[k]),
  }
}

/** One line for each criterion the player got wrong. */
export function misreadNotes(card: Card, misread: (keyof NECSTAnswers)[]): string[] {
  const facts = ventureFacts(card)
  if (!facts) return []
  return misread.map((k) => {
    const name = k[0].toUpperCase() + k.slice(1)
    return card.necstTruth![k] ? `${name} was strong: “${facts[k]}”` : `${name} was weak: ${WEAKNESS[k]}.`
  })
}
