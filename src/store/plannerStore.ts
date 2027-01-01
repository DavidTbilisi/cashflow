import { create } from 'zustand'
import { blankBuild, clone, normalize, type Plan } from '../domain/planner/engine'
import { startFrom } from '../domain/planner/examples'
import { CURRENCIES, DEFAULT_SETTINGS, planData, type PlannerSettings } from '../domain/planner/data'

const KEY = 'freedom_street_plans'

interface Saved { settings: PlannerSettings; settingsSet: boolean; plans: Plan[] }

interface PlannerStore extends Saved {
  /** False when the browser refuses to keep the plans, so the page can say so. */
  saved: boolean
  addPlan: () => string
  /** A new plan with an example's ideas and none of its results. */
  addFrom: (example: Plan) => string
  copyPlan: (id: string) => string | null
  /** Changes a copy of the plan, then saves it. */
  editPlan: (id: string, change: (plan: Plan) => void) => void
  removePlan: (id: string) => void
  /** The new plan's id, or what is wrong with the file. */
  importPlan: (text: string) => { id: string } | { error: string }
  setSettings: (change: Partial<PlannerSettings>) => void
}

export const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`

function load(): Saved {
  const empty: Saved = { settings: DEFAULT_SETTINGS, settingsSet: false, plans: [] }
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Saved> | null
    if (!raw) return empty
    const settings = { ...DEFAULT_SETTINGS, ...raw.settings }
    return { settings, settingsSet: !!raw.settingsSet, plans: (raw.plans ?? []).map((p) => normalize(p, planData(settings))) }
  } catch {
    return empty
  }
}

export const usePlannerStore = create<PlannerStore>((set, get) => {
  const keep = (change: Partial<Saved>) => {
    const { settings, settingsSet, plans } = { ...get(), ...change }
    let saved = true
    try {
      localStorage.setItem(KEY, JSON.stringify({ settings, settingsSet, plans }))
    } catch {
      saved = false
    }
    set({ ...change, saved })
  }
  const add = (plan: Plan) => {
    const id = newId()
    keep({ plans: [...get().plans, { ...plan, id }] })
    return id
  }

  return {
    ...load(),
    saved: true,
    addPlan: () => add({ ...blankBuild(planData(get().settings)), name: 'New business' }),
    addFrom: (example) => add(startFrom(example, get().settings)),
    copyPlan: (id) => {
      const plan = get().plans.find((p) => p.id === id)
      return plan ? add({ ...clone(plan), name: `${plan.name} (copy)` }) : null
    },
    editPlan: (id, change) => keep({
      plans: get().plans.map((p) => {
        if (p.id !== id) return p
        const next = clone(p)
        change(next)
        return next
      }),
    }),
    removePlan: (id) => keep({ plans: get().plans.filter((p) => p.id !== id) }),
    importPlan: (text) => {
      let raw: Partial<Plan> | null
      try {
        raw = JSON.parse(text) as Partial<Plan> | null
      } catch {
        return { error: 'That file can’t be read as a plan.' }
      }
      if (!raw || !Array.isArray(raw.rungs)) return { error: 'That file isn’t a business plan.' }
      // A plan with a Georgian tax status was made in lari. Follow it, unless a currency was already chosen.
      const lari = raw.tax && raw.tax.status !== 'standard'
      if (lari && !get().settingsSet && !get().plans.length) keep({ settings: { ...get().settings, currency: 'GEL' } })
      try {
        return { id: add(normalize(raw, planData(get().settings))) }
      } catch {
        return { error: 'That file is damaged.' }
      }
    },
    setSettings: (change) => {
      const before = get().settings
      const next = { ...before, ...change }
      // A rate says what something is worth in the old currency, so it means nothing in the new one.
      if (!CURRENCIES.includes(next.currency)) next.currency = before.currency
      if (next.currency !== before.currency) next.rates = {}
      keep({ settings: next, settingsSet: true })
    },
  }
})
