import { DEFAULT_SETTINGS, PLANNER, planData, type PlannerSettings } from './data'
import { blankBuild, clone, fix, newBrick, newRung, type Mark, type Plan, type Rung } from './engine'

/** The numbers the examples are measured against, so they read the same for everyone. */
export const EXAMPLE_SETTINGS: PlannerSettings = { ...DEFAULT_SETTINGS, need: 3000, enoughLo: 6000, enoughHi: 9000 }

type Four = [string, string, string, string]
interface Sketch {
  id: string; name: string; summary: string
  lines: (Pick<Rung, 'engine' | 'name' | 'price' | 'units' | 'accept' | 'expensive' | 'hoursPerWeek' | 'prepHours' | 'costMonth' | 'multiple' | 'note'> & { per?: Rung['per'] })[]
  /** Need, value, exchange, customer. */
  formula: Four
  /** Pain, offer, payer, flow, cost, leverage, kill. */
  questions: [string, string, string, string, string, string, string]
  /** No capital, flexible, skills, what you have, automated, abroad. */
  fit: [string, string, string, string, string, string]
  leverages: Record<string, string>
  costs: { fixed: number; risk: number }
  mvp: { assumption: string; test: string; date: string; inScope: string; leftOut: string }
  icp: string
  funnel: { contacted: number; replied: number; calls: number; paid: number }
  /** One offer for each layer; the first sale is the one marked. */
  offers: Record<string, { type: string; name: string; note: string }>
  first: { layer: string; worth: Four; inScope: string; leftOut: string }
  ltv: number; cac: number
  /** Name, then steps, done right, how it gets fixed, checklist, number. */
  system: [string, string, string, string, string, string]
  week: [number, number, number]
  stopRule: string
  decision: string
}

const SKETCHES: Sketch[] = [
  {
    id: 'booking', name: 'Booking software for physiotherapists', summary: 'Patients book, pay a deposit and get reminders, so small clinics lose fewer visits.',
    lines: [{
      engine: 'software-subscriptions', name: 'Clinic subscription', price: 45, units: 140, accept: 35, expensive: 70, hoursPerWeek: 10, prepHours: 0, costMonth: 900, multiple: 'saas',
      note: 'Need: clinics already pay for missed visits. Entry: it connects to the record systems clinics use, which took a year. Control: own website, own customer list. Scale: a new clinic sets itself up. Time: support and hosting run without the owner.',
    }],
    formula: ['About one visit in ten is missed, and the clinic loses the fee.', 'Deposits and reminders, set up in an afternoon.', 'A monthly card payment, cancelled at any time.', 'The owner of a clinic with two to six therapists.'],
    questions: ['An empty hour can’t be sold again.', 'Booking with a deposit and two reminders.', 'The clinic owner, who sees the lost fees.', 'Card payment on the first of each month.', 'Hosting, a part-time support person, and ten hours a week.', 'The same software serves every clinic.', 'A record system adds the same feature. Watch the two largest, and stay the easiest to set up.'],
    fit: ['The first version ran on free tools.', 'No fixed hours; support has its own rota.', 'Years of building web software.', 'A laptop, and two clinics that were willing to talk.', 'Sign-up, billing and reminders need nobody.', 'Clinics in four countries use it.'],
    leverages: { digital: 'One product for every clinic.', human: 'A part-time support person.' },
    costs: { fixed: 250, risk: 300 },
    mvp: { assumption: 'Clinics will ask patients for a deposit.', test: '3 of 10 clinics will take deposits through a plain form for two weeks.', date: '2026-02-10', inScope: 'A form, a payment link and a text message sent by hand.', leftOut: 'Calendars, accounts, an app.' },
    icp: 'A clinic owner with two to six therapists, in the week after a day with three empty hours.',
    funnel: { contacted: 120, replied: 38, calls: 24, paid: 9 },
    offers: {
      attraction: { type: 'free-goodwill-offer', name: 'Missed-visit calculator', note: 'Free. Shows what empty hours cost the clinic each month.' },
      upsell: { type: 'menu-upsell-a-b-upsell', name: 'One site or several', note: '$45 for one address, $80 for up to three.' },
      downsell: { type: 'feature-downsell', name: 'Reminders only', note: '$19 a month for clinics that don’t want deposits.' },
      continuity: { type: 'continuity-bonus-offers', name: 'Clinic subscription', note: '$45 a month, with the setup done for them.' },
    },
    first: { layer: 'continuity', worth: ['A full calendar.', 'Three clinics show their numbers before and after.', 'Running the same afternoon.', 'We move their existing bookings for them.'], inScope: 'Booking, deposits, two reminders.', leftOut: 'Records, invoices, video calls.' },
    ltv: 900, cac: 140,
    system: ['Setting up a new clinic', '1. Send the welcome form. 2. Import their calendar file. 3. Add therapists and prices. 4. Book and cancel a test visit. 5. Send the clinic its link.', 'The clinic takes a real booking with a deposit within 48 hours.', 'Every clinic that gets stuck adds one line to the steps on Friday.', 'Form, calendar, prices, test visit, link sent.', 'Share of new clinics with a booking in 48 hours.'],
    week: [5, 6, 10],
    stopRule: 'At 9,000 a month, stop adding features, keep support fast, and take Fridays off.',
    decision: 'Write to clinics in one more country this month, with two of today’s clinics as references.',
  },
  {
    id: 'exam', name: 'Maths exam course', summary: 'A 12-week recorded course with a weekly group lesson, for teenagers with an entrance exam.',
    lines: [
      { engine: 'online-courses', name: 'The course', price: 120, units: 30, accept: 90, expensive: 180, hoursPerWeek: 4, prepHours: 2, costMonth: 350, multiple: 'education', note: 'Need: parents already pay tutors for this exam. Entry: 900 solved problems with common mistakes, built over years. Control: own site and mailing list. Scale: one recording serves every student. Time: lessons are recorded, and marking is automatic.' },
      { engine: 'online-courses', name: 'Weekly group with a tutor', per: 'month', price: 60, units: 40, accept: 45, expensive: 90, hoursPerWeek: 2, prepHours: 1, costMonth: 900, multiple: 'education', note: 'Need: students want somebody to ask. Entry: tutors are trained on the same material. Control: tutors are hired, and students are ours. Scale: a new group needs a new tutor, not the owner. Time: tutors teach every group.' },
    ],
    formula: ['One exam decides the school, and the class at school moves too fast.', 'A plan for 12 weeks, with every kind of problem solved.', 'One payment for the course, and a monthly fee for the group.', 'A parent of a 14-year-old, five months before the exam.'],
    questions: ['Parents fear that their child will miss the place.', 'A plan, recorded lessons and a weekly group.', 'The parent pays and the student uses it.', 'Card payment at sign-up, then monthly for the group.', 'Tutors, video hosting, and nine hours a week.', 'Recordings, and tutors trained with one guide.', 'The exam changes. Check the official programme every September.'],
    fit: ['Recorded at home with a borrowed microphone.', 'Recording happens whenever there is time.', 'Eight years of teaching maths.', 'Old lesson notes became the first problems.', 'Marking and reminders are automatic.', 'Families abroad take the same exam.'],
    leverages: { digital: 'Recorded lessons and automatic marking.', human: 'Two trained tutors.', network: 'A parents’ group that recommends it.' },
    costs: { fixed: 150, risk: 200 },
    mvp: { assumption: 'Students will finish recorded lessons without a teacher beside them.', test: '12 of 20 students will finish week one within seven days.', date: '2026-01-19', inScope: 'One week of lessons, sent by email.', leftOut: 'A website, marking, groups.' },
    icp: 'A parent of a 14-year-old, just after a first practice test went badly.',
    funnel: { contacted: 200, replied: 62, calls: 30, paid: 14 },
    offers: {
      attraction: { type: 'giveaways', name: 'Free practice test', note: 'Shows which five topics to study first.' },
      upsell: { type: 'classic-upsell', name: 'Weekly group', note: '$60 a month, offered after the second week.' },
      downsell: { type: 'payment-plan-downsell', name: 'Course in three payments', note: '3 × $42.' },
      continuity: { type: 'continuity-discount-offers', name: 'Group until the exam', note: '$50 a month when they join for the whole season.' },
    },
    first: { layer: 'downsell', worth: ['A place at the school they want.', 'Last year’s results, with the students’ permission.', 'The practice test shows progress every two weeks.', '25 minutes a day, already planned.'], inScope: '12 weeks of lessons, a practice test every two weeks.', leftOut: 'One-to-one lessons.' },
    ltv: 240, cac: 35,
    system: ['Running a weekly group', '1. Open the week’s guide. 2. Start with the three most missed problems. 3. Each student explains one. 4. Set the homework. 5. Send parents the short note.', 'Four of five students solve the closing problem alone.', 'Tutors add what went wrong to the guide after each group, and it is corrected on Sunday.', 'Guide open, three problems, everyone spoke, homework, note sent.', 'Share of students who solve the closing problem.'],
    week: [5, 6, 9],
    stopRule: 'At 9,000 a month, no new subjects. Use the time for free places.',
    decision: 'Train a third tutor before the autumn season, using only the written guide.',
  },
  {
    id: 'templates', name: 'Spreadsheets for building firms', summary: 'Ready-made spreadsheets that price a building job in ten minutes, sold as downloads.',
    lines: [
      { engine: 'digital-templates', name: 'Pricing pack', price: 69, units: 65, accept: 49, expensive: 99, hoursPerWeek: 4, prepHours: 0, costMonth: 500, multiple: 'content', note: 'Need: builders already pay office staff to price jobs. Entry: 300 tested prices and formulas from real jobs. Control: sold on our own site first. Scale: a file costs nothing to copy. Time: the shop delivers by itself.' },
      { engine: 'digital-templates', name: 'Monthly price updates', per: 'month', price: 12, units: 130, accept: 9, expensive: 20, hoursPerWeek: 2, prepHours: 0, costMonth: 300, multiple: 'content', note: 'Need: material prices change every month. Entry: suppliers send us their lists. Control: own subscribers. Scale: one update serves everyone. Time: an assistant updates the prices.' },
    ],
    formula: ['Builders lose evenings pricing jobs, and lose money when they guess.', 'Type in the measurements and the offer is ready.', 'One payment for the pack, and a small monthly fee for fresh prices.', 'The owner of a building firm with 2 to 15 people.'],
    questions: ['A wrong price loses the job or the profit.', 'A spreadsheet that prices ten common jobs.', 'The owner, who does the pricing at night.', 'Card payment, and the file arrives at once.', 'An assistant for updates, and six hours a week.', 'A file is made once and sold many times.', 'Somebody shares the file for free. The monthly prices are the reason to stay.'],
    fit: ['It needed a spreadsheet and a free shop page.', 'No meetings and no deadlines.', 'Six years of pricing jobs in a building firm.', 'The first version was already in use at work.', 'The shop sells, delivers and sends invoices.', 'Sold in every country that builds in metres.'],
    leverages: { digital: 'Files that are made once.', network: 'Short pricing videos that builders share.' },
    costs: { fixed: 100, risk: 150 },
    mvp: { assumption: 'Builders will trust a price that they didn’t work out themselves.', test: '5 of 15 builders will use the sheet on a real job within ten days.', date: '2026-03-02', inScope: 'One sheet, for bathrooms.', leftOut: 'Other jobs, a shop, a logo.' },
    icp: 'The owner of a small building firm, on the evening when three offers are due.',
    funnel: { contacted: 150, replied: 45, calls: 20, paid: 12 },
    offers: {
      attraction: { type: 'giveaways', name: 'Free bathroom sheet', note: 'Prices one bathroom, in exchange for an email address.' },
      upsell: { type: 'anchor-upsell-three-price-menu', name: 'Three packs', note: '$39 for one job type, $69 for ten, $190 with setup.' },
      downsell: { type: 'feature-downsell', name: 'One job type', note: '$39.' },
      continuity: { type: 'continuity-bonus-offers', name: 'Monthly price updates', note: '$12 a month, with one new job type each quarter.' },
    },
    first: { layer: 'upsell', worth: ['Offers sent the same day, with the profit in them.', 'A video prices a real job from start to finish.', 'The first offer is ready in ten minutes.', 'Only the yellow cells need filling in.'], inScope: 'Ten job types and a printed offer.', leftOut: 'Invoices and bookkeeping.' },
    ltv: 160, cac: 22,
    system: ['The monthly price update', '1. Download the three supplier lists. 2. Paste them into the import sheet. 3. Look at every change above 10%. 4. Price the test house. 5. Send the update.', 'The test house is within 3% of the real invoice.', 'A customer who finds a wrong price gets a month free, and the check is added.', 'Three lists, big changes checked, test house, sent.', 'Wrong prices reported each month.'],
    week: [3, 4, 6],
    stopRule: 'At 9,000 a month, keep the packs as they are and only update prices.',
    decision: 'Make the roofing sheet next, after five customers have paid for it in advance.',
  },
  {
    id: 'books', name: 'Bookkeeping for online shops', summary: 'A fixed monthly price for clean books, done by a trained team with one method.',
    lines: [{
      engine: 'service', name: 'Monthly bookkeeping', per: 'month', price: 290, units: 32, accept: 220, expensive: 400, hoursPerWeek: 6, prepHours: 0, costMonth: 4600, multiple: 'service',
      note: 'Need: shops must file every month, and pay for it already. Entry: rules for every sales platform, tested on 30 shops. Control: clients sign with us and the files are ours. Scale: one bookkeeper handles twelve shops. Time: bookkeepers do the work, and a lead checks it.',
    }],
    formula: ['Sales arrive from five places and never match the bank.', 'Books that match the bank by the tenth of each month.', 'The same price every month, paid in advance.', 'The owner of an online shop that sells 20,000 to 200,000 a month.'],
    questions: ['They don’t know if they made money until the tax bill comes.', 'Clean books and a one-page report by the tenth.', 'The shop owner.', 'Direct debit on the first, before the work.', 'Three part-time bookkeepers, and six hours a week of checking.', 'A team that follows one method, and import tools.', 'A serious mistake in a tax return. Two people check each one, and insurance covers the rest.'],
    fit: ['Clients pay in advance, so they paid for the first bookkeeper.', 'The deadlines are known a year ahead.', 'A qualification in accounting.', 'An accounting program and one shop as a client.', 'Sales are imported and matched by rules.', 'Shops in several countries, with a local partner for taxes.'],
    leverages: { human: 'Three trained bookkeepers.', digital: 'Import rules that match most sales.' },
    costs: { fixed: 350, risk: 350 },
    mvp: { assumption: 'Shop owners will pay a fixed price before they see the work.', test: '2 of 10 owners will pay for the first month in advance.', date: '2026-01-12', inScope: 'One month of books, done by hand.', leftOut: 'Software, a website, yearly accounts.' },
    icp: 'An online shop owner who has just paid a fine for a late return.',
    funnel: { contacted: 90, replied: 30, calls: 18, paid: 7 },
    offers: {
      attraction: { type: 'win-your-money-back', name: 'Book check', note: '$90, returned if we find nothing to fix.' },
      upsell: { type: 'classic-upsell', name: 'Catch up on last year', note: 'From $600, offered after the check.' },
      downsell: { type: 'feature-downsell', name: 'Quarterly books', note: '$140 a month for small shops.' },
      continuity: { type: 'waived-fee-offer', name: 'Monthly bookkeeping', note: '$290 a month. No joining fee if they stay a year.' },
    },
    first: { layer: 'continuity', worth: ['They know each month what they earned.', 'A sample report from a real shop, with names removed.', 'First report by the tenth of next month.', 'They give us read access once, and nothing more.'], inScope: 'Matching, the monthly report and the sales tax return.', leftOut: 'Payroll and yearly accounts.' },
    ltv: 2600, cac: 310,
    system: ['Closing a month', '1. Import sales. 2. Match them to the bank. 3. Ask about anything unknown in one message. 4. Fill in the report. 5. Pass it to the second person.', 'The difference from the bank is zero and a second person has signed.', 'Each question that came up twice becomes a rule on the fifteenth.', 'Imported, matched, questions, report, second signature.', 'Share of shops closed by the tenth.'],
    week: [5, 7, 8],
    stopRule: 'At 9,000 a month for me, take no more shops. Recommend a colleague.',
    decision: 'Give the team lead all client calls for one month, and only read the reports.',
  },
  {
    id: 'grants', name: 'Grant alerts for small charities', summary: 'A weekly list of grants each charity can really apply for, by subscription.',
    lines: [{
      engine: 'software-subscriptions', name: 'Alert subscription', price: 29, units: 210, accept: 20, expensive: 45, hoursPerWeek: 7, prepHours: 0, costMonth: 1100, multiple: 'content',
      note: 'Need: charities already pay people to look for grants. Entry: a checked list of 1,400 funders, kept up every week. Control: own mailing list and own data. Scale: one list serves every subscriber. Time: two researchers keep it up to date.',
    }],
    formula: ['Small charities find grants after the deadline.', 'Only the grants that fit, six weeks early.', 'A yearly or monthly subscription.', 'The director of a charity with one to ten staff.'],
    questions: ['Hours spent reading grants that they can’t have.', 'A weekly email with three to five that fit.', 'The director, from the office budget.', 'Yearly invoice, or monthly by card.', 'Two part-time researchers, and seven hours a week.', 'One list for all, sorted by rules.', 'Funders stop publishing openly. Agreements with forty of them lower the risk.'],
    fit: ['It began as a free email.', 'One email a week, prepared in advance.', 'Five years of writing grant applications.', 'A personal list of 200 funders.', 'Sorting and sending are automatic.', 'Funders and charities in many countries.'],
    leverages: { digital: 'One list, sorted for each charity.', network: 'Charity networks that pass it on.', human: 'Two researchers.' },
    costs: { fixed: 200, risk: 250 },
    mvp: { assumption: 'Directors will pay for information that is public.', test: '8 of 40 readers of the free email will pay for a month.', date: '2026-02-23', inScope: 'An email written by hand for three kinds of charity.', leftOut: 'A website, search, accounts.' },
    icp: 'The director of a small charity whose main grant ends within a year.',
    funnel: { contacted: 160, replied: 54, calls: 22, paid: 13 },
    offers: {
      attraction: { type: 'free-goodwill-offer', name: 'One grant a month', note: 'A free email with one grant that fits.' },
      upsell: { type: 'classic-upsell', name: 'Application review', note: '$180 for comments on one application.' },
      downsell: { type: 'trial-with-penalty', name: 'First month for $5', note: 'Then $29, unless they cancel.' },
      continuity: { type: 'continuity-discount-offers', name: 'Alert subscription', note: '$29 a month, or $290 a year.' },
    },
    first: { layer: 'continuity', worth: ['Money for next year’s work.', 'Grants won by subscribers, with links.', 'The first list arrives on Monday.', 'Five questions once, and then only reading.'], inScope: 'The weekly list, sorted by country, topic and size.', leftOut: 'Writing applications for them.' },
    ltv: 480, cac: 60,
    system: ['The weekly list', '1. Open the funders due this week. 2. Record new grants and deadlines. 3. Mark who can apply. 4. Read ten lists as a subscriber would. 5. Schedule the email.', 'No grant on the list is closed, and every link works.', 'A wrong entry is traced to its step on Tuesday, and the step is changed.', 'Funders checked, deadlines, who can apply, ten lists read, scheduled.', 'Wrong entries reported each week.'],
    week: [4, 5, 7],
    stopRule: 'At 9,000 a month, lower the price for the smallest charities.',
    decision: 'Ask three charity networks to offer it to their members this quarter.',
  },
  {
    id: 'subtitles', name: 'Subtitle studio for video teachers', summary: 'Videos back in 24 hours with correct subtitles in three languages, made by a trained team.',
    lines: [{
      engine: 'service', name: 'Monthly plan, eight videos', per: 'month', price: 240, units: 36, accept: 180, expensive: 340, hoursPerWeek: 5, prepHours: 0, costMonth: 4100, multiple: 'service',
      note: 'Need: teachers already pay freelancers for this. Entry: word lists for each channel, and editors who know the subjects. Control: channels sign up on our own site. Scale: more videos need more editors, not the owner. Time: an editor in chief runs each day.',
    }],
    formula: ['Automatic subtitles get subject words wrong, and viewers leave.', 'Correct subtitles in three languages, within a day.', 'A monthly plan, paid in advance.', 'A teacher with a video channel of 20,000 to 500,000 viewers.'],
    questions: ['They lose viewers abroad and spend evenings fixing words.', 'Eight videos a month, in three languages.', 'The channel owner, from advertising income.', 'Card payment before each month.', 'Four part-time editors, and five hours a week.', 'Software makes the draft, and trained editors correct it.', 'Automatic subtitles become perfect. Move towards checking and translating teaching material.'],
    fit: ['Plans are paid in advance, and the tools cost little.', 'Editors work in shifts, and the owner doesn’t.', 'Fluent in three languages.', 'Former classmates who translate.', 'Drafts, word lists and delivery are automatic.', 'Most channels are in other countries.'],
    leverages: { human: 'Four trained editors.', digital: 'Software drafts and a word list for each channel.' },
    costs: { fixed: 250, risk: 300 },
    mvp: { assumption: 'Teachers care enough about correct words to pay more than for automatic ones.', test: '4 of 12 teachers will pay for a second video after one free one.', date: '2026-03-16', inScope: 'One video in one language.', leftOut: 'Plans, a website, three languages.' },
    icp: 'A science teacher whose channel has just begun to grow in another country.',
    funnel: { contacted: 110, replied: 41, calls: 19, paid: 10 },
    offers: {
      attraction: { type: 'free-goodwill-offer', name: 'One free minute', note: 'We correct the first minute of their latest video.' },
      upsell: { type: 'menu-upsell-a-b-upsell', name: 'Three languages or six', note: '$240 or $420 a month.' },
      downsell: { type: 'feature-downsell', name: 'One language', note: '$110 a month.' },
      continuity: { type: 'continuity-bonus-offers', name: 'Monthly plan', note: '$240 for eight videos, with titles translated too.' },
    },
    first: { layer: 'continuity', worth: ['Viewers in new countries.', 'Before and after for three channels.', 'Back within 24 hours.', 'They share a folder once.'], inScope: 'Eight videos, three languages, one correction.', leftOut: 'Voice-over and editing.' },
    ltv: 1900, cac: 190,
    system: ['Correcting one video', '1. Make the draft. 2. Apply the channel’s word list. 3. Correct while listening. 4. A second editor reads without sound. 5. Deliver to the folder.', 'A second editor finds at most two mistakes in ten minutes.', 'Every mistake a client finds goes into that channel’s word list the same day.', 'Draft, word list, listened, second reader, delivered.', 'Mistakes found by clients for each ten videos.'],
    week: [4, 6, 6],
    stopRule: 'At 9,000 a month, keep a waiting list instead of hiring.',
    decision: 'Be away for two weeks in June, and change only what the editor in chief couldn’t solve.',
  },
]

const noted = (ids: { id: string }[], notes: readonly string[], state: Mark = 'pass') =>
  Object.fromEntries(ids.map(({ id }, i) => [id, { state, note: notes[i] ?? '' }]))

function toPlan(s: Sketch): Plan {
  const data = planData(EXAMPLE_SETTINGS)
  const offers = Object.fromEntries(PLANNER.offerLayers.map((l) => {
    const worth = s.first.layer === l.id ? s.first.worth : []
    return [l.id, [{ ...s.offers[l.id], id: `${s.id}-${l.id}`, state: 'pass' as const, value: Object.fromEntries(PLANNER.valueDrivers.map((d, i) => [d.id, worth[i] ?? ''])) }]]
  }))
  return {
    ...blankBuild(data), id: s.id, name: s.name, summary: s.summary, decision: s.decision,
    rungs: s.lines.map((line, i) => {
      const blank = newRung(line.engine!, data, `${s.id}-${i}`)
      // Every one of these runs on a system, so none of them is a job.
      return { ...blank, ...line, per: line.per ?? blank.per, esbi: null, necst: Object.fromEntries(PLANNER.necst.map((q) => [q.id, 'pass' as const])) }
    }),
    formula: noted(PLANNER.formula, s.formula), questions: noted(PLANNER.questions, s.questions), criteria: noted(PLANNER.criteria, s.fit),
    evidence: 'cash',
    leverages: Object.fromEntries(Object.entries(s.leverages).map(([id, note]) => [id, { note }])),
    tax: { status: 'standard', manualRate: 0.2, fixedFee: null },
    costs: s.costs, hours: { dayJob: 0 }, offers, ltv: s.ltv, cac: s.cac,
    bricks: [{ ...newBrick(data, `${s.id}-system`), name: s.system[0], parts: Object.fromEntries(PLANNER.brick.parts.map((p, i) => [p.id, s.system[i + 1]])), stranger: 'pass' }],
    product: {
      mvp: { ...s.mvp, result: 'pass' },
      mmp: { offer: `${s.id}-${s.first.layer}`, paid: 'pass', inScope: s.first.inScope, leftOut: s.first.leftOut },
    },
    sales: { icp: s.icp, assets: noted(PLANNER.sales.assets, []), ...s.funnel, noCall: false },
    roles: { entrepreneur: s.week[0], manager: s.week[1], technician: s.week[2] },
    profitFirst: { on: true, rate: 0.1 },
    enough: { stopRule: s.stopRule },
  }
}

export const EXAMPLES: Plan[] = SKETCHES.map(toPlan)

const COUNTED: Record<Rung['per'], string> = { hour: 'people in each hour', month: 'paying customers', sale: 'sales a month' }

/** A plan of your own that begins from an example. The ideas, prices and systems stay.
 *  Everything that has to happen in real life starts again, because it hasn't happened to you. */
export function startFrom(example: Plan, settings: PlannerSettings): Plan {
  const p = clone(example)
  const blank = blankBuild(planData(settings))
  const open = (group: Plan['criteria']) => Object.values(group).forEach((x) => { x.state = 'unset' })
  ;[p.criteria, p.formula, p.questions, p.sales.assets].forEach(open)
  for (const r of p.rungs) {
    r.note = `${r.note} In the example: ${r.units} ${COUNTED[r.per]}, ${fix(r.hoursPerWeek + r.prepHours)} hours a week, ${r.costMonth} ${r.currency} of costs a month.`
    for (const q in r.necst) r.necst[q] = 'unset'
    Object.assign(r, { units: 0, hoursPerWeek: 0, prepHours: 0, costMonth: 0, accept: 0, expensive: 0 })
  }
  // An offer in the example is only a plan for you.
  for (const cards of Object.values(p.offers)) for (const o of cards) o.state = 'fail'
  for (const b of p.bricks) b.stranger = 'unset'
  Object.assign(p.product.mvp, { date: '', result: 'unset' })
  p.product.mmp.paid = 'unset'
  Object.assign(p.sales, { contacted: 0, replied: 0, calls: 0, paid: 0 })
  return {
    ...p, evidence: null, decision: '', ltv: null, cac: null,
    tax: blank.tax, tithe: blank.tithe, costs: blank.costs, hours: blank.hours, roles: blank.roles, profitFirst: blank.profitFirst, enough: blank.enough,
  }
}
