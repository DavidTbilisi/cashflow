import { describe, it, expect } from 'vitest'
import { scoreNECST, NECST_QUESTIONS, dealVenture, ventureFacts, ventureLoss } from '../../domain/rules/necstTest'
import { VENTURE_FACTS } from '../../domain/data/ventureFacts'
import { buildDecks } from '../../domain/services/cardService'
import type { NECSTAnswers } from '../../domain/entities/types'

const ALL_YES: NECSTAnswers = { need: true, entry: true, control: true, scale: true, time: true }
const ALL_NO: NECSTAnswers = { need: false, entry: false, control: false, scale: false, time: false }

describe('NECST_QUESTIONS', () => {
  it('has exactly 5 questions', () => {
    expect(NECST_QUESTIONS).toHaveLength(5)
  })

  it('covers all 5 key dimensions', () => {
    const keys = NECST_QUESTIONS.map((q) => q.key)
    expect(keys).toContain('need')
    expect(keys).toContain('entry')
    expect(keys).toContain('control')
    expect(keys).toContain('scale')
    expect(keys).toContain('time')
  })

  it('each question has a non-empty question string', () => {
    NECST_QUESTIONS.forEach((q) => {
      expect(q.question.length).toBeGreaterThan(10)
    })
  })
})

describe('scoreNECST', () => {
  it('passes when all 5 answered true (default threshold 3)', () => {
    const { passed, score } = scoreNECST(ALL_YES)
    expect(passed).toBe(true)
    expect(score).toBe(5)
  })

  it('fails when all 5 answered false', () => {
    const { passed, score } = scoreNECST(ALL_NO)
    expect(passed).toBe(false)
    expect(score).toBe(0)
  })

  it('passes at exactly threshold=3 with 3 true answers', () => {
    const answers: NECSTAnswers = { need: true, entry: true, control: true, scale: false, time: false }
    const { passed, score } = scoreNECST(answers, 3)
    expect(passed).toBe(true)
    expect(score).toBe(3)
  })

  it('fails with 2 true answers at default threshold 3', () => {
    const answers: NECSTAnswers = { need: true, entry: true, control: false, scale: false, time: false }
    const { passed, score } = scoreNECST(answers)
    expect(passed).toBe(false)
    expect(score).toBe(2)
  })

  it('passes with 4 answers at threshold=4', () => {
    const answers: NECSTAnswers = { need: true, entry: true, control: true, scale: true, time: false }
    expect(scoreNECST(answers, 4).passed).toBe(true)
  })

  it('fails with 4 answers at threshold=5', () => {
    const answers: NECSTAnswers = { need: true, entry: true, control: true, scale: true, time: false }
    expect(scoreNECST(answers, 5).passed).toBe(false)
  })

  it('passes with threshold=1 when at least 1 true', () => {
    const answers: NECSTAnswers = { need: true, entry: false, control: false, scale: false, time: false }
    expect(scoreNECST(answers, 1).passed).toBe(true)
  })

  it('score equals exact count of true values', () => {
    const answers: NECSTAnswers = { need: true, entry: false, control: true, scale: false, time: true }
    expect(scoreNECST(answers).score).toBe(3)
  })
})

describe('ventures', () => {
  const ventures = Object.values(buildDecks(1)).flat().filter((c) => c.requiresNECST)

  it('every venture has its own facts and something to lose', () => {
    expect(ventures.map((c) => c.id).sort()).toEqual(Object.keys(VENTURE_FACTS).sort())
    for (const c of ventures) expect(ventureLoss(c), c.id).toBeGreaterThan(0)
    const texts = Object.values(VENTURE_FACTS).flatMap((v) => Object.values(v).flatMap((p) => [p.strong, p.weak]))
    expect(new Set(texts).size).toBe(texts.length)
  })

  it.each(ventures.map((c) => [c.title, c] as const))('%s is sound about half the time, and never the same every time', (_, card) => {
    const dealt = Array.from({ length: 2000 }, (_, i) => dealVenture(card, 77 + (i % 20), i).necstTruth!)
    const sound = dealt.filter((t) => scoreNECST(t, card.necstPassThreshold).passed).length / dealt.length
    expect(sound).toBeGreaterThan(0.44)
    expect(sound).toBeLessThan(0.56)
    for (const { key } of NECST_QUESTIONS) {
      expect(dealt.some((t) => t[key])).toBe(true)
      expect(dealt.some((t) => !t[key])).toBe(true)
    }
  })

  it('shows the fact that matches the truth, and deals the same venture for the same turn', () => {
    const card = dealVenture(ventures[0], 5, 9)
    expect(dealVenture(ventures[0], 5, 9)).toEqual(card)
    const facts = ventureFacts(card)!
    for (const { key } of NECST_QUESTIONS) {
      expect(facts[key]).toBe(VENTURE_FACTS[card.id][key][card.necstTruth![key] ? 'strong' : 'weak'])
    }
  })

  it('leaves other cards alone', () => {
    const other = Object.values(buildDecks(1)).flat().find((c) => !c.requiresNECST)!
    expect(dealVenture(other, 1, 1)).toBe(other)
  })
})
