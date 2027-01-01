import type { Mark, PlanResult, Reading } from './engine'

export type StageId = 'screen' | 'money' | 'sale' | 'offers' | 'handover' | 'enough'
export interface PlanStage { id: StageId; name: string; clears: string; state: Mark; waits: string }

/** A stage is clear when each part is. A failure shows first, then whatever has no answer. */
function join(parts: { state: Reading; headline: string }[]): { state: Mark; waits: string } {
  for (const state of ['fail', 'unset', 'warn'] as const) {
    const part = parts.find((p) => p.state === state)
    if (part) return { state, waits: part.headline }
  }
  return { state: 'pass', waits: '' }
}

/** The plan as a street of six stages, each cleared by what has happened and not by hope. */
export function planStages(r: PlanResult): PlanStage[] {
  const step = (key: string) => r.steps.find((s) => s.key === key)!
  const product = (id: string) => r.stages.items.find((s) => s.id === id)!
  return [
    { id: 'screen', name: 'Check the idea', clears: 'Every question has an answer, and somebody has paid.', ...join([step('necst'), step('formula'), step('questions'), step('criteria')]) },
    { id: 'money', name: 'Count the money', clears: 'What you keep covers what you need.', ...join([step('economics'), step('leverage'), step('debt')]) },
    { id: 'sale', name: 'Make the first sale', clears: 'A stranger has paid for one offer.', ...join([product('mvp'), r.sales, product('mmp')]) },
    { id: 'offers', name: 'Build the offers', clears: 'All four kinds of offer exist.', ...join([r.offers]) },
    { id: 'handover', name: 'Hand it over', clears: 'Somebody else has run it without you.', ...join([r.bricks, r.roles]) },
    { id: 'enough', name: 'Decide', clears: 'You know when to stop and what to do next.', ...join([r.enough, r.profitFirst, ...(r.thiel ? [r.thiel] : [])]) },
  ]
}

/** Where a plan stands in the game's own terms. */
export interface Standing { quadrant: 'E' | 'S' | 'B'; why: string; withoutYou: number }

/** Money only counts as coming without you once somebody else has run a system. */
export function standing(r: PlanResult): Standing {
  const handedOver = r.bricks.items.some((b) => b.state === 'pass')
  const counted = r.rungs.filter((x) => x.counted && x.gross > 0)
  const away = handedOver ? counted.filter((x) => x.marks.T === 'pass').reduce((sum, x) => sum + x.gross, 0) : 0
  const withoutYou = r.money.gross > 0 ? Math.max(0, r.money.usable) * (away / r.money.gross) : 0
  if (!counted.length) return { quadrant: 'E', why: 'Nothing sold yet.', withoutYou: 0 }
  if (withoutYou > 0) return { quadrant: 'B', why: 'Somebody else can run it.', withoutYou }
  return { quadrant: 'S', why: 'It earns, but it needs you.', withoutYou: 0 }
}
