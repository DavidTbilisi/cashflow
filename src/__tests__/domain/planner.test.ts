import { beforeEach, describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, planData } from '../../domain/planner/data'
import { blankBuild, compute, newBrick, newRung, type Plan } from '../../domain/planner/engine'
import { planStages, standing } from '../../domain/planner/stages'
import { usePlannerStore } from '../../store/plannerStore'

const settings = { ...DEFAULT_SETTINGS, need: 1000 }
const data = planData(settings)
/** Violin lessons: 20 an hour, 2 people, 6 hours a week, 52/12 weeks a month = 1,040. */
function lessons(change: (p: Plan) => void = () => {}): Plan {
  const p = blankBuild(data)
  p.rungs = [{ ...newRung('service', data, 'a'), price: 20, units: 2, hoursPerWeek: 6, prepHours: 2 }]
  p.tax.manualRate = 0.1
  change(p)
  return p
}
const run = (p: Plan, d = data) => compute(p, d)
const stage = (p: Plan, id: string) => planStages(run(p)).find((s) => s.id === id)!
const answerAll = (p: Plan) => {
  for (const group of [p.criteria, p.formula, p.questions]) for (const k in group) group[k].state = 'pass'
  for (const r of p.rungs) for (const k in r.necst) r.necst[k] = 'pass'
}

describe('the business planner', () => {
  it('counts what is left after costs, tax and giving', () => {
    const { money, hours, floor } = run(lessons((p) => { p.costs.fixed = 40; p.tithe = 0.1 }))
    expect(money.gross).toBeCloseTo(1040)
    expect(money.tax).toBeCloseTo(100)
    expect(money.profit).toBeCloseTo(900)
    expect(money.usable).toBeCloseTo(796) // giving is a share of revenue, not of profit
    expect(floor.progress).toBeCloseTo(0.796)
    expect(hours.sold).toBe(8)
  })

  it('leaves a line that is only a plan out of the totals', () => {
    expect(run(lessons((p) => { p.rungs[0].counted = false })).money.gross).toBe(0)
  })

  it('does not clear the idea until somebody has paid', () => {
    const p = lessons(answerAll)
    for (const evidence of ['compliment', 'time', 'reputation']) {
      p.evidence = evidence
      expect(stage(p, 'screen').state).not.toBe('pass')
    }
    p.evidence = 'cash'
    expect(stage(p, 'screen').state).toBe('pass')
  })

  it('names the first vague answer as what holds it back', () => {
    const p = lessons((x) => { answerAll(x); x.evidence = 'cash'; x.questions.payer.state = 'warn'; x.questions.kill.state = 'warn' })
    expect(run(p).verdict.headline).toBe('Waits until Payer clears.')
  })

  it('calls it a job until somebody else has run it', () => {
    const p = lessons(answerAll)
    expect(standing(run(p))).toMatchObject({ quadrant: 'S', withoutYou: 0 })
    p.bricks = [{ ...newBrick(data, 'b'), stranger: 'warn' }]
    expect(standing(run(p)).quadrant).toBe('S')
    p.bricks[0].stranger = 'pass'
    expect(standing(run(p)).quadrant).toBe('B')
    expect(standing(run(p)).withoutYou).toBeCloseTo(run(p).money.usable)
    expect(standing(run(blankBuild(data))).quadrant).toBe('E')
  })

  it('counts a price without an exchange rate as nothing, and says so', () => {
    const p = lessons((x) => { x.rungs[0].currency = 'EUR' })
    expect(run(p).money.gross).toBe(0)
    expect(run(p).warnings.map((w) => w.id)).toContain('fx-EUR')
    expect(run(p, planData({ ...settings, rates: { EUR: 1.1 } })).money.gross).toBeCloseTo(1144)
  })

  it('warns when a Georgian tax status is used with another currency', () => {
    const p = lessons((x) => { x.tax.status = 'small' })
    expect(run(p).warnings.map((w) => w.id)).toContain('tax-currency')
    const gel = planData({ ...settings, currency: 'GEL' })
    p.rungs[0].currency = 'GEL'
    expect(run(p, gel).warnings.map((w) => w.id)).not.toContain('tax-currency')
    expect(run(p, gel).money.tax).toBeCloseTo(10.4)
  })

  it('reads every blank stage as waiting, with a reason', () => {
    for (const s of planStages(run(blankBuild(data)))) {
      expect(s.state).toBe('unset')
      expect(s.waits).not.toBe('')
    }
  })
})

describe('saved plans', () => {
  beforeEach(() => {
    localStorage.clear()
    usePlannerStore.setState({ plans: [], settings: DEFAULT_SETTINGS, settingsSet: false })
  })
  const store = () => usePlannerStore.getState()

  it('edits one plan, leaves a copy alone, and keeps both on the device', () => {
    const id = store().addPlan()
    const copy = store().copyPlan(id)!
    store().editPlan(id, (p) => { p.name = 'Bakery' })
    expect(store().plans.map((p) => p.name)).toEqual(['Bakery', 'New business (copy)'])
    expect(copy).not.toBe(id)
    expect(JSON.parse(localStorage.getItem('freedom_street_plans')!).plans[0].name).toBe('Bakery')
  })

  it('opens an exported plan again with nothing lost', () => {
    const r = store().importPlan(JSON.stringify(lessons((p) => { p.name = 'Violin'; p.evidence = 'cash' })))
    expect('id' in r).toBe(true)
    const { id: _, ...plan } = store().plans[0]
    const { id: __, ...original } = lessons((p) => { p.name = 'Violin'; p.evidence = 'cash' })
    expect(plan).toEqual(original)
  })

  it('follows a plan made in lari, but not over a currency already chosen', () => {
    const georgian = JSON.stringify(lessons((p) => { p.tax.status = 'small'; p.rungs[0].currency = 'GEL' }))
    store().importPlan(georgian)
    expect(store().settings.currency).toBe('GEL')
    usePlannerStore.setState({ plans: [], settings: DEFAULT_SETTINGS, settingsSet: false })
    store().setSettings({ currency: 'EUR' })
    store().importPlan(georgian)
    expect(store().settings.currency).toBe('EUR')
    expect(store().plans[0].rungs[0].currency).toBe('GEL')
  })

  it('refuses files that are not plans', () => {
    for (const text of ['nonsense', '{}', 'null', '[]']) expect(store().importPlan(text)).toHaveProperty('error')
    expect(store().plans).toHaveLength(0)
  })

  it('drops the exchange rates when the currency changes', () => {
    store().setSettings({ rates: { EUR: 1.1 } })
    store().setSettings({ need: 500 })
    expect(store().settings.rates).toEqual({ EUR: 1.1 })
    store().setSettings({ currency: 'GBP' })
    expect(store().settings.rates).toEqual({})
  })
})
