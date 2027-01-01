/* Business planner: the calculation engine. Pure functions over a plan and the
   planner data; no DOM, no storage, no clock. Ported from a private planning
   tool, whose exported plans load here unchanged. In the code a "rung" is an
   income line and "tithe" is the share of revenue given away. */

const SCHEMA = 1;
// A month is 52/12 weeks, not four.
const WEEKS_PER_MONTH = 52 / 12;
const CYCLE = ['unset', 'pass', 'warn', 'fail'];
const PERS = ['hour', 'month', 'sale'];
const TITLES = {
  necst: 'NECST', criteria: 'Six personal criteria', formula: 'Minimal formula',
  questions: 'Seven questions', economics: 'Unit economics', asset: 'Asset value',
  leverage: 'Leverages', debt: 'Debt rule', decide: 'Decide'
};

// ---------------------------------------------------------------- helpers

function num(v) { const n = typeof v === 'number' ? v : parseFloat(v); return isFinite(n) ? n : 0; }
function has(v) { return v !== null && v !== undefined && v !== '' && isFinite(Number(v)); }
function str(v) { return v === null || v === undefined ? '' : String(v); }
function clone(o) { return JSON.parse(JSON.stringify(o)); }
function valid(s) { return CYCLE.indexOf(s) >= 0 ? s : 'unset'; }
function nextState(s) { return CYCLE[(CYCLE.indexOf(valid(s)) + 1) % CYCLE.length]; }
function findBy(list, id) { return (list || []).find(function (x) { return x.id === id; }) || null; }
function sum(list, key) { return list.reduce(function (a, x) { return a + num(x[key]); }, 0); }
function names(list) { return list.join(', '); }

function money(x) {
  const n = Math.round(num(x));
  const s = Math.abs(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return (n < 0 ? '−' : '') + s;
}
function fix(x, d) {
  const s = num(x).toFixed(d === undefined ? 1 : d);
  return s.indexOf('.') >= 0 ? s.replace(/\.?0+$/, '') : s;
}
function pct(x) {
  const p = num(x) * 100;
  return (Math.abs(p) < 10 ? fix(p, 1) : String(Math.round(p))) + '%';
}

function tally(states) {
  const t = { pass: 0, warn: 0, fail: 0, unset: 0, n: states.length };
  states.forEach(function (s) { t[valid(s)] += 1; });
  return t;
}
// A fail or a warn is already a verdict: more marks cannot improve it.
// All-pass is only a verdict once nothing is left unmarked.
function verdict(t) {
  if (t.fail) return 'fail';
  if (t.warn) return 'warn';
  if (t.unset || !t.n) return 'unset';
  return 'pass';
}

// ------------------------------------------------------------ build shape

/* Product stages.  The two product cards hold only what
   nothing else on the board holds: the assumption, the test and its result, and
   the two scope lists.  Which offer the MMP is, is a pointer to an offer card. */
function blankProduct() {
  return {
    mvp: { assumption: '', test: '', date: '', result: 'unset', inScope: '', leftOut: '' },
    mmp: { offer: null, paid: 'unset', inScope: '', leftOut: '' }
  };
}

function blankBuild(data) {
  const b = {
    schema: SCHEMA, id: '', name: 'Untitled business', page: null, runDate: null, summary: '',
    rungs: [], criteria: {}, formula: {}, questions: {}, leverages: {},
    tax: { status: data.profile.defaultTax, manualRate: null, fixedFee: null },
    tithe: data.profile.tithe,
    costs: { fixed: 0, risk: 0 },
    debt: { needed: false, roi: null, cost: null },
    offers: {}, ltv: null, cac: null, bricks: [], evidence: null,
    enough: { stopRule: '' }, thiel: null, hours: { dayJob: null }, decision: '',
    product: blankProduct(), sales: blankSales(data), roles: blankRoles(), profitFirst: blankProfitFirst()
  };
  data.criteria.forEach(function (c) { b.criteria[c.id] = { state: 'unset', note: '' }; });
  data.formula.forEach(function (f) { b.formula[f.id] = { state: 'unset', note: '' }; });
  data.questions.forEach(function (q) { b.questions[q.id] = { state: 'unset', note: '' }; });
  data.offerLayers.forEach(function (l) { b.offers[l.id] = []; });
  return b;
}

function newRung(engineId, data, id) {
  const e = findBy(data.engines, engineId);
  const necst = {};
  data.necst.forEach(function (c) { necst[c.id] = 'unset'; });
  return {
    id: id, engine: e ? e.id : null, name: e ? e.name : 'New income line', counted: true,
    price: 0, accept: 0, expensive: 0, currency: data.profile.currency, per: e ? e.per : 'month', units: e && e.per === 'hour' ? 1 : 0,
    hoursPerWeek: 0, prepHours: 0, costMonth: 0, necst: necst,
    esbi: (e && e.esbi) || null, multiple: (e && e.multiple) || null, pageScore: '', note: ''
  };
}

function newBrick(data, id) {
  const parts = {};
  data.brick.parts.forEach(function (p) { parts[p.id] = ''; });
  return { id: id, name: '', parts: parts, stranger: 'unset' };
}

function marks(defs, raw) {
  const out = {};
  defs.forEach(function (d) {
    const r = (raw && raw[d.id]) || {};
    out[d.id] = { state: valid(r.state), note: str(r.note) };
  });
  return out;
}

/* Accepts anything shaped roughly like a build (a preset, an old save, an
   imported file) and returns a complete one.  Unknown ids are dropped rather
   than trusted, so a palette that has changed cannot corrupt the arithmetic. */
function normalize(raw, data) {
  raw = raw || {};
  const b = blankBuild(data);
  ['id', 'name', 'page', 'runDate', 'summary', 'decision', 'preset', 'stale',
    'encodedFrom', 'pageSteps', 'fromPreset', 'scenarioOf', 'scenarioName'].forEach(function (k) {
    if (raw[k] !== undefined && raw[k] !== null) b[k] = clone(raw[k]);
  });
  b.name = str(b.name) || 'Untitled business';
  b.decision = str(b.decision);
  b.summary = str(b.summary);

  b.rungs = (raw.rungs || []).map(function (r, i) {
    const e = findBy(data.engines, r.engine);
    const necst = {};
    data.necst.forEach(function (c) { necst[c.id] = valid(r.necst && r.necst[c.id]); });
    return {
      id: str(r.id) || 'r' + (i + 1),
      engine: e ? e.id : null,
      name: str(r.name) || (e ? e.name : 'Income line ' + (i + 1)),
      counted: r.counted === undefined ? true : !!r.counted,
      price: num(r.price), accept: num(r.accept), expensive: num(r.expensive),
      currency: data.profile.currencies.indexOf(r.currency) >= 0 ? r.currency : data.profile.currency,
      per: PERS.indexOf(r.per) >= 0 ? r.per : (e ? e.per : 'month'),
      units: num(r.units), hoursPerWeek: num(r.hoursPerWeek), prepHours: num(r.prepHours),
      costMonth: num(r.costMonth), necst: necst,
      esbi: r.esbi ? str(r.esbi) : null,
      multiple: findBy(data.multiples, r.multiple) ? r.multiple : null,
      pageScore: str(r.pageScore), note: str(r.note)
    };
  });

  b.criteria = marks(data.criteria, raw.criteria);
  b.formula = marks(data.formula, raw.formula);
  b.evidence = findBy(data.currencies, raw.evidence) ? raw.evidence : null;
  b.questions = marks(data.questions, raw.questions);
  b.thiel = raw.thiel ? marks(data.thiel, raw.thiel) : null;

  data.leverages.forEach(function (l) {
    if (raw.leverages && raw.leverages[l.id]) b.leverages[l.id] = { note: str(raw.leverages[l.id].note) };
  });

  const t = raw.tax || {};
  b.tax = {
    status: findBy(data.tax.statuses, t.status) ? t.status : data.profile.defaultTax,
    manualRate: has(t.manualRate) ? num(t.manualRate) : null,
    fixedFee: has(t.fixedFee) ? num(t.fixedFee) : null
  };
  b.tithe = has(raw.tithe) ? num(raw.tithe) : data.profile.tithe;
  b.costs = { fixed: num(raw.costs && raw.costs.fixed), risk: num(raw.costs && raw.costs.risk) };
  const d = raw.debt || {};
  b.debt = { needed: !!d.needed, roi: has(d.roi) ? num(d.roi) : null, cost: has(d.cost) ? num(d.cost) : null };

  data.offerLayers.forEach(function (l) {
    b.offers[l.id] = ((raw.offers && raw.offers[l.id]) || []).map(function (c, i) {
      return {
        id: str(c.id) || l.id + (i + 1),
        type: findBy(l.types, c.type) ? c.type : null,
        name: str(c.name), state: valid(c.state), note: str(c.note),
        value: (data.valueDrivers || []).reduce(function (v, d) { v[d.id] = str(c.value && c.value[d.id]); return v; }, {})
      };
    });
  });
  b.ltv = has(raw.ltv) ? num(raw.ltv) : null;
  b.cac = has(raw.cac) ? num(raw.cac) : null;

  b.bricks = (raw.bricks || []).map(function (br, i) {
    const parts = {};
    data.brick.parts.forEach(function (p) { parts[p.id] = str(br.parts && br.parts[p.id]); });
    return { id: str(br.id) || 'b' + (i + 1), name: str(br.name), parts: parts, stranger: valid(br.stranger) };
  });
  const pr = raw.product || {}, mv = pr.mvp || {}, mm = pr.mmp || {};
  b.product = {
    mvp: {
      assumption: str(mv.assumption), test: str(mv.test),
      date: /^\d{4}-\d{2}-\d{2}$/.test(str(mv.date)) ? str(mv.date) : '',
      result: valid(mv.result), inScope: str(mv.inScope), leftOut: str(mv.leftOut)
    },
    mmp: {
      offer: offerCard(b, data, mm.offer) ? str(mm.offer) : null,
      paid: valid(mm.paid), inScope: str(mm.inScope), leftOut: str(mm.leftOut)
    }
  };
  const pf = raw.profitFirst || {};
  b.profitFirst = { on: !!pf.on, rate: Math.min(1, Math.max(0, num(pf.rate))) };
  const ro = raw.roles || {};
  b.roles = { entrepreneur: Math.max(0, num(ro.entrepreneur)), manager: Math.max(0, num(ro.manager)), technician: Math.max(0, num(ro.technician)) };
  const sl = raw.sales || {};
  b.sales = {
    icp: str(sl.icp), assets: marks(data.sales.assets, sl.assets),
    contacted: Math.max(0, Math.round(num(sl.contacted))), replied: Math.max(0, Math.round(num(sl.replied))),
    calls: Math.max(0, Math.round(num(sl.calls))), paid: Math.max(0, Math.round(num(sl.paid))), noCall: !!sl.noCall
  };
  b.enough = { stopRule: str(raw.enough && raw.enough.stopRule) };
  b.hours = { dayJob: has(raw.hours && raw.hours.dayJob) ? num(raw.hours.dayJob) : null };
  return b;
}

// ------------------------------------------------------------------ money

/* Gross a rung brings in, in the plan's currency per month.
     per hour   price x seats x hours a week x 52/12
     per month  price x paying customers
     per sale   price x sales a month                                      */
function rungGross(r, profile) {
  const unit = num(r.price) * (profile.fx[r.currency] || 0);
  if (r.per === 'hour') return unit * num(r.units) * num(r.hoursPerWeek) * WEEKS_PER_MONTH;
  return unit * num(r.units);
}

/* Turnover statuses tax the turnover, and the higher rate applies above the
   ceiling only. The standard regime taxes profit at a rate you enter. */
function taxFor(b, data, annualTurnover, annualPretax) {
  const st = findBy(data.tax.statuses, b.tax.status) || findBy(data.tax.statuses, data.profile.defaultTax);
  const r = st.rule;
  const flags = st.only && st.only !== data.profile.currency ? ['wrong-currency'] : [];
  let annual = 0;
  let marginal = 0;
  if (r.kind === 'turnover') {
    const ceiling = has(r.ceiling) ? r.ceiling : Infinity;
    const above = has(r.above) ? r.above : r.rate;
    annual = r.rate * Math.min(annualTurnover, ceiling) + above * Math.max(0, annualTurnover - ceiling);
    marginal = r.rate;
    if (has(r.ceiling) && has(r.above) && annualTurnover > r.ceiling) flags.push('above-rate');
    if (has(r.ceiling) && !has(r.above) && annualTurnover >= r.ceiling) flags.push('over-ceiling');
  } else if (r.kind === 'fee') {
    if (has(b.tax.fixedFee)) annual = num(b.tax.fixedFee) * 12; else flags.push('fee-missing');
  } else {
    let rate = has(b.tax.manualRate) ? num(b.tax.manualRate) : r.rate;
    if (!has(rate)) { flags.push('rate-missing'); rate = 0; }
    annual = rate * Math.max(0, annualPretax);
    marginal = rate;
    if (r.unverified) flags.push('unverified');
  }
  return { id: st.id, name: st.name, kind: r.kind, annual: annual, marginal: marginal, flags: flags };
}

/* Usable money per unit of gross, costs aside. */
function usableFactor(b, data) {
  return 1 - b.tithe - taxFor(b, data, 0, 0).marginal;
}

/* Hours a week needed to bring in `usable` at `rate` per delivered hour. */
function hoursPerWeekFor(usable, rate, factor) {
  return rate > 0 && factor > 0 ? usable / factor / rate / WEEKS_PER_MONTH : Infinity;
}

/* The inverse: the rate per delivered hour needed to bring in `usable` in `hours` a week. */
function rateForHours(usable, hours, factor) {
  return hours > 0 && factor > 0 ? usable / factor / hours / WEEKS_PER_MONTH : Infinity;
}

/* Asset Value = Net Profit x Industry Multiple. */
function assetValue(annualNet, band) {
  return { lo: annualNet * band.lo, hi: annualNet * band.hi };
}

// ------------------------------------------------------------------ NECST

// Highest tier of the rubric whose NECST range holds
// the score.  The rubric's other conditions (a clear payer, a ceiling) are
// not scored here, so this is a band, not a tier.
function bandFor(score, tiers) {
  for (let i = 0; i < tiers.length; i += 1) {
    const t = tiers[i];
    if (t.lo === null || t.lo === undefined) continue;
    if (t.strictHi ? score < t.hi : score >= t.lo) return t.id;
  }
  return null;
}

function necstOf(marksByLetter, data) {
  const states = data.necst.map(function (c) { return valid(marksByLetter && marksByLetter[c.id]); });
  const t = tally(states);
  const pick = function (s) {
    return data.necst.filter(function (c, i) { return states[i] === s; }).map(function (c) { return c.name; });
  };
  // An uncertain mark counts half.
  const score = t.pass + t.warn / 2;
  return {
    score: score, marked: t.n - t.unset, of: t.n, complete: t.unset === 0, verdict: verdict(t),
    fails: pick('fail'), warns: pick('warn'), unmarked: pick('unset'),
    band: t.unset === 0 ? bandFor(score, data.tiers) : null
  };
}

// ------------------------------------------------------------------ steps

/* "Any fail = diagnose or drop the road."  A ladder is
   the reframe: the road stands if one rung passes, and the step warns while
   what is counted today does not.   */
function stepNecst(rungs) {
  const scored = rungs.filter(function (r) { return r.necst.marked > 0; });
  const detail = scored.map(function (r) {
    const n = r.necst;
    const bits = [fix(n.score, 1) + '/' + n.of];
    if (n.fails.length) bits.push('fails ' + names(n.fails));
    if (n.warns.length) bits.push('uncertain on ' + names(n.warns));
    if (n.unmarked.length) bits.push(n.unmarked.length + ' unmarked');
    return 'Line ' + r.n + (r.counted ? ' (counted)' : '') + ': ' + bits.join(' · ');
  });
  if (!rungs.length) return { state: 'unset', headline: 'Add an income line to begin.', detail: detail };
  if (!scored.length) return { state: 'unset', headline: 'No income line is marked yet.', detail: detail };
  const decided = scored.filter(function (r) { return r.necst.verdict !== 'unset'; });
  if (!decided.length) return { state: 'unset', headline: 'Marks incomplete: all five are needed for a pass.', detail: detail };

  const order = { pass: 0, warn: 1, fail: 2 };
  const best = decided.reduce(function (a, r) { return order[r.necst.verdict] < order[a.necst.verdict] ? r : a; });
  const counted = decided.filter(function (r) { return r.counted; });
  const now = counted.length
    ? counted.reduce(function (a, r) { return order[r.necst.verdict] > order[a.necst.verdict] ? r : a; })
    : null;

  if (best.necst.verdict === 'fail') {
    return {
      state: 'fail', detail: detail,
      headline: (decided.length > 1 ? 'No income line passes: the best, line ' + best.n + ', fails ' : 'Fails ')
        + names(best.necst.fails) + '. Diagnose or drop.'
    };
  }
  if (best.necst.verdict === 'pass' && (!now || now.necst.verdict === 'pass')) {
    return { state: 'pass', detail: detail, headline: decided.length > 1 ? 'Line ' + best.n + ' passes all five.' : 'Passes all five.' };
  }
  let headline;
  if (now && now.necst.verdict === 'fail') {
    headline = 'Counted line ' + now.n + ' fails ' + names(now.necst.fails) + '. '
      + (best.necst.verdict === 'pass'
        ? 'Line ' + best.n + ' passes all five.'
        : 'The best, line ' + best.n + ', is uncertain on ' + names(best.necst.warns) + '.');
  } else if (now && now.necst.verdict === 'warn') {
    headline = 'Counted line ' + now.n + ' is uncertain on ' + names(now.necst.warns) + ': resolve that first.';
  } else {
    headline = 'Line ' + best.n + ' is uncertain on ' + names(best.necst.warns) + ': resolve that first.';
  }
  return { state: 'warn', detail: detail, headline: headline };
}

// "If any of the six fail, screen the idea out."
function stepCriteria(b, data) {
  const rows = data.criteria.map(function (c) { return { n: c.n, name: c.en, state: b.criteria[c.id].state }; });
  const t = tally(rows.map(function (r) { return r.state; }));
  const label = function (s) {
    return rows.filter(function (r) { return r.state === s; }).map(function (r) { return r.n + ' ' + r.name; });
  };
  const state = verdict(t);
  let headline;
  if (state === 'fail') headline = 'Screened out: fails criterion ' + names(label('fail')) + '.';
  else if (state === 'warn') headline = 'Passes with ' + t.warn + (t.warn === 1 ? ' warning: ' : ' warnings: ') + names(label('warn')) + '.';
  else if (state === 'pass') headline = 'All six pass.';
  else headline = t.unset === t.n ? 'Say whether it fits your life: six points.' : (t.n - t.unset) + ' of ' + t.n + ' checked.';
  return { state: state, headline: headline, detail: [] };
}

/* "Customer passes only at cash."  The rung reached caps
   the Customer mark: it stands in for an unmarked one and lowers a hand mark
   that claims more than the evidence, but never raises one. */
const WORSE = ['pass', 'warn', 'fail'];
function formulaState(b, data, id) {
  const hand = b.formula[id].state, rung = id === 'customer' ? findBy(data.currencies, b.evidence) : null;
  if (!rung || hand === 'unset') return rung ? rung.state : hand;
  return WORSE[Math.max(WORSE.indexOf(hand), WORSE.indexOf(rung.state))];
}

// "If any is missing, it's not a business yet."
function stepFormula(b, data) {
  const rows = data.formula.map(function (f) { return { name: f.name, missing: f.missing, state: formulaState(b, data, f.id) }; });
  const t = tally(rows.map(function (r) { return r.state; }));
  const of = function (s) { return rows.filter(function (r) { return r.state === s; }); };
  const state = verdict(t);
  let headline;
  const detail = [];
  if (state === 'fail') {
    headline = 'Not a business yet: ' + names(of('fail').map(function (r) { return r.name; })) + ' missing.';
    of('fail').forEach(function (r) { detail.push('Without ' + r.name + ', what is left is ' + r.missing + '.'); });
  } else if (state === 'warn') {
    headline = 'Not settled: ' + names(of('warn').map(function (r) { return r.name; })) + '.';
  } else if (state === 'pass') headline = 'Need, Value, Exchange and Customer are all present.';
  else headline = t.unset === t.n ? 'Say what the need, value, exchange and customer are.' : (t.n - t.unset) + ' of ' + t.n + ' checked.';
  const rung = findBy(data.currencies, b.evidence);
  if (rung && rung.state !== 'pass') detail.push('Evidence for Customer so far: ' + rung.name.toLowerCase() + ', not cash.');
  return { state: state, headline: headline, detail: detail };
}

// "The first one with a vague answer is the bottleneck."
function stepQuestions(b, data) {
  const rows = data.questions.map(function (q) {
    return { n: q.n, id: q.id, name: q.name, state: b.questions[q.id].state };
  });
  const answered = rows.filter(function (r) { return r.state !== 'unset'; }).length;
  const first = rows.find(function (r) { return r.state !== 'pass'; }) || null;
  if (!first) return { state: 'pass', headline: 'All seven have a clear answer.', detail: [], bottleneck: null };
  if (!answered) return { state: 'unset', headline: 'Answer the seven questions.', detail: [], bottleneck: null };
  const where = 'question ' + first.n + ', ' + first.name;
  if (first.state === 'unset') {
    return { state: 'unset', headline: 'Next to answer: ' + where + '.', detail: [], bottleneck: null };
  }
  return {
    state: first.state, detail: [], bottleneck: first,
    headline: (first.state === 'fail' ? 'Stops at ' : 'Bottleneck: ') + where + '.'
  };
}

// Profit = Revenue - Cost - Risk - Tax.
/* the share of revenue that rests on the largest
   single customer.  A rung's units are its customers, so one customer of a
   rung is gross / units.  null when nothing is sold. */
function topClientShare(counted, gross) {
  if (!(gross > 0)) return null;
  return counted.reduce(function (top, r) {
    return r.units > 0 && r.gross > 0 ? Math.max(top, r.gross / r.units / gross) : top;
  }, 0) || null;
}

function stepEconomics(m, floor, enough, hours, counted, cap, cur) {
  const priced = counted.some(function (r) { return r.priced; });
  if (!counted.length) return { state: 'unset', headline: 'No income line is counted.', detail: [] };
  if (!priced) return { state: 'unset', headline: 'Nothing priced yet.', detail: [] };
  const detail = [
    'Profit ' + money(m.profit) + ' = Revenue ' + money(m.gross) + ' − Cost ' + money(m.cost)
      + ' − Risk ' + money(m.risk) + ' − Tax ' + money(m.tax) + ' (' + cur + ' a month).',
    m.tithe > 0 && 'Usable ' + money(m.usable) + ' after the ' + pct(m.titheRate) + ' you give (' + money(m.tithe) + ').'
  ].filter(Boolean);
  const top = topClientShare(counted, m.gross);
  if (top !== null && top > cap) detail.push('One customer is ' + pct(top) + ' of revenue; the cap a buyer looks for is ' + pct(cap) + '.');
  if (m.gross <= 0) return { state: 'warn', headline: 'Priced, but nothing sold: revenue is 0.', detail: detail };
  if (m.profit < 0) return { state: 'fail', headline: 'Loses ' + money(-m.profit) + ' ' + cur + ' a month.', detail: detail };
  if (m.usable < floor.usable) {
    return {
      state: 'warn', detail: detail,
      headline: 'Usable ' + money(m.usable) + ' ' + cur + ' a month covers ' + pct(floor.progress) + ' of the ' + money(floor.usable) + ' you need.'
    };
  }
  if (hours.over) {
    return {
      state: 'warn', detail: detail,
      headline: 'Enough money, but it takes ' + fix(hours.total, 1) + ' h a week against the ' + hours.cap + ' h cap.'
    };
  }
  if (!(floor.usable > 0)) {
    return { state: m.usable > 0 ? 'pass' : 'warn', detail: detail,
      headline: 'Usable ' + money(m.usable) + ' ' + cur + ' a month. Enter what you need a month to compare.' };
  }
  return {
    state: 'pass', detail: detail,
    headline: 'Usable ' + money(m.usable) + ' ' + cur + ' a month covers the ' + money(floor.usable) + ' you need'
      + (enough.reached ? ' and reaches enough.' : '.')
  };
}

// business-foundations step 6.  A projection, not a gate: the result is a number.
function stepAsset(m, asset, counted, cur) {
  if (!counted.some(function (r) { return r.priced; })) return { state: 'unset', headline: 'Nothing priced yet.', detail: [] };
  if (m.profit <= 0) return { state: 'value', value: '0', headline: 'No profit to multiply.', detail: [] };
  if (!asset.bands.length) return { state: 'unset', headline: 'Choose a kind of business for a counted income line.', detail: [] };
  const detail = asset.bands.map(function (x) {
    return x.label + ' ' + x.lo + '–' + x.hi + '×: ' + money(x.valueLo) + '–' + money(x.valueHi) + ' ' + cur;
  });
  if (asset.unbanded > 0.001) detail.push(pct(asset.unbanded) + ' of the profit sits on lines with no kind chosen.');
  return {
    state: 'value', value: money(asset.lo) + '–' + money(asset.hi) + ' ' + cur, detail: detail,
    headline: money(asset.base) + ' ' + cur + ' net a year × ' + asset.bands.map(function (x) { return x.lo + '–' + x.hi; }).join(', ') + '.'
  };
}

// two or more leverages stacked tend to compound; one tends to plateau.
function stepLeverage(b, data) {
  const placed = data.leverages.filter(function (l) { return b.leverages[l.id]; });
  const list = names(placed.map(function (l) { return l.name; }));
  if (!placed.length) return { state: 'unset', headline: 'No leverage chosen.', detail: [], placed: placed };
  if (placed.length >= data.profile.leverageStack) {
    return { state: 'pass', headline: placed.length + ' stacked: ' + list + '. Tends to compound.', detail: [], placed: placed };
  }
  return { state: 'warn', headline: 'One leverage: ' + list + '. Tends to plateau.', detail: [], placed: placed };
}

// ROI above borrowing cost may accelerate; below destroys value.
function stepDebt(b) {
  if (!b.debt.needed) return { state: 'na', headline: 'No debt needed: the rule does not apply.', detail: [] };
  if (!has(b.debt.roi) || !has(b.debt.cost)) return { state: 'unset', headline: 'Enter the expected ROI and the borrowing cost.', detail: [] };
  if (b.debt.roi > b.debt.cost) {
    return { state: 'pass', headline: 'ROI ' + fix(b.debt.roi, 1) + '% is above the ' + fix(b.debt.cost, 1) + '% borrowing cost: debt may accelerate.', detail: [] };
  }
  return { state: 'fail', headline: 'ROI ' + fix(b.debt.roi, 1) + '% is not above the ' + fix(b.debt.cost, 1) + '% borrowing cost: debt destroys value.', detail: [] };
}

// "Route to decision-kernel if it survives the screen."
function stepDecide(steps) {
  const by = {};
  steps.forEach(function (s) { by[s.key] = s; });
  const failed = ['necst', 'criteria', 'formula'].map(function (k) { return by[k]; })
    .find(function (s) { return s.state === 'fail'; });
  if (failed) return { state: 'fail', headline: 'Screened out at step ' + failed.n + ', ' + failed.title + '.', detail: [failed.headline] };
  const q = by.questions;
  if (q.bottleneck && q.bottleneck.state === 'fail') {
    return { state: 'fail', headline: 'Stops at ' + q.bottleneck.name + ', question ' + q.bottleneck.n + '.', detail: [] };
  }
  if (q.bottleneck) return { state: 'warn', headline: 'Waits until ' + q.bottleneck.name + ' clears.', detail: [] };
  const later = [by.economics, by.debt].find(function (s) { return s.state === 'fail'; });
  if (later) return { state: 'fail', headline: 'Screened out at step ' + later.n + ', ' + later.title + '.', detail: [later.headline] };
  const open = ['necst', 'criteria', 'formula', 'questions'].map(function (k) { return by[k]; })
    .filter(function (s) { return s.state === 'unset'; });
  if (open.length) {
    return { state: 'unset', headline: 'Finish step' + (open.length > 1 ? 's ' : ' ') + names(open.map(function (s) { return String(s.n); })) + ' first.', detail: [] };
  }
  const warned = steps.filter(function (s) { return s.state === 'warn'; });
  if (warned.length) {
    return {
      state: 'warn', detail: [],
      headline: 'Passes with warnings at step ' + names(warned.map(function (s) { return String(s.n); }))
        + '.'
    };
  }
  return { state: 'pass', headline: 'Passes every check: decide.', detail: [] };
}

// ------------------------------------------------ build-side templates

// one layer is a front end, not a business.
function offerStack(b, data) {
  const layers = data.offerLayers.map(function (l) {
    const cards = b.offers[l.id] || [];
    const t = tally(cards.map(function (c) { return c.state; }));
    const status = !cards.length ? 'empty' : t.pass ? 'live' : t.warn ? 'partly' : 'planned';
    return { id: l.id, name: l.name, cards: cards.length, status: status };
  });
  const any = layers.some(function (l) { return l.cards; });
  const live = layers.filter(function (l) { return l.status === 'live' || l.status === 'partly'; });
  const missing = layers.filter(function (l) { return l.status === 'empty' || l.status === 'planned'; });
  const say = function (list) { return names(list.map(function (l) { return l.name; })); };
  let state, headline;
  if (!any) { state = 'unset'; headline = 'No offers written yet.'; }
  else if (!live.length) { state = 'fail'; headline = 'Nothing exists yet: every offer here is a plan.'; }
  else if (live.length === 1) {
    state = 'fail';
    headline = live[0].id === 'attraction'
      ? 'Only the attraction offer exists: a front end, not a business.'
      : 'Only the ' + live[0].name.toLowerCase() + ' layer exists.';
  } else if (missing.length || live.some(function (l) { return l.status === 'partly'; })) {
    state = 'warn';
    headline = live.length + ' of ' + layers.length + ' layers exist (' + say(live) + ')'
      + (missing.length ? '; not yet: ' + say(missing) + '.' : ', some only in part.');
  } else { state = 'pass'; headline = 'All four layers exist.'; }

  let ratio = null, ratioState = 'unset';
  if (has(b.ltv) && has(b.cac) && b.cac > 0) {
    ratio = b.ltv / b.cac;
    ratioState = ratio > data.profile.ltvCacFloor ? 'pass' : 'warn';
  }
  return { state: state, headline: headline, layers: layers, ratio: ratio, ratioState: ratioState };
}

/* one written line per driver.  The reading changes no mark.
   null while nothing is written, so older cards read as before. */
function valueOf(card, data) {
  const ds = data.valueDrivers || [], v = card.value || {};
  const blank = ds.filter(function (d) { return !str(v[d.id]).trim(); });
  if (blank.length === ds.length) return null;
  const lower = ds.filter(function (d) { return d.side === 'lower'; });
  if (lower.every(function (d) { return blank.indexOf(d) >= 0; })) {
    return { state: 'warn', filled: ds.length - blank.length, headline: 'Bigger promise only: ' + data.rules.valueBottom.text };
  }
  if (!blank.length) return { state: 'pass', filled: ds.length, headline: 'All four drivers have a line.' };
  return { state: 'warn', filled: ds.length - blank.length,
    headline: (ds.length - blank.length) + ' of ' + ds.length + ' drivers have a line; not yet: '
      + names(blank.map(function (d) { return d.name.toLowerCase(); })) + '.' };
}

/* First business assets and §Sales and outreach process.
   The path from a tested idea to the first payment: the five assets in the
   page's order, then its three-stage funnel, then the payment.  The funnel is
   counted, not marked, so the conversion rates fall out of it. */
function blankSales(data) {
  return { icp: '', assets: marks(data.sales.assets, null), contacted: 0, replied: 0, calls: 0, paid: 0, noCall: false };
}
/* Sales and outreach process: Need, Value and Exchange
   pass, and Customer stands at rung 1 or higher.  With no evidence recorded a
   typed Customer pass counts, as it did before the ladder existed. */
function sellable(b, data) {
  const rung = findBy(data.currencies, b.evidence), c = b.formula.customer.state;
  return ['need', 'value', 'exchange'].every(function (k) { return b.formula[k].state === 'pass'; })
    && (rung ? rung.n >= data.profile.sellRung && c !== 'fail' : c === 'pass');
}
function salesOf(b, data) {
  const s = b.sales, A = data.sales.assets, F = data.sales.funnel;
  const st = function (id) { return s.assets[id].state; };
  const done = A.filter(function (a) { return st(a.id) === 'pass'; });
  const nextAsset = A.find(function (a) { return st(a.id) !== 'pass'; }) || null;
  const pre = [
    { id: 'formula', name: 'Need, Value and Exchange pass, and somebody has given you their time',
      lack: 'Need, Value and Exchange must pass and somebody must have given you their time', ok: sellable(b, data) },
    { id: 'icp', name: 'You know who the customer is', lack: 'the customer is not written down', ok: !!s.icp.trim() },
    { id: 'asset', name: 'A landing page or a pitch deck exists', lack: 'no landing page or pitch deck exists', ok: st('page') === 'pass' || st('pitch') === 'pass' }
  ];
  const missing = pre.filter(function (x) { return !x.ok; });
  const ready = !missing.length;
  const rate = function (a, of) { return of > 0 ? a / of : null; };
  const closers = s.noCall ? s.replied : s.calls;
  const rates = { reply: rate(s.replied, s.contacted), call: s.noCall ? null : rate(s.calls, s.replied), close: rate(s.paid, closers) };
  const share = function (x) { return x === null ? '' : ' · ' + pct(x); };
  const fname = function (id) { return findBy(F, id).name; };
  const nodes = [
    { id: 'assets', name: 'First assets', state: done.length === A.length ? 'pass' : pre[2].ok ? 'warn' : 'unset', sub: done.length + ' of ' + A.length + ' exist' },
    { id: 'outreach', name: fname('outreach'), state: s.contacted > 0 ? 'pass' : 'unset', sub: s.contacted + ' contacted' },
    { id: 'followup', name: fname('followup'), state: s.replied > 0 ? 'pass' : 'unset', sub: s.replied + ' replied' + share(rates.reply) },
    { id: 'call', name: fname('call'), state: s.noCall ? 'na' : s.calls > 0 ? 'pass' : 'unset', sub: s.noCall ? 'the pages qualify' : s.calls + ' held' + share(rates.call) },
    { id: 'paid', name: 'Paid', state: s.paid > 0 ? 'pass' : 'unset', sub: s.paid + ' paid' + share(rates.close) }
  ];
  const stop = flowStop(nodes.map(function (n) { return n.state; }));

  const detail = [];
  if (!ready && s.contacted > 0) {
    detail.push('Outreach started before the preconditions were met: ' + missing.map(function (x) { return x.lack; }).join('; ') + '.');
  }
  if (s.replied > s.contacted || (!s.noCall && s.calls > s.replied) || s.paid > Math.max(closers, 0) && closers > 0) {
    detail.push('A later count is larger than the one before it: check the numbers.');
  }
  if (s.paid > 0 && b.product.mmp.paid !== 'pass') detail.push('A payment is counted here, but the first sale does not say a stranger has paid.');

  let state, headline;
  if (s.paid > 0) {
    state = detail.length ? 'warn' : 'pass';
    headline = s.paid + ' paid of ' + s.contacted + ' contacted' + (rates.close === null ? '.' : '; ' + pct(rates.close) + ' of ' + (s.noCall ? 'replies' : 'calls') + ' closed.');
  } else if (!ready && !s.contacted) {
    state = 'unset';
    headline = 'Not ready to sell: ' + missing.map(function (x) { return x.lack; }).join('; ') + '.';
  } else {
    state = s.contacted > 0 ? 'warn' : 'unset';
    headline = stop === 0 ? 'Ready to sell. Build the next asset: ' + (nextAsset ? nextAsset.name : 'none left') + '.'
      : 'The path runs as far as ' + nodes[stop - 1].name + '. Next: ' + nodes[stop].name + '.';
  }
  return { state: state, headline: headline, detail: detail, pre: pre, ready: ready, nodes: nodes, stop: stop,
    nextAsset: nextAsset ? nextAsset.id : null, rates: rates,
    // what the book's ratio predicts for the same number of contacts
    expected: s.contacted > 0 ? { replied: s.contacted * data.profile.warmFunnel.replied / 100, paid: s.contacted * data.profile.warmFunnel.paid / 100 } : null };
}

/* Entrepreneur / Manager / Technician (E-Myth).  Hours a
   week in each role.  Working ON = Entrepreneur + Manager, working IN =
   Technician.  A role holding more than half the week is dominant and carries
   the page's failure mode for it; no ON hours at all is the page's
   "a job the owner gave themselves". */
function blankRoles() { return { entrepreneur: 0, manager: 0, technician: 0 }; }
function rolesOf(b, data, sold) {
  const D = data.roles.items, r = b.roles;
  const total = D.reduce(function (a, x) { return a + r[x.id]; }, 0);
  const inn = r.technician, on = total - inn;
  const dom = total > 0 ? D.find(function (x) { return r[x.id] > total / 2; }) || null : null;
  const items = D.map(function (x) {
    const hrs = r[x.id];
    return { id: x.id, name: x.name, hours: hrs, share: total > 0 ? hrs / total : null,
      state: !total ? 'unset' : hrs <= 0 ? 'fail' : dom && dom.id === x.id ? 'warn' : 'pass' };
  });
  const detail = [];
  if (total > 0 && sold > inn + 1e-9) {
    detail.push('the income lines count ' + fix(sold, 1) + ' h a week of delivery, but only ' + fix(inn, 1) + ' h of doing the work are entered');
  }
  let state, headline;
  if (!total) { state = 'unset'; headline = 'No hours entered for the three roles.'; }
  else if (on <= 0) { state = 'fail'; headline = 'All ' + fix(inn, 1) + ' h are spent doing the work: a job you gave yourself.'; }
  else if (dom) { state = 'warn'; headline = dom.name + '-dominant (' + pct(r[dom.id] / total) + ' of the week): ' + dom.failure.charAt(0).toLowerCase() + dom.failure.slice(1) + '.'; }
  else { state = detail.length ? 'warn' : 'pass'; headline = 'No role holds more than half the week: ' + fix(on, 1) + ' h ON, ' + fix(inn, 1) + ' h IN.'; }
  return { state: state, headline: headline, detail: detail, items: items, total: total, on: on, inn: inn, dominant: dom ? dom.id : null };
}

/* Profit-first sequencing, profit-first-accounts §The
   five-account foundation.  The same monthly figures as the money result,
   allocated in the reversed order: Profit is reserved first as a share of
   revenue, Tax and Opex (cost + risk) follow, Owner's Pay is what remains.
   The tithe is taken on gross as everywhere else and comes out of Owner's
   Pay; it is fixed, so it is shown, never reduced. */
function blankProfitFirst() { return { on: false, rate: 0 }; }
function profitFirstOf(b, data, m) {
  const f = b.profitFirst, A = data.profitFirst.accounts;
  const reserve = f.on ? f.rate * m.gross : 0;
  const opex = m.cost + m.risk;
  const pay = m.gross - reserve - m.tax - opex;
  const afterTithe = pay - m.tithe;
  const amt = { income: m.gross, profit: reserve, pay: pay, tax: m.tax, opex: opex };
  let state, headline;
  if (!f.on) { state = 'na'; headline = 'Off: profit is whatever is left after cost, risk and tax (' + money(m.profit) + ').'; }
  else if (m.gross <= 0) { state = 'unset'; headline = 'No revenue to allocate.'; }
  else if (f.rate <= 0) { state = 'unset'; headline = 'On, but no profit share is set.'; }
  else if (afterTithe < 0) {
    state = 'fail';
    headline = 'Reserving ' + money(reserve) + ' first leaves Owner\'s Pay ' + money(-afterTithe) + ' short after giving: expenses must fit in ' + money(m.gross - reserve) + '.';
  } else {
    state = 'pass';
    headline = money(reserve) + ' reserved first (' + pct(f.rate) + '); expenses fit in ' + money(m.gross - reserve) + ', Owner\'s Pay ' + money(pay) + ', ' + money(afterTithe) + ' after giving.';
  }
  const accounts = A.map(function (a) {
    const v = amt[a.id];
    return { id: a.id, name: a.name, amount: v,
      state: !f.on && a.id === 'profit' ? 'na' : v < 0 || (a.id === 'pay' && f.on && afterTithe < 0) ? 'fail' : v > 0 ? 'pass' : 'unset',
      note: a.id === 'pay' && m.tithe > 0 ? 'of which giving ' + money(m.tithe) : '' };
  });
  return { state: state, headline: headline, detail: [], accounts: accounts, reserve: reserve, pay: pay, afterTithe: afterTithe, ceiling: m.gross - reserve };
}

function offerCard(b, data, id) {
  if (!id) return null;
  for (let i = 0; i < data.offerLayers.length; i += 1) {
    const l = data.offerLayers[i], c = findBy(b.offers[l.id], id);
    if (c) return { card: c, layer: l, name: c.name || ((findBy(l.types, c.type) || {}).name) || 'Untitled offer' };
  }
  return null;
}

/* Product stages: Idea, MVP, MMP, Growth, in order, one
   pass-or-fail test each.  Only a pass moves the ladder on: an uncertain mark
   does not, unlike in the nine-step flow, because the page calls these tests
   pass-or-fail.  The ladder reads the flow; it never changes the flow's verdict. */
function stagesOf(b, data, steps, offers, bricks, bottleneck) {
  const read = {};
  const q = function (name) { return '“' + name + '”'; };

  const failed = steps.find(function (x) { return x.state === 'fail'; });
  const open = steps.find(function (x) { return x.state === 'unset'; });
  read.idea = failed ? { state: 'fail', headline: 'Step ' + failed.n + ', ' + failed.title + ', fails.' }
    : open ? { state: 'unset', headline: 'The flow has not been run to the end: step ' + open.n + ', ' + open.title + ', is not marked.' }
      : { state: 'pass', headline: 'The flow was run to the end and no step fails.' };

  const m = b.product.mvp;
  const written = !!m.test.trim();
  if (!written) {
    read.mvp = { state: 'unset', headline: bottleneck
      ? 'No prediction written. The bottleneck to test is question ' + bottleneck.n + ', ' + bottleneck.name + '.'
      : 'No prediction written.' };
  } else if (!m.date) {
    read.mvp = { state: 'unset', headline: 'The prediction has no date.' };
  } else if (m.result === 'pass') {
    read.mvp = { state: 'pass', headline: 'Tested, dated ' + m.date + ': the prediction held.' };
  } else if (m.result === 'fail') {
    read.mvp = { state: 'pass', headline: 'Tested, dated ' + m.date + ': the prediction did not hold. That is a result; change the idea before you sell.' };
  } else if (m.result === 'warn') {
    read.mvp = { state: 'warn', headline: 'Tested, but the result is not clear. An unclear result is not a result.' };
  } else {
    read.mvp = { state: 'unset', headline: 'Prediction written and dated ' + m.date + '; not tested yet.' };
  }

  const mm = b.product.mmp, oc = offerCard(b, data, mm.offer);
  const anyOffer = data.offerLayers.some(function (l) { return b.offers[l.id].length; });
  if (!oc) {
    read.mmp = { state: 'unset', headline: anyOffer ? 'No offer chosen for the first sale.' : 'Write an offer first, then choose it here.' };
  } else if (mm.paid === 'fail') {
    read.mmp = { state: 'fail', headline: q(oc.name) + ' was offered and no stranger paid.' };
  } else if (oc.card.state !== 'pass') {
    read.mmp = { state: mm.paid === 'pass' ? 'warn' : 'unset', headline: q(oc.name) + ' is not marked as existing under Offers.' };
  } else if (mm.paid === 'pass') {
    read.mmp = { state: 'pass', headline: q(oc.name) + ' exists and a stranger has paid for it.' };
  } else if (mm.paid === 'warn') {
    read.mmp = { state: 'warn', headline: q(oc.name) + ' exists; a payment is promised, not received.' };
  } else {
    read.mmp = { state: 'unset', headline: q(oc.name) + ' exists; no stranger has paid yet.' };
  }

  const brickPass = bricks.items.some(function (x) { return x.state === 'pass'; });
  if (offers.ratio !== null && offers.ratioState !== 'pass') {
    read.growth = { state: 'fail', headline: 'LTV/CAC is ' + fix(offers.ratio, 1) + ', not above ' + data.profile.ltvCacFloor + '.' };
  } else if (offers.ratioState === 'pass' && brickPass) {
    read.growth = { state: 'pass', headline: 'LTV/CAC is ' + fix(offers.ratio, 1) + ' and somebody else has run a system.' };
  } else {
    const lacks = [];
    if (offers.ratio === null) lacks.push('LTV/CAC is not entered');
    if (!brickPass) lacks.push('nobody else has run a system yet');
    read.growth = { state: 'unset', headline: lacks.join('; ').replace(/^./, function (c) { return c.toUpperCase(); }) + '.' };
  }

  const items = data.stages.map(function (st) {
    return { id: st.id, n: st.n, name: st.name, what: st.what, test: st.test, state: read[st.id].state, headline: read[st.id].headline };
  });
  let stop = 0;
  while (stop < items.length && items[stop].state === 'pass') stop += 1;
  const at = stop ? items[stop - 1] : null, next = stop < items.length ? items[stop] : null;
  return {
    items: items, stop: stop, at: at ? at.id : null,
    state: next ? next.state : 'pass',
    headline: !next ? 'All four product stages passed.'
      : (at ? 'At ' + at.name + '. Next, ' + next.name + ': ' : 'Not at Idea yet: ') + next.headline,
    offer: oc ? { id: oc.card.id, name: oc.name, layer: oc.layer.name, state: oc.card.state } : null
  };
}

// five parts, then the stranger acceptance test.
function brickOf(br, data) {
  const parts = data.brick.parts.map(function (p) { return { id: p.id, name: p.name, filled: !!str(br.parts[p.id]).trim() }; });
  const filled = parts.filter(function (p) { return p.filled; }).length;
  const is = function (id) { const p = findBy(parts, id); return !!(p && p.filled); };
  const failure = function (prefix) {
    return data.brick.failures.find(function (f) { return f.indexOf(prefix) === 0; }) || null;
  };
  const issues = [];
  if (is('blueprint') && !is('pass-fail') && failure('All Blueprint')) issues.push(failure('All Blueprint'));
  if (filled >= 3 && !is('process') && failure('Skipping Process')) issues.push(failure('Skipping Process'));
  let state, headline;
  if (br.stranger === 'pass') { state = 'pass'; headline = 'A stranger passed it with you absent.'; }
  else if (br.stranger === 'fail') { state = 'fail'; headline = 'A stranger stumbled: feed each stumble back through Process.'; }
  else if (br.stranger === 'warn') { state = 'warn'; headline = 'Handed over, result not clear yet.'; }
  else if (filled === parts.length) { state = 'warn'; headline = 'All five parts written; not yet handed to a stranger.'; }
  else { state = 'unset'; headline = filled + ' of ' + parts.length + ' parts written.'; }
  return { id: br.id, name: br.name, parts: parts, filled: filled, state: state, headline: headline, issues: issues };
}

function bricksOf(b, data) {
  const items = b.bricks.map(function (br) { return brickOf(br, data); });
  if (!items.length) return { state: 'unset', headline: 'No system written yet.', items: items };
  const order = { pass: 0, unset: 1, warn: 2, fail: 3 };
  const worst = items.reduce(function (a, x) { return order[x.state] > order[a.state] ? x : a; });
  const label = function (x) { return x.name ? '“' + x.name + '”: ' : ''; };
  return { state: worst.state, headline: label(worst) + worst.headline, items: items };
}

// ---------------------------------------------------------------- traps

function trapsOf(b, data, ctx) {
  const out = [];
  const rule = function (key) { return data.rules[key] ? data.rules[key].text : ''; };
  const add = function (id, level, title, text) {
    out.push({ id: id, level: level, title: title, text: text });
  };
  const m = ctx.money, counted = ctx.counted, hours = ctx.hours;

  const hourly = counted.filter(function (r) { return r.per === 'hour' && r.gross > 0; });
  if (m.gross > 0 && sum(hourly, 'gross') >= m.gross - 1e-9) {
    add('s-trap', 'warn', 'Still a job', 'All the income counted here is hours sold. ' + rule('sTrap'));
  }
  if (hours.over) {
    add('hour-cap', 'fail', 'Too many hours',
      fix(hours.total, 1) + ' h a week against a ' + hours.cap + ' h cap'
        + (hours.dayJob === null ? ', before the day job is counted.' : ', day job included.'));
  } else if (hours.sold > 0 && hours.dayJob === null) {
    add('day-job', 'info', 'Day-job hours not entered',
      'The ' + hours.cap + ' h cap includes the day job. Only the ' + fix(hours.sold, 1) + ' h a week on these lines are counted so far.');
  }

  const vat = data.tax.vat;
  if (data.profile.currency === 'GEL' && m.annualTurnover > vat.threshold) {
    add('vat', 'warn', 'Past the VAT line',
      'Turnover of ' + money(m.annualTurnover) + ' GEL a year is over GEL ' + money(vat.threshold)
        + ': VAT registration is mandatory and ' + pct(vat.rate) + ' runs beside the turnover tax. '
        + rule('vat') + ' VAT is not in these figures.');
  }
  const tax = ctx.tax;
  if (tax.flags.indexOf('wrong-currency') >= 0) {
    add('tax-currency', 'fail', 'Tax status needs lari', tax.name + ' is a Georgian status with limits in GEL. Plan in GEL, or choose the standard rate.');
  }
  ctx.noRate.forEach(function (c) {
    add('fx-' + c, 'fail', 'No exchange rate for ' + c, 'Prices in ' + c + ' count as 0 until you enter a rate under Your numbers.');
  });
  if (tax.flags.indexOf('over-ceiling') >= 0) {
    add('tax-ceiling', 'fail', tax.name + ' does not apply',
      'Turnover of ' + money(m.annualTurnover) + ' ' + data.profile.currency + ' a year is not under this status’s ceiling. Tax is shown as 0 and is wrong.');
  }
  if (tax.flags.indexOf('above-rate') >= 0) {
    add('tax-above', 'warn', 'Past the 1% ceiling', 'The higher rate is applied to turnover above the ceiling.');
  }
  if (tax.flags.indexOf('rate-missing') >= 0) {
    add('tax-rate', 'warn', 'Tax rate not entered',
      'Tax is shown as 0 until you enter a rate.');
  }
  if (tax.flags.indexOf('fee-missing') >= 0) {
    add('tax-fee', 'warn', 'Monthly fee not entered', 'A fixed taxpayer pays a flat fee per object. Tax is shown as 0 until it is entered.');
  }
  if (tax.flags.indexOf('unverified') >= 0) {
    add('tax-unverified', 'warn', 'Unverified status', 'Check these rules with an accountant before relying on them.');
  }

  const offers = ctx.offers;
  const layer = function (id) { return findBy(offers.layers, id); };
  const failure = data.traps.offer.find(function (t) { return t.indexOf('Single-layer') === 0; }) || '';
  if (offers.state === 'fail' && failure) add('single-layer', 'fail', 'Only one kind of offer', failure);
  else if (offers.state !== 'unset' && layer('continuity') && layer('continuity').status === 'empty') {
    add('no-continuity', 'warn', 'No continuity offer', 'Missing continuity → revenue is always lumpy.');
  }
  if (offers.ratio !== null && offers.ratioState === 'warn') {
    add('ltv-cac', 'warn', 'LTV/CAC is ' + fix(offers.ratio, 1), rule('ltvCac'));
  }
  if (b.enough.stopRule.trim() && offers.ratioState !== 'pass') {
    add('enough-ltv', 'info', 'Enough, but customers not priced', rule('enoughLtv'));
  }

  const strangerPassed = ctx.bricks.items.some(function (x) { return x.state === 'pass'; });
  const timeClaim = ctx.rungs.filter(function (r) { return r.marks.T === 'pass'; });
  if (timeClaim.length && !strangerPassed) {
    const live = timeClaim.some(function (r) { return r.counted; });
    add('double-s', live ? 'warn' : 'info', 'Nobody else has run it',
      'Time is marked as passing on line ' + names(timeClaim.map(function (r) { return String(r.n); }))
        + ', but nobody else has run a system without you. ' + rule('doubleS'));
  }

  const placed = ctx.leverage.placed;
  if (b.debt.needed && placed.length === 1 && placed[0].id === 'financial') {
    const t = data.traps.business.find(function (x) { return x.indexOf('Treating debt') === 0; });
    if (t) add('debt-only', 'warn', 'Debt as the only leverage', t);
  }
  if (placed.length && placed.every(function (l) { return l.permissioned === true; })) {
    add('permissioned', 'info', 'Every leverage here needs someone’s yes', rule('permission'));
  }
  if (b.leverages.network && m.gross <= 0) {
    const t = data.traps.business.find(function (x) { return x.indexOf('Confusing audience') === 0; });
    if (t) add('attention', 'info', 'Attention is not revenue', t);
  }
  const q = data.questions.map(function (x) { return b.questions[x.id].state; });
  if (q.length && q[q.length - 1] === 'unset' && q.slice(0, -1).every(function (s) { return s !== 'unset'; })) {
    const t = data.traps.business.find(function (x) { return x.indexOf('Skipping kill') === 0; });
    if (t) add('kill', 'info', 'Kill question unanswered', t);
  }
  return out;
}

// -------------------------------------------------------------- compute

/* Where the charged price sits against what customers called acceptable and
   expensive (willingness-to-pay-talk). null until the price and both ends exist. */
function priceBand(r) {
  const p = num(r.price), lo = num(r.accept), hi = num(r.expensive);
  if (!(p > 0 && lo > 0 && hi >= lo)) return null;
  return p < lo ? 'low' : p > hi ? 'high' : 'in';
}

function compute(build, data) {
  const b = normalize(build, data);
  const p = data.profile;

  const rungs = b.rungs.map(function (r, i) {
    const unit = num(r.price) * (p.fx[r.currency] || 0);
    return {
      id: r.id, n: i + 1, name: r.name, engine: r.engine, counted: r.counted, per: r.per,
      priced: num(r.price) > 0, unitPrice: unit, band: priceBand(r), units: num(r.units),
      rate: r.per === 'hour' ? unit * num(r.units) : null,          // per delivered hour
      gross: rungGross(r, p), cost: num(r.costMonth),
      hours: num(r.hoursPerWeek) + num(r.prepHours),
      marks: r.necst, necst: necstOf(r.necst, data), multiple: r.multiple
    };
  });
  const counted = rungs.filter(function (r) { return r.counted; });

  const gross = sum(counted, 'gross');
  const cost = sum(counted, 'cost') + b.costs.fixed;
  const risk = b.costs.risk;
  const pretax = gross - cost - risk;
  const tax = taxFor(b, data, gross * 12, pretax * 12);
  const profit = pretax - tax.annual / 12;
  const tithe = b.tithe * gross;                 // on gross, never netted against tax
  const usable = profit - tithe;
  const factor = usableFactor(b, data);
  const sold = sum(counted, 'hours');

  const money_ = {
    gross: gross, cost: cost, risk: risk, tax: tax.annual / 12, profit: profit,
    tithe: tithe, titheRate: b.tithe, usable: usable, factor: factor,
    annualTurnover: gross * 12, perHour: sold > 0 ? usable / (sold * WEEKS_PER_MONTH) : null
  };
  const floor = {
    usable: p.deficit, grossNeeded: factor > 0 ? p.deficit / factor : Infinity,
    progress: p.deficit > 0 ? usable / p.deficit : 0, gap: p.deficit - usable
  };
  const lo = p.enough.lo, hi = Math.max(p.enough.lo, p.enough.hi);
  const enough = {
    lo: lo, hi: hi, grossLo: lo / factor, grossHi: hi / factor,
    progress: lo > 0 ? usable / lo : 0, reached: lo > 0 && usable >= lo, written: !!b.enough.stopRule.trim()
  };
  enough.state = enough.written ? 'pass' : 'unset';
  enough.headline = enough.written
    ? (lo > 0 ? 'Enough is ' + money(lo) + (hi > lo ? '–' + money(hi) : '') + ' ' + p.currency + ' usable a month, and the stop rule is written.' : 'The stop rule is written, but enough has no number yet.')
    : 'No stop rule written: enough is a number without a stopping criterion.';
  const dayJob = b.hours.dayJob;
  const hours = { sold: sold, dayJob: dayJob, total: sold + (dayJob || 0), cap: p.capHours };
  hours.over = hours.total > hours.cap;
  hours.free = hours.cap - hours.total;

  // What each income line would need, alone, to cover the need and the enough band.
  rungs.forEach(function (r) {
    r.share = gross > 0 && r.counted ? r.gross / gross : 0;
    r.alone = r.per === 'hour'
      ? { kind: 'hours', floor: hoursPerWeekFor(p.deficit, r.rate, factor),
          enough: [hoursPerWeekFor(lo, r.rate, factor), hoursPerWeekFor(hi, r.rate, factor)] }
      : { kind: 'units', floor: r.unitPrice > 0 ? floor.grossNeeded / r.unitPrice : Infinity,
          enough: r.unitPrice > 0 ? [enough.grossLo / r.unitPrice, enough.grossHi / r.unitPrice] : [Infinity, Infinity] };
  });

  // The net profit a buyer would multiply is step 5's
  // Profit, before the tithe (a buyer does not inherit the owner's tithe).
  const base = Math.max(0, profit * 12);
  const bandMap = {};
  let unbanded = 0;
  counted.forEach(function (r) {
    if (!r.share) return;
    const band = findBy(data.multiples, r.multiple);
    if (!band) { unbanded += r.share; return; }
    bandMap[band.id] = bandMap[band.id] || { id: band.id, label: band.label, lo: band.lo, hi: band.hi, share: 0 };
    bandMap[band.id].share += r.share;
  });
  const bands = data.multiples.filter(function (x) { return bandMap[x.id]; }).map(function (x) {
    const v = bandMap[x.id];
    v.valueLo = base * v.share * v.lo;
    v.valueHi = base * v.share * v.hi;
    return v;
  });
  const asset = {
    base: base, bands: bands, unbanded: unbanded,
    lo: sum(bands, 'valueLo'), hi: sum(bands, 'valueHi'),
    // The same profit, valued as if all of it came from each rung's shape.
    ladder: rungs.filter(function (r) { return findBy(data.multiples, r.multiple); }).map(function (r) {
      const band = findBy(data.multiples, r.multiple);
      const v = assetValue(base, band);
      return { id: r.id, n: r.n, name: r.name, label: band.label, lo: band.lo, hi: band.hi, valueLo: v.lo, valueHi: v.hi };
    })
  };

  const offers = offerStack(b, data);
  const bricks = bricksOf(b, data);
  const leverage = stepLeverage(b, data);
  const questions = stepQuestions(b, data);
  const parts = {
    necst: stepNecst(rungs),
    criteria: stepCriteria(b, data),
    formula: stepFormula(b, data),
    questions: questions,
    economics: stepEconomics(money_, floor, enough, hours, counted, p.clientCap, p.currency),
    asset: stepAsset(money_, asset, counted, p.currency),
    leverage: leverage,
    debt: stepDebt(b)
  };
  const steps = data.flow.filter(function (f) { return f.key !== 'decide'; }).map(function (f) {
    const s = parts[f.key];
    return { n: f.n, key: f.key, title: TITLES[f.key], text: f.text, state: s.state,
      headline: s.headline, detail: s.detail || [], value: s.value || null, bottleneck: s.bottleneck || null };
  });
  const last = data.flow.find(function (f) { return f.key === 'decide'; });
  const decide = stepDecide(steps);
  steps.push({ n: last.n, key: 'decide', title: TITLES.decide, text: last.text, state: decide.state,
    headline: decide.headline, detail: decide.detail, value: null, bottleneck: null });

  let thiel = null;
  if (b.thiel) {
    const t = tally(data.thiel.map(function (x) { return b.thiel[x.id].state; }));
    thiel = { state: verdict(t), headline: t.pass + ' of ' + t.n + ' answered well' + (t.fail ? ', ' + t.fail + ' failing' : '') + '.' };
  }

  /* Levers: what one more of each thing a counted rung sells adds to usable money
     a month, and how many more would close the gap to the floor.  Marginal and
     costs aside: gross x the usable factor, the same reading as r.alone. */
  const gap = Math.max(0, floor.gap);
  const levers = counted.filter(function (r) { return r.priced; }).map(function (r) {
    const raw = findBy(b.rungs, r.id), fx = p.fx[raw.currency] || 0, units = num(raw.units), hrs = num(raw.hoursPerWeek);
    const item = function (kind, grossPerOne) {
      const usable1 = grossPerOne * factor;
      return { kind: kind, usable: usable1, toFloor: usable1 > 0 ? gap / usable1 : Infinity };
    };
    const items = r.per === 'hour'
      ? [item('hour', r.unitPrice * units * WEEKS_PER_MONTH), item('unit', r.unitPrice * hrs * WEEKS_PER_MONTH), item('price', fx * units * hrs * WEEKS_PER_MONTH)]
      : [item('unit', r.unitPrice), item('price', fx * units)];
    return { id: r.id, n: r.n, name: r.name, per: r.per, currency: raw.currency, items: items };
  });

  const result = {
    build: b, rungs: rungs, money: money_, floor: floor, enough: enough, hours: hours, levers: levers,
    tax: tax, asset: asset, steps: steps, bottleneck: questions.bottleneck,
    verdict: { state: decide.state, headline: decide.headline, detail: decide.detail || [], next: nextAction(b.decision, decide.headline) },
    offers: offers, bricks: bricks, thiel: thiel,
    stages: stagesOf(b, data, steps, offers, bricks, questions.bottleneck),
    sales: salesOf(b, data),
    roles: rolesOf(b, data, hours.sold),
    profitFirst: profitFirstOf(b, data, money_)
  };
  result.warnings = trapsOf(b, data, {
    money: money_, counted: counted, rungs: rungs, hours: hours, tax: tax,
    offers: offers, bricks: bricks, leverage: leverage,
    noRate: p.currencies.filter(function (c) { return !p.fx[c] && b.rungs.some(function (r) { return r.counted && r.currency === c && num(r.price) > 0; }); })
  });
  return result;
}

/* How far a flow gets.  It passes through every member that is decided in its
   favour or does not gate (pass, uncertain, a value, not applicable) and stops at
   the first one that fails or is not marked yet.  Returns that index, or the
   length when the flow runs through. */
// The Decision field, minus a first sentence that only repeats the verdict
// ("Step 9 waits until Payer clears." under "Waits until Payer clears.").
function nextAction(decision, headline) {
  const text = String(decision || '').trim();
  const cut = text.search(/[.!?]\s/);
  const head = String(headline || '').toLowerCase().replace(/[.!?]+$/, '');
  if (cut > 0 && head && text.slice(0, cut).toLowerCase().indexOf(head) !== -1) return text.slice(cut + 1).trim();
  return text;
}

/* The one step to look at first: the first fail; else the seven questions when
   they name a bottleneck; else the first unmarked step; else the first
   uncertain one; else Decide.  The board opens this panel and folds the rest. */
function focusStep(result) {
  const first = function (state) { return result.steps.find(function (s) { return s.state === state; }); };
  const st = first('fail') || (result.bottleneck ? result.steps.find(function (s) { return s.key === 'questions'; }) : null)
    || first('unset') || first('warn');
  return st ? st.key : 'decide';
}

function flowStop(states) {
  for (let i = 0; i < states.length; i += 1) {
    if (states[i] === 'fail' || states[i] === 'unset') return i;
  }
  return states.length;
}

export {
  num, has, clone, valid, findBy, money, fix, pct, tally, verdict,
  blankBuild, newRung, newBrick, normalize, compute, formulaState, valueOf, flowStop, focusStep,
}
