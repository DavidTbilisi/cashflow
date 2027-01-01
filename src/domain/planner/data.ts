/** What the planner asks, and the lists to choose from. The ids are part of the
 *  exported file format, so renaming one breaks plans people have saved. */

export const CURRENCIES = ['USD', 'EUR', 'GBP', 'GEL']

/** The player's own numbers. Typed in, kept on the device, never part of the game's code. */
export interface PlannerSettings {
  currency: string
  /** Money needed each month. */
  need: number
  enoughLo: number
  enoughHi: number
  /** Share of revenue given away, for new plans (0 to 1). */
  giving: number
  capHours: number
  /** What one unit of another currency is worth in `currency`. */
  rates: Record<string, number>
}

export const DEFAULT_SETTINGS: PlannerSettings = {
  currency: 'USD', need: 0, enoughLo: 0, enoughHi: 0, giving: 0, capHours: 40, rates: {},
}

const types = (list: string) => list.split('; ').map((t) => ({ id: t.split('=')[0], name: t.split('=')[1] }))
const engine = (group: string, per: 'hour' | 'month' | 'sale', list: string) => types(list).map((t) => ({ ...t, group, per }))

export const PLANNER = {
  necst: [
    { id: 'N', name: 'Need', checks: 'Do buyers already pay somebody to solve this, or is it something only you want?', ask: 'Who has this need, and what do they pay today?' },
    { id: 'E', name: 'Entry', checks: 'Is it hard to copy? If anyone could start the same thing tomorrow, you compete on price.', ask: 'Could somebody copy this in a week? What stops them?' },
    { id: 'C', name: 'Control', checks: 'Do you hold the price, the customers and the channel, or can somebody else take them away?', ask: 'If your main platform changed its rules tomorrow, what would happen to your income?' },
    { id: 'S', name: 'Scale', checks: 'Can it serve many more people, or change much more for each one, without more of your hours?', ask: 'Would ten times the customers take ten times your time?' },
    { id: 'T', name: 'Time', checks: 'Does the income go on when you are away for a week, a month, three months?', ask: 'What exactly needs you there, and could somebody else do it?' },
  ],
  criteria: [
    { id: 'c1', n: 1, en: 'Starts without capital', hint: 'You can begin without spending your savings.' },
    { id: 'c2', n: 2, en: 'Flexible hours', hint: 'It fits around your job and family.' },
    { id: 'c3', n: 3, en: 'Uses skills you have', hint: 'You don’t have to learn a new trade first.' },
    { id: 'c4', n: 4, en: 'Uses what you already have', hint: 'Tools, audience, people or papers you already own.' },
    { id: 'c5', n: 5, en: 'Can be automated', hint: 'Each customer leaves something you can use again.' },
    { id: 'c6', n: 6, en: 'Reaches customers abroad', hint: 'It isn’t limited to your local market.' },
  ],
  formula: [
    { id: 'need', name: 'Need', hint: 'What problem does somebody have?', missing: 'a clever solution looking for a problem' },
    { id: 'value', name: 'Value', hint: 'What do you give them that solves it?', missing: 'a need with nothing that fills it' },
    { id: 'exchange', name: 'Exchange', hint: 'How do they pay you for it?', missing: 'charity, a hobby, or attention without revenue' },
    { id: 'customer', name: 'Customer', hint: 'Who is the real person who pays?', missing: 'a product its maker loves and nobody pays for' },
  ],
  questions: [
    { id: 'pain', n: 1, name: 'Pain', prompt: 'What real pain or desire is there?' },
    { id: 'offer', n: 2, name: 'Offer', prompt: 'What solves it?' },
    { id: 'payer', n: 3, name: 'Payer', prompt: 'Who pays?' },
    { id: 'flow', n: 4, name: 'Flow', prompt: 'How does the money reach you, and how often?' },
    { id: 'cost', n: 5, name: 'Cost', prompt: 'What does it really cost, your time included?' },
    { id: 'leverage', n: 6, name: 'Leverage', prompt: 'What lets it grow without the same growth in work?' },
    { id: 'kill', n: 7, name: 'Kill', prompt: 'What could end it?' },
  ],
  currencies: [
    { id: 'compliment', n: 0, name: 'Praise', gives: '“I love it”, “Tell me when it opens”', state: 'fail' },
    { id: 'time', n: 1, name: 'Their time', gives: 'A second meeting, a real trial, feedback on a draft', state: 'warn' },
    { id: 'reputation', n: 2, name: 'Their name', gives: 'An introduction, a public recommendation', state: 'warn' },
    { id: 'cash', n: 3, name: 'Cash', gives: 'A deposit, a pre-order, a paid invoice', state: 'pass' },
  ],
  leverages: [
    { id: 'financial', name: 'Money', hint: 'Borrowed or invested money', permissioned: true },
    { id: 'human', name: 'People', hint: 'Employees, contractors, partners', permissioned: true },
    { id: 'digital', name: 'Code and content', hint: 'Made once, serves many', permissioned: false },
    { id: 'network', name: 'Audience', hint: 'Trust, brand, channels', permissioned: null },
  ],
  multiples: [
    { id: 'saas', label: 'Software subscription', lo: 5, hi: 15 },
    { id: 'education', label: 'Education with a set curriculum', lo: 3, hi: 8 },
    { id: 'service', label: 'Service that takes your time', lo: 1, hi: 3 },
    { id: 'content', label: 'Content or media', lo: 2, hi: 6 },
  ],
  offerLayers: [
    { id: 'attraction', n: 1, name: 'Attraction', hint: 'Brings people in cheaply.', types: types('win-your-money-back=Win your money back; giveaways=Giveaway; decoy-offer=Decoy offer; buy-x-get-y-free=Buy X, get Y free; pay-less-now-or-pay-more-later=Pay less now or more later; free-goodwill-offer=Free gift') },
    { id: 'upsell', n: 2, name: 'Upsell', hint: 'More for people who said yes.', types: types('classic-upsell=Classic upsell; menu-upsell-a-b-upsell=This one or that one; anchor-upsell-three-price-menu=Three-price menu; rollover-upsell=Credit from the last purchase') },
    { id: 'downsell', n: 3, name: 'Downsell', hint: 'A smaller yes for people who said no.', types: types('payment-plan-downsell=Payment plan; trial-with-penalty=Trial with conditions; feature-downsell=Fewer features') },
    { id: 'continuity', n: 4, name: 'Continuity', hint: 'Money that comes every month.', types: types('continuity-bonus-offers=Subscription with a bonus; continuity-discount-offers=Subscription with a discount; waived-fee-offer=Waived joining fee') },
  ],
  valueDrivers: [
    { id: 'dream-outcome', name: 'Dream outcome', side: 'raise', ask: 'What do they get in the end?' },
    { id: 'perceived-likelihood', name: 'Perceived likelihood', side: 'raise', ask: 'Why will they believe it works?' },
    { id: 'time-delay', name: 'Time delay', side: 'lower', ask: 'How do you make it faster?' },
    { id: 'effort-and-sacrifice', name: 'Effort and sacrifice', side: 'lower', ask: 'How do you make it easier for them?' },
  ],
  engineGroups: [
    { id: 'service', name: 'Your time' }, { id: 'digital', name: 'Digital' }, { id: 'land', name: 'Land and property' },
    { id: 'machine', name: 'Machines' }, { id: 'financial', name: 'Money' },
  ],
  engines: [
    { id: 'service', name: 'Service or lessons', group: 'service', per: 'hour', esbi: 'S', multiple: 'service' },
    ...engine('digital', 'month', 'software-subscriptions=Software subscription; mobile-apps=Mobile app'),
    ...engine('digital', 'sale', 'online-courses=Online course; digital-templates=Digital templates; e-commerce-brands=Online shop; affiliate-platforms=Affiliate site; book-royalties=Book royalties; music-licensing=Music licensing; stock-photography=Stock photography'),
    ...engine('land', 'month', 'rental-properties=Rental property; self-storage-units=Self storage; mobile-home-parks=Mobile home park; rv-parks=RV park; billboards=Billboard; cell-tower-leases=Cell tower lease; solar-farm-leases=Solar farm lease; wind-turbine-leases=Wind turbine lease; parking-lots=Parking lot'),
    ...engine('machine', 'sale', 'vending-machines=Vending machines; atm-machines=ATM machines'),
    ...engine('financial', 'month', 'index-funds=Index funds'),
  ] as { id: string; name: string; group: string; per: 'hour' | 'month' | 'sale'; esbi?: string; multiple?: string }[],
  /** `only` marks a status of one country; its limits are in that currency. */
  tax: {
    statuses: [
      { id: 'standard', name: 'A rate on profit', hint: 'Enter the rate that applies to you.', rule: { kind: 'profit', rate: null } },
      { id: 'micro', name: 'Georgia: micro business', only: 'GEL', hint: '0% under GEL 30,000 a year, with no staff. Consulting and trade don’t qualify.', rule: { kind: 'turnover', rate: 0, ceiling: 30000 } },
      { id: 'small', name: 'Georgia: small business', only: 'GEL', hint: '1% of turnover up to GEL 500,000 a year, 3% above it. Consulting doesn’t qualify.', rule: { kind: 'turnover', rate: 0.01, ceiling: 500000, above: 0.03 } },
      { id: 'fixed', name: 'Georgia: fixed fee', only: 'GEL', hint: 'A monthly fee per chair, bay or oven, for a few trades.', rule: { kind: 'fee' } },
      { id: 'rental', name: 'Georgia: residential rental', only: 'GEL', hint: '5% of rent, once registered.', rule: { kind: 'turnover', rate: 0.05 } },
      { id: 'vzp', name: 'Georgia: virtual zone', only: 'GEL', hint: 'An IT company selling abroad. Check the current rules first.', rule: { kind: 'profit', rate: 0, unverified: true } },
    ] as { id: string; name: string; only?: string; hint: string; rule: Record<string, unknown> & { kind: string } }[],
    vat: { threshold: 100000, rate: 0.18 },
  },
  brick: {
    parts: [
      { id: 'blueprint', name: 'Steps', test: 'The exact steps, in order. Could a stranger follow them without asking?' },
      { id: 'pass-fail', name: 'Done right means', test: 'One yes-or-no test that tells good work from bad.' },
      { id: 'process', name: 'How it gets fixed', test: 'When it breaks, who changes the steps, and when?' },
      { id: 'checklist', name: 'Checklist', test: 'The short list they tick while they work.' },
      { id: 'measure', name: 'The number you watch', test: 'One number that says it worked while you were away.' },
    ],
    failures: [
      'All Blueprint and no test: the steps are written, but “done right” is still only in your head.',
      'Skipping Process: with no way to fix the steps, you will slowly end up doing the work again.',
    ],
  },
  stages: [
    { id: 'idea', n: 1, name: 'Idea', test: 'Every check has an answer and none fails.' },
    { id: 'mvp', n: 2, name: 'Test', test: 'One dated prediction was tested, and the result is written down.' },
    { id: 'mmp', n: 3, name: 'First sale', test: 'One offer exists and a stranger has paid for it.' },
    { id: 'growth', n: 4, name: 'Growth', test: 'A customer brings in over 3 times what they cost, and somebody else runs a system.' },
  ],
  sales: {
    assets: [
      { id: 'pitch', n: 1, name: 'One-page pitch', what: 'The value, the price, the costs and what is left.' },
      { id: 'page', n: 2, name: 'Landing page', what: 'A headline, three sentences and one button.' },
      { id: 'calendar', n: 3, name: '30 days of posts', what: 'Each post answers one customer pain.' },
      { id: 'positioning', n: 4, name: 'Who it’s for, and why you', what: 'Your customer, your difference, your message.' },
      { id: 'pricing', n: 5, name: 'Price list', what: 'Answers “what do you charge?” in 30 seconds.' },
    ],
    funnel: [{ id: 'outreach', name: 'Reaching out' }, { id: 'followup', name: 'Following up' }, { id: 'call', name: 'Sales call' }],
  },
  roles: {
    items: [
      { id: 'entrepreneur', name: 'Entrepreneur', question: 'What could this become?', failure: 'Big plans that never get done' },
      { id: 'manager', name: 'Manager', question: 'How do we keep this organized?', failure: 'Order without direction' },
      { id: 'technician', name: 'Technician', question: 'What needs doing right now?', failure: 'You work in the business, never on it' },
    ],
  },
  profitFirst: {
    accounts: [
      { id: 'income', name: 'Income', purpose: 'All revenue lands here.' },
      { id: 'profit', name: 'Profit', purpose: 'Set aside first.' },
      { id: 'pay', name: 'Your pay', purpose: 'Your salary.' },
      { id: 'tax', name: 'Tax', purpose: 'Kept for the tax bill.' },
      { id: 'opex', name: 'Running costs', purpose: 'Everything the business spends.' },
    ],
  },
  thiel: [
    { id: 'technology', n: 1, name: 'Technology', tests: 'Is it ten times better, rather than a little better?' },
    { id: 'timing', n: 2, name: 'Timing', tests: 'Is now the right time to start?' },
    { id: 'monopoly', n: 3, name: 'Monopoly', tests: 'Do you start with a big share of a small market?' },
    { id: 'people', n: 4, name: 'People', tests: 'Do you have the right team?' },
    { id: 'distribution', n: 5, name: 'Distribution', tests: 'Can you deliver it, and not only make it?' },
    { id: 'durability', n: 6, name: 'Durability', tests: 'Will you still hold your place in 10 to 20 years?' },
    { id: 'secret', n: 7, name: 'Secret', tests: 'Do you see a chance that others don’t?' },
  ],
  flow: ['necst', 'criteria', 'formula', 'questions', 'economics', 'asset', 'leverage', 'debt', 'decide'].map((key, i) => ({ n: i + 1, key, text: '' })),
  tiers: [
    { id: 'S', lo: 4, hi: 5, strictHi: false }, { id: 'A', lo: 3, hi: 4, strictHi: false },
    { id: 'B', lo: 2, hi: 3, strictHi: false }, { id: 'C', lo: 0, hi: 2, strictHi: true },
  ],
  rules: {
    sTrap: { text: 'To get out, build a system that other people can run.' },
    permission: { text: 'Borrowed money needs a lender and staff need to say yes. Code and content need neither.' },
    ltvCac: { text: 'Below 3, each new customer leaves too little to pay for the next one.' },
    doubleS: { text: 'A plan to be away is not proof that it works.' },
    enoughLtv: { text: 'Staying small only works if each customer earns more than they cost to win.' },
    vat: { text: 'The small business rate doesn’t cover it.' },
    valueBottom: { text: 'nothing here makes it faster or easier.' },
  },
  traps: {
    business: [
      'Treating debt as the only leverage leaves out people, code and an audience.',
      'Confusing audience attention with revenue: followers don’t pay until they buy.',
      'Skipping kill questions is expensive: name what could end this before it does.',
    ],
    offer: ['Single-layer offers leave money behind: people who would buy more, or monthly, have no way to.'],
  },
}

/** Everything the engine reads: the lists above plus this player's numbers. */
export function planData(s: PlannerSettings) {
  return {
    ...PLANNER,
    profile: {
      currency: s.currency, currencies: CURRENCIES, fx: { ...s.rates, [s.currency]: 1 } as Record<string, number>,
      deficit: s.need, enough: { lo: s.enoughLo, hi: s.enoughHi }, tithe: s.giving, capHours: s.capHours,
      ltvCacFloor: 3, leverageStack: 2, sellRung: 1, warmFunnel: { replied: 20, paid: 1 }, clientCap: 0.15, defaultTax: 'standard',
    },
  }
}
export type PlanData = ReturnType<typeof planData>
