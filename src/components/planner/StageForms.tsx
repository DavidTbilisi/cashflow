import type { ReactNode } from 'react'
import { PLANNER, planData } from '../../domain/planner/data'
import { fix, formulaState, money, newBrick, newRung, valueOf, type Offer, type Plan, type PlanResult, type Rung } from '../../domain/planner/engine'
import type { StageId } from '../../domain/planner/stages'
import { newId } from '../../store/plannerStore'
import { useNumbers } from './numbers'
import { Picture } from './Picture'
import { Amount, Answer, Choice, Grid, Part, Question, Sign, Tick, Words } from './fields'

interface Props { plan: Plan; result: PlanResult; edit: (change: (p: Plan) => void) => void }

const PER: Record<Rung['per'], string> = { hour: 'an hour', month: 'a month', sale: 'a sale' }
const UNITS: Record<Rung['per'], string> = { hour: 'People in each hour', month: 'Paying customers', sale: 'Sales a month' }
const BAND = { low: 'Below what customers called acceptable: you may be charging too little.', in: 'Between acceptable and expensive.', high: 'Above what customers called expensive: they need a reason.' }

function AddLine({ edit }: Pick<Props, 'edit'>) {
  const settings = useNumbers()
  return (
    <Choice label="Add an income line" value="" onChange={(id) => edit((p) => { p.rungs.push(newRung(id, planData(settings), newId())) })}>
      <option value="">Choose what you will sell</option>
      {PLANNER.engineGroups.map((g) => (
        <optgroup key={g.id} label={g.name}>
          {PLANNER.engines.filter((e) => e.group === g.id).map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
        </optgroup>
      ))}
    </Choice>
  )
}

const Remove = ({ what, onClick }: { what: string; onClick: () => void }) => (
  <button type="button" onClick={onClick} aria-label={`Remove ${what}`} className="btn btn-outline btn-sm !text-flame">Remove</button>
)
const Card = ({ children, label }: { children: ReactNode; label: string }) => (
  <div role="group" aria-label={label} className="space-y-3 rounded-[12px] border border-rim p-4">{children}</div>
)

/** A picture for each of the five questions about an income line, and for each kind of offer. */
const LINE_ART: Record<string, string> = { N: 'affordability-test', E: 'monopoly-over-competition', C: 'judgment-multiplies-leverage', S: 'productize-yourself', T: 'passive-income-freedom' }
const OFFER_ART: Record<string, string> = { attraction: 'productocracy', upsell: 'seven-cures', downsell: 'mr-market', continuity: 'compounding' }

function Screen({ plan, result, edit }: Props) {
  const settings = useNumbers()
  const step = (key: string) => result.steps.find((s) => s.key === key)!
  return (
    <>
      <Part title="What you will sell" art="necst-test" intro="Each thing you charge for is an income line. Judge every line on five questions; one clear line is enough to go on." said={step('necst')}>
        {plan.rungs.map((r, i) => (
          <Card key={r.id} label={r.name}>
            <div className="flex items-end gap-3">
              <div className="min-w-0 flex-1"><Words label={`Income line ${i + 1}`} value={r.name} onChange={(v) => edit((p) => { p.rungs[i].name = v })} /></div>
              <Remove what={r.name} onClick={() => edit((p) => { p.rungs.splice(i, 1) })} />
            </div>
            {PLANNER.necst.map((q) => (
              <div key={q.id} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 border-t border-rim pt-3">
                <div className="flex min-w-0 flex-1 basis-[220px] items-start gap-3">
                  <Picture art={LINE_ART[q.id]} className="h-[72px] w-[80px]" />
                  <div className="min-w-0">
                    <p className="text-[14px] font-semibold">{q.name}</p>
                    <p className="text-[13px] leading-snug text-fog">{q.checks} {q.ask}</p>
                  </div>
                </div>
                <Answer label={`${r.name}: ${q.name}`} value={r.necst[q.id]} onChange={(m) => edit((p) => { p.rungs[i].necst[q.id] = m })} />
              </div>
            ))}
            <Words label="Notes" rows={2} value={r.note} onChange={(v) => edit((p) => { p.rungs[i].note = v })} />
          </Card>
        ))}
        <AddLine edit={edit} />
      </Part>

      <Part title="Is it a business yet?" art="business-minimum" intro="All four have to be there." said={step('formula')}>
        {PLANNER.formula.filter((f) => f.id !== 'customer').map((f) => (
          <Question key={f.id} name={f.name} hint={f.hint} value={plan.formula[f.id]} onChange={(v) => edit((p) => { p.formula[f.id] = v })} />
        ))}
        <fieldset className="border-t border-rim pt-4">
          <legend className="sr-only">Customer</legend>
          <p className="flex gap-2 text-[15px] font-semibold"><Sign state={formulaState(plan, planData(settings), 'customer')} />Customer</p>
          <p className="text-[14px] leading-snug text-fog">What is the most that somebody has given you so far? Only cash counts as a customer.</p>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {PLANNER.currencies.map((c) => (
              <button
                key={c.id} type="button" aria-pressed={plan.evidence === c.id}
                // What happened decides the answer, so an older hand-made mark gives way to it.
                onClick={() => edit((p) => { p.evidence = p.evidence === c.id ? null : c.id; p.formula.customer.state = 'unset' })}
                className={`rounded-[10px] border p-3 text-left ${plan.evidence === c.id ? 'border-seafoam bg-sage' : 'border-rim bg-card hover:bg-hover'}`}
              >
                <span className="block text-[14px] font-semibold">{c.name}</span>
                <span className="block text-[13px] leading-snug text-fog">{c.gives}</span>
              </button>
            ))}
          </div>
          <div className="mt-3"><Words label="Who is the customer?" rows={2} value={plan.formula.customer.note} onChange={(v) => edit((p) => { p.formula.customer.note = v })} /></div>
        </fieldset>
      </Part>

      <Part title="Seven questions" art="specific-knowledge" intro="Answer them in order. The first one without a clear answer is what holds the business back." said={step('questions')}>
        {PLANNER.questions.map((q) => (
          <Question key={q.id} name={`${q.n}. ${q.name}`} hint={q.prompt} words={['Clear', 'Vague', 'No answer']} value={plan.questions[q.id]} onChange={(v) => edit((p) => { p.questions[q.id] = v })} />
        ))}
      </Part>

      <Part title="Does it fit your life?" art="circle-of-competence" intro="A good business can still be the wrong one for you." said={step('criteria')}>
        {PLANNER.criteria.map((c) => (
          <Question key={c.id} rows={1} name={c.en} hint={c.hint} value={plan.criteria[c.id]} onChange={(v) => edit((p) => { p.criteria[c.id] = v })} />
        ))}
      </Part>
    </>
  )
}

function Money({ plan, result, edit }: Props) {
  const settings = useNumbers()
  const cur = settings.currency
  const currencies = planData(settings).profile.currencies
  const step = (key: string) => result.steps.find((s) => s.key === key)!
  const m = result.money
  const tax = PLANNER.tax.statuses.find((t) => t.id === plan.tax.status)!
  const rows: [string, number, boolean?][] = [
    ['Revenue', m.gross], ['Costs', -m.cost], ['Set aside for risk', -m.risk], ['Tax', -m.tax], ['Profit', m.profit, true], ['Giving', -m.tithe], ['Usable money', m.usable, true],
  ]
  const levers = result.levers.filter((l) => l.items.some((i) => i.usable > 0))
  return (
    <>
      <Part title="Prices and sales" art="asset-vs-liability" intro="Enter what really happens today. Untick a line that is only a plan, and it stays out of the totals.">
        {plan.rungs.map((r, i) => {
          const seen = result.rungs[i]
          const set = (key: 'price' | 'units' | 'hoursPerWeek' | 'prepHours' | 'costMonth' | 'accept' | 'expensive') => (v: number | null) => edit((p) => { p.rungs[i][key] = v ?? 0 })
          return (
            <Card key={r.id} label={r.name}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[16px] font-semibold">{r.name}</p>
                <p className="money text-[15px]">{money(seen?.gross ?? 0)} {cur} / mo</p>
              </div>
              <Tick label="Count it in the totals" checked={r.counted} onChange={(v) => edit((p) => { p.rungs[i].counted = v })} />
              <Grid>
                <Amount label="Price" unit={r.currency} value={r.price} onChange={set('price')} />
                <Choice label="Currency" value={r.currency} onChange={(v) => edit((p) => { p.rungs[i].currency = v })}>{currencies.map((c) => <option key={c}>{c}</option>)}</Choice>
                <Choice label="Charged" value={r.per} onChange={(v) => edit((p) => { p.rungs[i].per = v as Rung['per'] })}>{(['hour', 'month', 'sale'] as const).map((x) => <option key={x} value={x}>{PER[x]}</option>)}</Choice>
                <Amount label={UNITS[r.per]} value={r.units} onChange={set('units')} />
                <Amount label="Hours of work a week" unit="h" value={r.hoursPerWeek} onChange={set('hoursPerWeek')} />
                <Amount label="Preparation a week" unit="h" value={r.prepHours} onChange={set('prepHours')} />
                <Amount label="Costs a month" unit={cur} value={r.costMonth} onChange={set('costMonth')} />
                <Amount label="Price they call fair" unit={r.currency} value={r.accept} onChange={set('accept')} />
                <Amount label="Price they call high" unit={r.currency} value={r.expensive} onChange={set('expensive')} />
              </Grid>
              {seen?.band && <p className="text-[14px] text-mist">{BAND[seen.band]}</p>}
              <Choice label="Kind of business, for its sale value" value={r.multiple ?? ''} onChange={(v) => edit((p) => { p.rungs[i].multiple = v || null })}>
                <option value="">Not chosen</option>
                {PLANNER.multiples.map((x) => <option key={x.id} value={x.id}>{x.label} ({x.lo}–{x.hi}× yearly profit)</option>)}
              </Choice>
            </Card>
          )
        })}
        <AddLine edit={edit} />
      </Part>

      <Part title="What you keep" art="cost-compounding" said={step('economics')}>
        <Grid>
          <Amount label="Other costs a month" unit={cur} value={plan.costs.fixed} onChange={(v) => edit((p) => { p.costs.fixed = v ?? 0 })} />
          <Amount label="Set aside for risk" unit={cur} value={plan.costs.risk} onChange={(v) => edit((p) => { p.costs.risk = v ?? 0 })} />
          <Amount label="Giving, of revenue" percent value={plan.tithe} onChange={(v) => edit((p) => { p.tithe = v ?? 0 })} />
          <Amount label="Your job, hours a week" unit="h" value={plan.hours.dayJob} onChange={(v) => edit((p) => { p.hours.dayJob = v })} />
        </Grid>
        <Choice label="Tax" value={plan.tax.status} onChange={(v) => edit((p) => { p.tax.status = v })}>
          {PLANNER.tax.statuses.filter((t) => !t.only || t.only === cur || t.id === plan.tax.status).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </Choice>
        <p className="!mt-1.5 text-[13px] text-fog">{tax.hint} A plan, not tax advice.</p>
        {tax.id === 'standard' && <Amount label="Tax rate on profit" percent value={plan.tax.manualRate} onChange={(v) => edit((p) => { p.tax.manualRate = v })} />}
        {tax.rule.kind === 'fee' && <Amount label="Fee a month" unit={cur} value={plan.tax.fixedFee} onChange={(v) => edit((p) => { p.tax.fixedFee = v })} />}
        <dl className="divide-y divide-rim border-y border-rim text-[15px]">
          {rows.map(([label, value, strong]) => (
            <div key={label} className={`flex justify-between gap-4 py-2 ${strong ? 'font-semibold' : ''}`}><dt>{label}</dt><dd className={`money ${value < 0 && strong ? 'text-flame' : ''}`}>{money(value)} {cur}</dd></div>
          ))}
        </dl>
        {levers.length > 0 && (
          <div>
            <p className="text-[15px] font-semibold">What one more brings in</p>
            <ul className="mt-1 space-y-1 text-[14px] text-mist">
              {levers.flatMap((l) => l.items.filter((i) => i.usable > 0).map((i) => (
                <li key={l.id + i.kind}>
                  {l.name}: {i.kind === 'price' ? `1 ${l.currency} on the price` : i.kind === 'hour' ? 'one more hour a week' : l.per === 'month' ? 'one more customer' : l.per === 'sale' ? 'one more sale a month' : 'one more person in each hour'} adds{' '}
                  <span className="money">{money(i.usable)} {cur}</span> a month{Number.isFinite(i.toFloor) && i.toFloor > 0 && `; ${fix(Math.ceil(i.toFloor * 10) / 10)} more would cover your need`}.
                </li>
              )))}
            </ul>
          </div>
        )}
      </Part>

      <Part title="What it could sell for" art="wealth-is-unseen" intro="Yearly profit times what buyers pay for this kind of business." said={step('asset')}>
        {step('asset').value && <p className="money text-[22px]">{step('asset').value}</p>}
      </Part>

      <Part title="What helps it grow" art="leverage-naval" said={step('leverage')}>
        {PLANNER.leverages.map((l) => (
          <div key={l.id}>
            <Tick label={l.name} hint={l.hint} checked={!!plan.leverages[l.id]} onChange={(v) => edit((p) => { if (v) p.leverages[l.id] = { note: '' }; else delete p.leverages[l.id] })} />
            {plan.leverages[l.id] && <div className="pl-[30px]"><Words label={`How you use ${l.name.toLowerCase()}`} value={plan.leverages[l.id].note} onChange={(v) => edit((p) => { p.leverages[l.id].note = v })} /></div>}
          </div>
        ))}
      </Part>

      <Part title="Debt" art="good-vs-bad-debt" said={step('debt')}>
        <Tick label="I would have to borrow" checked={plan.debt.needed} onChange={(v) => edit((p) => { p.debt.needed = v })} />
        {plan.debt.needed && (
          // The plan keeps whole percentages here, not shares.
          <Grid>
            <Amount label="Yearly return you expect" unit="%" value={plan.debt.roi} onChange={(v) => edit((p) => { p.debt.roi = v })} />
            <Amount label="Yearly cost of the loan" unit="%" value={plan.debt.cost} onChange={(v) => edit((p) => { p.debt.cost = v })} />
          </Grid>
        )}
      </Part>
    </>
  )
}

const offerName = (layer: (typeof PLANNER.offerLayers)[number], o: Offer) => o.name || layer.types.find((t) => t.id === o.type)?.name || 'Offer'

function Sale({ plan, result, edit }: Props) {
  const stage = (id: string) => result.stages.items.find((s) => s.id === id)!
  const { mvp, mmp } = plan.product
  const counts = [['contacted', 'People contacted'], ['replied', 'Replied'], ['calls', 'Calls held'], ['paid', 'Paid']] as const
  const expected = result.sales.expected
  return (
    <>
      <Part title="Test it first" art="luck-and-risk" intro="Build the smallest thing that shows whether your riskiest guess is right." said={stage('mvp')}>
        <Words label="Your riskiest guess" rows={2} value={mvp.assumption} onChange={(v) => edit((p) => { p.product.mvp.assumption = v })} />
        <Words label="The test, as a prediction" hint="For example: 3 of 10 parents I call will book a paid lesson." rows={2} value={mvp.test} onChange={(v) => edit((p) => { p.product.mvp.test = v })} />
        <label className="block text-[14px] font-semibold">Date of the test
          <input type="date" value={mvp.date} onChange={(e) => edit((p) => { p.product.mvp.date = e.target.value })} className="field mt-1 block min-h-[42px] px-3 text-[15px] font-normal" />
        </label>
        <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-[15px] font-semibold">Did the prediction hold?</p><Answer label="Did the prediction hold?" value={mvp.result} onChange={(m) => edit((p) => { p.product.mvp.result = m })} /></div>
        <Words label="What it includes" rows={2} value={mvp.inScope} onChange={(v) => edit((p) => { p.product.mvp.inScope = v })} />
        <Words label="What you leave out" rows={2} value={mvp.leftOut} onChange={(v) => edit((p) => { p.product.mvp.leftOut = v })} />
      </Part>

      <Part title="Find the first customer" art="social-capital" said={result.sales}>
        <Words label="Who exactly is the customer?" hint="One kind of person, and the moment they need you." rows={2} value={plan.sales.icp} onChange={(v) => edit((p) => { p.sales.icp = v })} />
        {PLANNER.sales.assets.map((a) => (
          <Question key={a.id} rows={1} name={a.name} hint={a.what} words={['Ready', 'Partly', 'Not yet']} value={plan.sales.assets[a.id]} onChange={(v) => edit((p) => { p.sales.assets[a.id] = v })} />
        ))}
        <Grid>
          {counts.filter(([k]) => k !== 'calls' || !plan.sales.noCall).map(([k, label]) => (
            <Amount key={k} label={label} value={plan.sales[k]} onChange={(v) => edit((p) => { p.sales[k] = Math.round(v ?? 0) })} />
          ))}
        </Grid>
        <Tick label="They buy without a call" checked={plan.sales.noCall} onChange={(v) => edit((p) => { p.sales.noCall = v })} />
        {expected && <p className="text-[14px] text-mist">A common rule of thumb for that many contacts: about {fix(expected.replied)} replies and {fix(expected.paid)} paying.</p>}
      </Part>

      <Part title="The first sale" art="producer-mindset" said={stage('mmp')}>
        <Choice label="The offer you will sell first" value={mmp.offer ?? ''} onChange={(v) => edit((p) => { p.product.mmp.offer = v || null })}>
          <option value="">Not chosen</option>
          {PLANNER.offerLayers.flatMap((l) => plan.offers[l.id].map((o) => <option key={o.id} value={o.id}>{offerName(l, o)}</option>))}
        </Choice>
        <p className="!mt-1.5 text-[13px] text-fog">Offers are written in the next stage, Build the offers.</p>
        <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-[15px] font-semibold">Has a stranger paid for it?</p><Answer label="Has a stranger paid for it?" words={['Paid', 'Promised', 'No']} value={mmp.paid} onChange={(m) => edit((p) => { p.product.mmp.paid = m })} /></div>
        <Words label="What it includes" rows={2} value={mmp.inScope} onChange={(v) => edit((p) => { p.product.mmp.inScope = v })} />
        <Words label="What you leave out" rows={2} value={mmp.leftOut} onChange={(v) => edit((p) => { p.product.mmp.leftOut = v })} />
      </Part>
    </>
  )
}

function Offers({ plan, result, edit }: Props) {
  const data = planData(useNumbers())
  const cur = data.profile.currency
  return (
    <>
      <Part title="Your offers" art="passive-income-ladder" intro="Four kinds of offer, so that there is something to buy at each step." said={result.offers}>
        {PLANNER.offerLayers.map((l) => (
          <div key={l.id} className="border-t border-rim pt-4 first:border-0 first:pt-0">
            <div className="flex items-center gap-3">
              <Picture art={OFFER_ART[l.id]} className="h-[72px] w-[80px]" />
              <div>
                <p className="text-[16px] font-semibold">{l.n}. {l.name}</p>
                <p className="text-[14px] text-fog">{l.hint}</p>
              </div>
            </div>
            <div className="mt-3 space-y-3">
              {plan.offers[l.id].map((o, i) => {
                const set = (change: (x: Offer) => void) => edit((p) => change(p.offers[l.id][i]))
                const value = valueOf(o, data)
                return (
                  <Card key={o.id} label={offerName(l, o)}>
                    <div className="flex items-end gap-3">
                      <div className="min-w-0 flex-1"><Words label="Name" hint={l.types.find((t) => t.id === o.type)?.name} value={o.name} onChange={(v) => set((x) => { x.name = v })} /></div>
                      <Remove what={offerName(l, o)} onClick={() => edit((p) => { p.offers[l.id].splice(i, 1); if (p.product.mmp.offer === o.id) p.product.mmp.offer = null })} />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-[14px] font-semibold">Can people buy it today?</p><Answer label={`${offerName(l, o)}: can people buy it today?`} words={['Yes', 'Partly', 'Planned']} value={o.state} onChange={(m) => set((x) => { x.state = m })} /></div>
                    <Words label="What they get, and the price" rows={2} value={o.note} onChange={(v) => set((x) => { x.note = v })} />
                    <details>
                      <summary className="cursor-pointer py-1 text-[14px] font-semibold text-seafoam">Make it worth more</summary>
                      <div className="mt-2 grid gap-3 sm:grid-cols-2">
                        {PLANNER.valueDrivers.map((d) => <Words key={d.id} label={d.name} hint={d.ask} rows={2} value={o.value[d.id]} onChange={(v) => set((x) => { x.value[d.id] = v })} />)}
                      </div>
                      {value && <p className="mt-2 flex gap-2 text-[14px] text-mist"><Sign state={value.state} />{value.headline}</p>}
                    </details>
                  </Card>
                )
              })}
              <Choice label={`Add: ${l.name.toLowerCase()} offer`} value="" onChange={(type) => edit((p) => { p.offers[l.id].push({ id: newId(), type, name: '', state: 'unset', note: '', value: Object.fromEntries(PLANNER.valueDrivers.map((d) => [d.id, ''])) }) })}>
                <option value="">Choose a type</option>
                {l.types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </Choice>
            </div>
          </div>
        ))}
      </Part>
      <Part title="Is each customer worth winning?" art="roi-beats-borrowing-cost" intro="A customer should bring in more than three times what it costs to win them.">
        <Grid>
          <Amount label="One customer brings in" unit={cur} value={plan.ltv} onChange={(v) => edit((p) => { p.ltv = v })} />
          <Amount label="Winning one costs" unit={cur} value={plan.cac} onChange={(v) => edit((p) => { p.cac = v })} />
        </Grid>
        {result.offers.ratio !== null && <p className="text-[15px]">Each one brings in <b>{fix(result.offers.ratio)}</b> times what they cost.</p>}
      </Part>
    </>
  )
}

function Handover({ plan, result, edit }: Props) {
  const settings = useNumbers()
  return (
    <>
      <Part title="Systems other people can run" art="systemize-it" intro="Start with the thing you do most often that only works because you do it. It passes only when somebody else has done it without you." said={result.bricks}>
        {plan.bricks.map((b, i) => (
          <Card key={b.id} label={b.name || `System ${i + 1}`}>
            <div className="flex items-end gap-3">
              <div className="min-w-0 flex-1"><Words label={`System ${i + 1}`} value={b.name} onChange={(v) => edit((p) => { p.bricks[i].name = v })} /></div>
              <Remove what={b.name || `system ${i + 1}`} onClick={() => edit((p) => { p.bricks.splice(i, 1) })} />
            </div>
            {PLANNER.brick.parts.map((x) => <Words key={x.id} label={x.name} hint={x.test} rows={x.id === 'blueprint' ? 5 : 2} value={b.parts[x.id]} onChange={(v) => edit((p) => { p.bricks[i].parts[x.id] = v })} />)}
            <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-[14px] font-semibold">Has somebody else run it without you?</p><Answer label="Has somebody else run it without you?" words={['They did', 'Trying', 'Got stuck']} value={b.stranger} onChange={(m) => edit((p) => { p.bricks[i].stranger = m })} /></div>
            {result.bricks.items[i]?.issues.map((x) => <p key={x} className="text-[14px] text-mist">{x}</p>)}
          </Card>
        ))}
        <button type="button" onClick={() => edit((p) => { p.bricks.push(newBrick(planData(settings), newId())) })} className="btn btn-outline">Add a system</button>
      </Part>
      <Part title="Your week" art="human-vs-capital" intro="How many hours you spend in each role." said={result.roles}>
        {PLANNER.roles.items.map((r) => (
          <Amount key={r.id} label={`${r.name}: ${r.question}`} unit="h" value={plan.roles[r.id as keyof Plan['roles']]} onChange={(v) => edit((p) => { p.roles[r.id as keyof Plan['roles']] = v ?? 0 })} />
        ))}
      </Part>
    </>
  )
}

function Enough({ plan, result, edit }: Props) {
  const cur = useNumbers().currency
  return (
    <>
      <Part title="How much is enough?" art="never-enough" intro="Without a number and a rule, a business grows until it takes all your time. The number itself is under Your numbers." said={result.enough}>
        <Words label="Your stop rule" hint="When you reach enough, what will you do, and what will you turn down?" rows={3} value={plan.enough.stopRule} onChange={(v) => edit((p) => { p.enough.stopRule = v })} />
      </Part>
      <Part title="Pay profit first" art="profit-first" said={result.profitFirst}>
        <Tick label="Set profit aside before costs" checked={plan.profitFirst.on} onChange={(v) => edit((p) => { p.profitFirst.on = v })} />
        {plan.profitFirst.on && (
          <>
            <Amount label="Share of revenue" percent value={plan.profitFirst.rate} onChange={(v) => edit((p) => { p.profitFirst.rate = Math.min(1, v ?? 0) })} />
            <dl className="divide-y divide-rim border-y border-rim text-[15px]">
              {result.profitFirst.accounts.map((a, i) => (
                <div key={a.id} className="flex justify-between gap-4 py-2"><dt>{a.name}<span className="block text-[13px] text-fog">{PLANNER.profitFirst.accounts[i].purpose} {a.note}</span></dt><dd className="money">{money(a.amount)} {cur}</dd></div>
              ))}
            </dl>
          </>
        )}
      </Part>
      <Part title="Could it grow very large?" art="zero-to-one" intro="Seven harder questions, for a business you want to take far. Most good businesses don’t need them." said={result.thiel ?? undefined}>
        <Tick label="Ask me these seven" checked={!!plan.thiel} onChange={(v) => edit((p) => { p.thiel = v ? Object.fromEntries(PLANNER.thiel.map((t) => [t.id, { state: 'unset' as const, note: '' }])) : null })} />
        {plan.thiel && PLANNER.thiel.map((t) => <Question key={t.id} name={`${t.n}. ${t.name}`} hint={t.tests} value={plan.thiel![t.id]} onChange={(v) => edit((p) => { p.thiel![t.id] = v })} />)}
      </Part>
      <Part title="What you will do" art="three-roadmaps" said={result.verdict}>
        <Words label="Your decision and next step" hint="Who will do what, and by when?" rows={4} value={plan.decision} onChange={(v) => edit((p) => { p.decision = v })} />
      </Part>
    </>
  )
}

const FORMS: Record<StageId, (p: Props) => ReactNode> = { screen: Screen, money: Money, sale: Sale, offers: Offers, handover: Handover, enough: Enough }

export function StageForm({ stage, ...props }: Props & { stage: StageId }) {
  const Form = FORMS[stage]
  return <div className="space-y-5"><Form {...props} /></div>
}

