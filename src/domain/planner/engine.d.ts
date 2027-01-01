import type { PlanData } from './data'

export type Mark = 'unset' | 'pass' | 'warn' | 'fail'
/** `na` doesn't apply; `value` is a number, not a judgement. */
export type Reading = Mark | 'na' | 'value'
export interface Noted { state: Mark; note: string }
export interface Rung {
  id: string; engine: string | null; name: string; counted: boolean
  price: number; accept: number; expensive: number; currency: string; per: 'hour' | 'month' | 'sale'; units: number
  hoursPerWeek: number; prepHours: number; costMonth: number
  necst: Record<string, Mark>; esbi: string | null; multiple: string | null; pageScore: string; note: string
}
export interface Offer { id: string; type: string | null; name: string; state: Mark; note: string; value: Record<string, string> }
export interface Brick { id: string; name: string; parts: Record<string, string>; stranger: Mark }
export interface Plan {
  schema: number; id: string; name: string; summary: string; decision: string
  rungs: Rung[]
  criteria: Record<string, Noted>; formula: Record<string, Noted>; questions: Record<string, Noted>; thiel: Record<string, Noted> | null
  evidence: string | null
  leverages: Record<string, { note: string }>
  tax: { status: string; manualRate: number | null; fixedFee: number | null }
  tithe: number
  costs: { fixed: number; risk: number }
  debt: { needed: boolean; roi: number | null; cost: number | null }
  offers: Record<string, Offer[]>
  ltv: number | null; cac: number | null
  bricks: Brick[]
  enough: { stopRule: string }
  hours: { dayJob: number | null }
  product: {
    mvp: { assumption: string; test: string; date: string; result: Mark; inScope: string; leftOut: string }
    mmp: { offer: string | null; paid: Mark; inScope: string; leftOut: string }
  }
  sales: { icp: string; assets: Record<string, Noted>; contacted: number; replied: number; calls: number; paid: number; noCall: boolean }
  roles: { entrepreneur: number; manager: number; technician: number }
  profitFirst: { on: boolean; rate: number }
}
export interface Said { state: Reading; headline: string; detail: string[] }
export interface StepResult extends Said { n: number; key: string; title: string; value: string | null }
export interface PlanResult {
  build: Plan
  rungs: { id: string; n: number; name: string; counted: boolean; gross: number; hours: number; per: Rung['per']; band: 'low' | 'high' | 'in' | null; marks: Record<string, Mark>
    necst: { score: number; of: number; marked: number; verdict: Mark } }[]
  money: { gross: number; cost: number; risk: number; tax: number; profit: number; tithe: number; titheRate: number; usable: number; factor: number; perHour: number | null }
  floor: { usable: number; grossNeeded: number; progress: number; gap: number }
  enough: Said & { lo: number; hi: number; reached: boolean }
  hours: { sold: number; total: number; cap: number; free: number; over: boolean }
  levers: { id: string; name: string; per: Rung['per']; currency: string; items: { kind: 'hour' | 'unit' | 'price'; usable: number; toFloor: number }[] }[]
  steps: StepResult[]
  verdict: Said
  offers: Said & { ratio: number | null }
  bricks: { state: Reading; headline: string; items: (Said & { id: string; issues: string[] })[] }
  thiel: { state: Reading; headline: string } | null
  stages: Said & { items: (Said & { id: string; n: number; name: string; test: string })[] }
  sales: Said & { expected: { replied: number; paid: number } | null }
  roles: Said
  profitFirst: Said & { accounts: { id: string; name: string; amount: number; note: string }[] }
  warnings: { id: string; level: 'fail' | 'warn' | 'info'; title: string; text: string }[]
}

export function blankBuild(data: PlanData): Plan
export function newRung(engineId: string, data: PlanData, id: string): Rung
export function newBrick(data: PlanData, id: string): Brick
export function normalize(raw: unknown, data: PlanData): Plan
export function compute(build: Plan, data: PlanData): PlanResult
export function valueOf(card: Offer, data: PlanData): { state: Mark; headline: string } | null
export function formulaState(b: Plan, data: PlanData, id: string): Mark
export function money(x: number): string
export function fix(x: number, digits?: number): string
export function pct(x: number): string
export function clone<T>(o: T): T
