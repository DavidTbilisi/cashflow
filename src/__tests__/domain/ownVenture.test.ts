import { describe, expect, it } from 'vitest'
import type { NECSTAnswers, PlayerState, Venture, VentureStep } from '../../domain/entities/types'
import { VENTURE_IDEAS } from '../../domain/data/ventureIdeas'
import { LAUNCH_COST, SELL_COST, TEST_COST, VENTURE_HOURS, WRITE_COST, handoverChance, payChance, takeVentureStep, ventureIncome } from '../../domain/rules/ownVenture'
import { evaluateQuadrant } from '../../domain/rules/quadrantRules'
import { computeSummary } from '../../domain/services/financialCalc'
import { makeFinances, makePlayer } from '../fixtures'

const ALL: NECSTAnswers = { need: true, entry: true, control: true, scale: true, time: true }
const NONE: NECSTAnswers = { need: false, entry: false, control: false, scale: false, time: false }
const venture = (v: Partial<Venture> = {}): Venture =>
  ({ ideaId: 'own_meals', name: 'Night Shift Meals', truth: ALL, stage: 'customers', evidence: 'none', spent: 0, hoursHeld: 0, tests: 0, news: [], ...v })
const withVenture = (v: Partial<Venture> = {}, p: Partial<PlayerState> = {}) =>
  makePlayer({ finances: makeFinances({ cashBalance: 10_000 }), venture: venture(v), ...p })
const step = (p: PlayerState, s: VentureStep, turn = 1, seed = 42) => takeVentureStep(p, s, seed, turn)
/** The first turn on which a step ends the way the test needs. */
function until(p: PlayerState, s: VentureStep, ok: (p: PlayerState) => boolean): PlayerState {
  for (let turn = 1; turn < 200; turn++) {
    const r = step(p, s, turn)
    if (r && ok(r.player)) return r.player
  }
  throw new Error('never happened')
}

describe('a venture of your own', () => {
  it('has facts in both versions for every idea', () => {
    for (const idea of VENTURE_IDEAS) {
      for (const pair of Object.values(idea.facts)) expect(pair.strong).not.toBe(pair.weak)
    }
  })

  it('deals ideas that are sometimes sound and sometimes weak, the same way each time', () => {
    const held = Array.from({ length: 60 }, (_, i) => step(makePlayer(), { do: 'idea' }, i + 1)!.player.venture!)
    const strong = held.filter((v) => Object.values(v.truth).filter(Boolean).length >= 3).length
    expect(strong).toBeGreaterThan(15)
    expect(strong).toBeLessThan(45)
    expect(new Set(held.map((v) => v.ideaId)).size).toBe(VENTURE_IDEAS.length)
    expect(step(makePlayer(), { do: 'idea' }, 7)).toEqual(step(makePlayer(), { do: 'idea' }, 7))
  })

  it('only goes ahead on three ticks, and names what was misread', () => {
    const p = withVenture({ stage: 'idea', truth: { ...ALL, need: false } })
    expect(step(p, { do: 'judge', answers: NONE })!.player.venture).toBeUndefined()
    const ahead = step(p, { do: 'judge', answers: ALL })!.player.venture!
    expect(ahead.stage).toBe('customers')
    expect(ahead.news.join()).toContain('Need was weak')
  })

  it('does not count praise, time or an introduction as a customer', () => {
    const p = until(withVenture(), { do: 'sell' }, (x) => x.venture!.evidence === 'name')
    expect(p.venture!.stage).toBe('customers')
    expect(step(p, { do: 'launch' }, 500)).toBeNull()
    expect(p.finances.cashBalance).toBe(10_000 - SELL_COST)
  })

  it('never lowers the best evidence', () => {
    const p = withVenture({ evidence: 'name' })
    for (let t = 1; t < 30; t++) expect(['name', 'cash']).toContain(step(p, { do: 'sell' }, t)!.player.venture!.evidence)
  })

  it('makes weak need and weak time cost later', () => {
    expect(payChance(venture())).toBeGreaterThan(payChance(venture({ truth: NONE })))
    expect(handoverChance(venture())).toBeGreaterThan(handoverChance(venture({ truth: NONE })))
    expect(handoverChance(venture({ truth: NONE, tests: 2 }))).toBeGreaterThan(handoverChance(venture({ truth: NONE })))
    expect(ventureIncome(ALL)).toBe(375)
    expect(ventureIncome(NONE)).toBe(150)
  })

  it('opens as a job: active income, hours held, and E becomes S', () => {
    const p = step(withVenture({ stage: 'launch', spent: 300 }), { do: 'launch' })!.player
    expect(computeSummary(p.finances).totalPassiveIncome).toBe(0)
    expect(computeSummary(p.finances).totalMonthlyIncome).toBe(4000 + 375)
    expect(p.freeTimeUnits).toBe(5 - VENTURE_HOURS)
    expect(p.finances.assets).toHaveLength(0)
    expect(evaluateQuadrant(p).quadrant).toBe('S')
  })

  it('lets a player without free hours pay for help instead', () => {
    const p = step(withVenture({ stage: 'launch' }, { freeTimeUnits: 1 }), { do: 'launch' })!.player
    expect(p.finances.cashBalance).toBe(10_000 - LAUNCH_COST - 200)
    expect(p.freeTimeUnits).toBe(0)
    expect(p.venture!.hoursHeld).toBe(1)
  })

  it('turns passive only when somebody else has run it', () => {
    const open = step(withVenture({ stage: 'launch' }, { quadrant: 'S' }), { do: 'launch' })!.player
    const written = step(open, { do: 'write' }, 2)!.player
    expect(computeSummary(written.finances).totalPassiveIncome).toBe(0)

    const failed = until(written, { do: 'test' }, (x) => x.venture!.stage === 'handover')
    expect(failed.venture!.tests).toBe(1)
    expect(computeSummary(failed.finances).totalPassiveIncome).toBe(0)

    const runs = until(written, { do: 'test' }, (x) => x.venture!.stage === 'running')
    const spent = LAUNCH_COST + WRITE_COST + TEST_COST
    expect(runs.finances.cashBalance).toBe(10_000 - spent)
    expect(runs.finances.assets).toMatchObject([{ assetClass: 'business', purchasePrice: spent, monthlyPassiveIncome: 375 }])
    expect(computeSummary(runs.finances).totalMonthlyIncome).toBe(4000 + 375)
    expect(computeSummary(runs.finances).totalPassiveIncome).toBe(375)
    expect(runs.freeTimeUnits).toBe(5)
    expect(evaluateQuadrant(runs).quadrant).toBe('B')
    expect(step(runs, { do: 'drop' }, 300)).toBeNull()
  })

  it('gives the hours back and ends the income when dropped', () => {
    const open = step(withVenture({ stage: 'launch' }), { do: 'launch' })!.player
    const p = step(open, { do: 'drop' })!.player
    expect(p.venture).toBeUndefined()
    expect(p.freeTimeUnits).toBe(5)
    expect(computeSummary(p.finances).totalMonthlyIncome).toBe(4000)
    expect(p.finances.cashBalance).toBe(10_000 - LAUNCH_COST)
    expect(step(p, { do: 'idea' })).toBeNull() // not a new idea on the same turn
  })

  it('refuses a second step in a turn, a step out of order, and one the player cannot pay for', () => {
    const p = step(withVenture(), { do: 'sell' })!.player
    expect(step(p, { do: p.venture!.stage === 'launch' ? 'launch' : 'sell' })).toBeNull()
    expect(step(withVenture(), { do: 'test' })).toBeNull()
    expect(step(withVenture({}, { finances: makeFinances({ cashBalance: SELL_COST - 1 }) }), { do: 'sell' })).toBeNull()
  })
})
