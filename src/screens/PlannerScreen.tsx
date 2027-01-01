import { useEffect, useMemo, useRef, useState } from 'react'
import { Amount, Choice, Sign, Words } from '../components/planner/fields'
import { ExampleNumbers, useNumbers } from '../components/planner/numbers'
import { Picture } from '../components/planner/Picture'
import { StageForm } from '../components/planner/StageForms'
import { CURRENCIES, planData } from '../domain/planner/data'
import { compute, money, pct, type Plan, type PlanResult } from '../domain/planner/engine'
import { EXAMPLES, EXAMPLE_SETTINGS } from '../domain/planner/examples'
import { planStages, standing, type PlanStage, type StageId } from '../domain/planner/stages'
import { usePlannerStore } from '../store/plannerStore'

/** Plan a real business on the game's logic: each stage is cleared by what has happened. */
export function PlannerScreen({ onBack }: { onBack: () => void }) {
  const [openId, setOpenId] = useState<string | null>(null)
  const own = usePlannerStore((s) => s.plans.find((p) => p.id === openId))
  const example = own ? undefined : EXAMPLES.find((p) => p.id === openId)
  const plan = own ?? example
  const saved = usePlannerStore((s) => s.saved)
  const scroller = useRef<HTMLDivElement>(null)
  useEffect(() => { if (scroller.current) scroller.current.scrollTop = 0 }, [openId])
  return (
    <div ref={scroller} className="relative h-dvh overflow-y-auto bg-page">
      <div className="mx-auto max-w-[1276px] px-4 pb-16 lg:px-6">
        <header className="flex h-[71px] items-center justify-between gap-2 border-b border-line">
          <span className="display text-[26px] sm:text-[34px]">Freedom Street</span>
          <button onClick={plan ? () => setOpenId(null) : onBack} className="btn btn-outline btn-sm whitespace-nowrap">{plan ? 'All businesses' : 'Back to menu'}</button>
        </header>
        {!saved && <p role="alert" className="mt-4 rounded-[10px] bg-blush p-3 text-[14px] font-medium text-flame">This browser isn’t keeping your plans. Export them before you close the page.</p>}
        <ExampleNumbers.Provider value={example ? EXAMPLE_SETTINGS : null}>
          {plan ? <PlanPage key={plan.id} plan={plan} example={!!example} onOpen={setOpenId} /> : <PlanList onOpen={setOpenId} />}
        </ExampleNumbers.Provider>
      </div>
    </div>
  )
}

function usePlanResult(plan: Plan): PlanResult {
  const settings = useNumbers()
  return useMemo(() => compute(plan, planData(settings)), [plan, settings])
}

function PlanList({ onOpen }: { onOpen: (id: string) => void }) {
  const { plans, addPlan, importPlan } = usePlannerStore()
  const file = useRef<HTMLInputElement>(null)
  const [error, setError] = useState('')
  const read = async (f: File | undefined) => {
    if (!f) return
    const r = importPlan(await f.text())
    if (file.current) file.current.value = '' // so the same file can be chosen again
    if ('error' in r) setError(r.error)
    else onOpen(r.id)
  }
  return (
    <main>
      <h1 className="display mt-6 text-[48px] lg:text-[69px]">Plan your business</h1>
      <p className="mt-2 max-w-[620px] text-[16px] leading-relaxed text-mist">
        The game’s rules, for a business of your own. Fill in six stages and see what each one is waiting for. Everything stays on this device.
      </p>
      <div className="mt-6 flex flex-wrap gap-2.5">
        <button onClick={() => onOpen(addPlan())} className="btn btn-primary">New business</button>
        <button onClick={() => file.current?.click()} className="btn btn-outline">Import a plan</button>
        <input ref={file} type="file" accept=".json,application/json" aria-label="Plan file" className="hidden" onChange={(e) => void read(e.target.files?.[0])} />
      </div>
      {error && <p role="alert" className="mt-3 text-[14px] font-medium text-flame">{error}</p>}
      <div className="mt-8 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-8">
        <section aria-label="Your businesses" className="space-y-3">
          {plans.length === 0 && <p className="panel p-6 text-[15px] text-mist">No businesses yet. Start one, or import a plan you already have.</p>}
          {plans.map((p) => <PlanRow key={p.id} plan={p} onOpen={() => onOpen(p.id)} />)}
        </section>
        <ExampleNumbers.Provider value={EXAMPLE_SETTINGS}>
          <section aria-label="Examples">
            <h2 className="display text-[34px]">Six examples that clear every stage</h2>
            <p className="mb-4 mt-1 text-[15px] leading-relaxed text-mist">These businesses and their numbers are invented. Read one to see what a finished plan looks like, or start your own from it.</p>
            <div className="grid gap-3 sm:grid-cols-2">{EXAMPLES.map((p) => <ExampleCard key={p.id} plan={p} onOpen={() => onOpen(p.id)} />)}</div>
          </section>
        </ExampleNumbers.Provider>
        </div>
        <YourNumbers />
      </div>
    </main>
  )
}

function PlanRow({ plan, onOpen }: { plan: Plan; onOpen: () => void }) {
  const r = usePlanResult(plan)
  const cur = useNumbers().currency
  const stages = planStages(r)
  const at = stages.find((s) => s.state !== 'pass')
  return (
    <button onClick={onOpen} className="panel flex w-full items-center gap-4 p-4 text-left hover:bg-hover">
      <Picture art={at ? STAGE_ART[at.id] : 'passive-income-freedom'} className="h-[92px] w-[104px]" />
      <span className="min-w-0 flex-1">
      <span className="flex flex-wrap items-baseline justify-between gap-x-4">
        <span className="display text-[28px]">{plan.name}</span>
        <span className="money text-[15px]">{money(r.money.usable)} {cur} usable / mo</span>
      </span>
      <span className="mt-1 block text-[14px] font-semibold text-seafoam">{at ? `Stage ${stages.indexOf(at) + 1} of 6: ${at.name}` : 'All six stages are clear'}</span>
      {at && <span className="mt-0.5 block text-[14px] text-mist">{at.waits}</span>}
      </span>
    </button>
  )
}

function ExampleCard({ plan, onOpen }: { plan: Plan; onOpen: () => void }) {
  const r = usePlanResult(plan)
  return (
    <button onClick={onOpen} className="panel flex flex-col p-4 text-left hover:bg-hover">
      <Picture art={plan.id} className="mb-3 h-[190px] w-full" />
      <span className="display text-[24px]">{plan.name}</span>
      <span className="mb-3 mt-1.5 block text-[14px] leading-snug text-mist">{plan.summary}</span>
      <span className="money mt-auto text-[14px] text-seafoam">{money(r.money.usable)} USD a month for {Math.round(r.hours.sold)} hours a week</span>
    </button>
  )
}

function YourNumbers() {
  const { settings: s, setSettings: set } = usePlannerStore()
  return (
    <section aria-label="Your numbers" className="panel space-y-3 p-5">
      <h2 className="display text-[28px]">Your numbers</h2>
      <p className="text-[14px] leading-snug text-mist">Every plan is measured against these.</p>
      <Choice label="Your currency" value={s.currency} onChange={(currency) => set({ currency })}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</Choice>
      <Amount label="What you need a month" unit={s.currency} value={s.need} onChange={(v) => set({ need: v ?? 0 })} />
      <div className="grid grid-cols-2 items-end gap-3">
        <Amount label="Enough, from" unit={s.currency} value={s.enoughLo} onChange={(v) => set({ enoughLo: v ?? 0 })} />
        <Amount label="to" unit={s.currency} value={s.enoughHi} onChange={(v) => set({ enoughHi: v ?? 0 })} />
        <Amount label="Most hours a week" unit="h" value={s.capHours} onChange={(v) => set({ capHours: v ?? 0 })} />
        <Amount label="Giving, for new plans" percent value={s.giving} onChange={(v) => set({ giving: v ?? 0 })} />
        {CURRENCIES.filter((c) => c !== s.currency).map((c) => (
          <Amount key={c} label={`1 ${c} is worth`} unit={s.currency} value={s.rates[c] ?? 0} onChange={(v) => set({ rates: { ...s.rates, [c]: v ?? 0 } })} />
        ))}
      </div>
    </section>
  )
}

function download(plan: Plan) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(plan, null, 2) + '\n'], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `${plan.name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'plan'}.business.json`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function PlanPage({ plan, example, onOpen }: { plan: Plan; example: boolean; onOpen: (id: string | null) => void }) {
  const { editPlan, removePlan, copyPlan, addFrom } = usePlannerStore()
  const r = usePlanResult(plan)
  const stages = planStages(r)
  const at = stages.find((s) => s.state !== 'pass')
  const [stageId, setStageId] = useState<StageId>(at?.id ?? (example ? 'screen' : 'enough'))
  const [removing, setRemoving] = useState(false)
  const stage = stages.find((s) => s.id === stageId)!
  const next = stages[stages.indexOf(stage) + 1]
  const heading = useRef<HTMLHeadingElement>(null)
  const go = (id: StageId) => {
    setStageId(id)
    requestAnimationFrame(() => { heading.current?.focus({ preventScroll: true }); heading.current?.scrollIntoView?.({ block: 'start' }) })
  }
  const edit = (change: (p: Plan) => void) => { if (!example) editPlan(plan.id, change) }

  return (
    <main className="mt-6">
      {example ? (
        <div className="flex flex-wrap items-end justify-between gap-4">
          <Picture art={plan.id} className="h-[170px] w-[200px]" />
          <div className="min-w-0 max-w-[620px] flex-1 basis-[280px]">
            <p className="label-mono">Invented example</p>
            <h1 className="display mt-1 text-[40px] lg:text-[54px]">{plan.name}</h1>
            <p className="mt-2 text-[16px] leading-relaxed text-mist">{plan.summary}</p>
          </div>
          <div className="max-w-[320px]">
            <button onClick={() => onOpen(addFrom(plan))} className="btn btn-primary">Start from this example</button>
            <p className="mt-1.5 text-[13px] leading-snug text-fog">You keep the texts and prices, to rewrite as your own. Marks, sales and results start empty.</p>
          </div>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <Words label="Name of the business" value={plan.name} onChange={(v) => edit((p) => { p.name = v })} />
          <Words label="In one sentence" value={plan.summary} onChange={(v) => edit((p) => { p.summary = v })} />
        </div>
      )}
      <Street stages={stages} open={stageId} at={at?.id} onOpen={go} />
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="order-last min-w-0 lg:order-none">
          <h2 ref={heading} tabIndex={-1} className="display scroll-mt-4 text-[40px] outline-none">{stages.indexOf(stage) + 1}. {stage.name}</h2>
          <p className="mb-4 mt-1 text-[15px] text-mist">Clears when: {stage.clears}</p>
          {/* An example can be read but not changed. */}
          <fieldset disabled={example} className="m-0 min-w-0 border-0 p-0">
            <StageForm stage={stageId} plan={plan} result={r} edit={edit} />
          </fieldset>
          {next && <button onClick={() => go(next.id)} className="btn btn-dark mt-5">Next: {next.name}</button>}
        </div>
        <aside className="space-y-4 lg:sticky lg:top-4">
          <Position r={r} at={at} onGo={go} />
          {r.warnings.length > 0 && (
            <section aria-label="Watch out" className="panel p-5">
              <h3 className="display text-[24px]">Watch out</h3>
              <ul className="mt-2 space-y-2.5 text-[14px] leading-snug">
                {r.warnings.map((w) => <li key={w.id} className={w.level === 'fail' ? 'text-flame' : 'text-mist'}><b>{w.title}.</b> {w.text}</li>)}
              </ul>
            </section>
          )}
          {!example && <div className="flex flex-wrap gap-2">
            <button onClick={() => download(plan)} className="btn btn-outline btn-sm">Export</button>
            <button onClick={() => onOpen(copyPlan(plan.id))} className="btn btn-outline btn-sm">Make a copy</button>
            {removing
              ? <button onClick={() => { removePlan(plan.id); onOpen(null) }} className="btn btn-outline btn-sm !text-flame">Delete {plan.name} for good</button>
              : <button onClick={() => setRemoving(true)} className="btn btn-outline btn-sm">Delete</button>}
          </div>}
        </aside>
      </div>
    </main>
  )
}

/** Each stage shows the picture of its first or main part, so the board and the form look alike. */
const STAGE_ART: Record<StageId, string> = {
  screen: 'necst-test', money: 'asset-vs-liability', sale: 'producer-mindset', offers: 'passive-income-ladder', handover: 'systemize-it', enough: 'three-roadmaps',
}

const TILES = ['opportunity', 'paycheck', 'market', 'cards', 'anchor', 'giving']

/** The six stages as spaces on the board, with the player's piece on the first one not yet clear. */
function Street({ stages, open, at, onOpen }: { stages: PlanStage[]; open: StageId; at?: StageId; onOpen: (id: StageId) => void }) {
  return (
    <nav aria-label="Stages" className="board-street mt-6">
      {stages.map((s, i) => (
        <button
          key={s.id} onClick={() => onOpen(s.id)} aria-current={s.id === open ? 'step' : undefined}
          className={`relative flex min-h-[92px] flex-col rounded-[8px] border p-2.5 text-left ${s.id === open ? 'outline outline-2 outline-offset-1 outline-pine' : ''}`}
          style={{ background: `var(--tile-${TILES[i]})`, color: `var(--tile-${TILES[i]}-text)`, borderColor: 'var(--tile-edge)' }}
        >
          <span className="flex items-center justify-between font-data text-[11px] font-semibold">0{i + 1}<Sign state={s.state} /></span>
          <span className="mt-1 text-[14px] font-semibold leading-tight">{s.name}</span>
          <Picture art={STAGE_ART[s.id]} className="mt-2 h-[84px] w-full" />
          {s.id === at && <span className="mt-2 self-start rounded-full bg-lime px-2 py-0.5 text-[11px] font-semibold text-on-lime">You are here</span>}
        </button>
      ))}
    </nav>
  )
}

const QUADRANT = { E: 'Employee', S: 'Self-employed', B: 'Business owner' }

function Position({ r, at, onGo }: { r: PlanResult; at?: PlanStage; onGo: (id: StageId) => void }) {
  const { currency: cur, need } = useNumbers()
  const where = standing(r)
  const bar = (label: string, amount: number) => {
    const share = need > 0 ? Math.max(0, amount / need) : 0
    return (
      <div>
        <p className="flex justify-between gap-3 text-[14px]"><span>{label}</span><b className="money">{need > 0 ? pct(share) : '–'}</b></p>
        <div className="track mt-1 h-2"><div className="track-fill bg-seafoam" style={{ width: `${Math.min(100, share * 100)}%` }} /></div>
      </div>
    )
  }
  return (
    <section aria-label="Your position" className="panel p-5">
      <p className="label-mono">Your position</p>
      <Picture art={where.quadrant === 'B' ? 'passive-income-freedom' : 'rat-race'} className="mt-2 h-[150px] w-full" />
      <div className="mt-2 flex items-center gap-3">
        <span className="display grid h-12 w-12 flex-shrink-0 place-items-center rounded-full bg-forest text-[26px] !text-on-forest">{where.quadrant}</span>
        <p className="leading-snug"><b>{QUADRANT[where.quadrant]}</b><span className="block text-[14px] text-fog">{where.why}</span></p>
      </div>
      <dl className="mt-4 divide-y divide-rim border-y border-rim text-[14px]">
        <div className="flex justify-between py-2"><dt>Usable money a month</dt><dd className={`money ${r.money.usable < 0 ? 'text-flame' : ''}`}>{money(r.money.usable)} {cur}</dd></div>
        <div className="flex justify-between py-2"><dt>For each hour you work</dt><dd className="money">{r.money.perHour === null ? '–' : `${money(r.money.perHour)} ${cur}`}</dd></div>
        <div className="flex justify-between py-2"><dt>Free hours a week</dt><dd className={`money ${r.hours.over ? 'text-flame' : ''}`}>{Math.round(r.hours.free * 10) / 10}</dd></div>
      </dl>
      <div className="mt-4 space-y-3">
        {bar('Covers what you need', r.money.usable)}
        {bar('Comes in without you', where.withoutYou)}
      </div>
      {need === 0 && <p className="mt-2 text-[13px] text-fog">Enter what you need a month under Your numbers, on the page with all businesses.</p>}
      <div className="mt-4 rounded-[10px] bg-sage p-3 text-[14px] leading-snug">
        {at ? (
          <>
            <p className="font-semibold">Waiting for</p>
            <p className="mt-0.5">{at.waits}</p>
            <button onClick={() => onGo(at.id)} className="mt-1.5 min-h-[32px] font-semibold text-seafoam underline underline-offset-4">Go to {at.name}</button>
          </>
        ) : <p className="font-semibold">All six stages are clear.</p>}
      </div>
    </section>
  )
}
