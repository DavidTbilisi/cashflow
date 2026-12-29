import { describe, expect, it } from 'vitest'
import { PRACTICE_CASES, practiceCaseFor } from '../../domain/data/practiceCases'
import { principleById } from '../../domain/data/principles'

describe('practice cases', () => {
  it('has the 48 cases from the design, one per principle', () => {
    expect(PRACTICE_CASES).toHaveLength(48)
    expect(new Set(PRACTICE_CASES.map((c) => c.principleId)).size).toBe(48)
  })

  it('links every case to a real principle', () => {
    const unknown = PRACTICE_CASES.filter((c) => !principleById(c.principleId)).map((c) => c.principleId)
    expect(unknown).toEqual([])
  })

  it('has complete text and two different options in every case', () => {
    for (const c of PRACTICE_CASES) {
      const [a, b] = c.options
      for (const text of [c.situation, a.label, a.detail, a.outcome, b.label, b.detail, b.outcome]) {
        expect(text.trim(), c.principleId).not.toBe('')
      }
      expect(a.label, c.principleId).not.toBe(b.label)
      expect(a.outcome, c.principleId).not.toBe(b.outcome)
    }
  })

  it('returns nothing for a principle without a case', () => {
    expect(practiceCaseFor('compounding')).toBeUndefined()
  })
})
