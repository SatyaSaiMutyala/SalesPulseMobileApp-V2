/**
 * Partnering (new-centre investment) requests: the policy book, the fit and
 * risk questionnaires, the financial model and the policy scoring.
 *
 * The policy book (formats, hurdles, cost books and questions) is the server's: it is loaded from
 * GET /partner-requests/options and put in place by `applyPartnerOptions`. Nothing is built in.
 *
 * Record field names (`f`, `ct`, `dm`, `rv`, `vc`, `cx`, `ox`, ...) are the
 * ones the website and the server use, so they are kept as they are.
 */

/** Name of the signed-in user, used as the default requester (set from the server's options). */
export let ME: string = '';

/** Converts any input to a number; blank, null and non-numeric values become 0. */
export const n = (value: any): number => +value || 0;

/** Formats rupees as a whole number with Indian digit grouping, e.g. -₹1,25,000. */
export const inr = (amount: number): string =>
  (amount < 0 ? '-' : '') + '₹' + Math.round(Math.abs(amount)).toLocaleString('en-IN');

/** Formats an IRR percentage, capping the display at >999% and <-98%. */
export const pctF = (pct: number): string => (pct >= 999 ? '>999%' : pct <= -98 ? '<-98%' : Math.round(pct) + '%');

/** Formats rupees in lakhs (2 decimals) from ₹1 lakh upwards, otherwise as plain rupees. */
export const inrL = (amount: number): string =>
  Math.abs(amount) >= 1e5 ? (amount < 0 ? '-' : '') + '₹' + (Math.abs(amount) / 1e5).toFixed(2) + ' L' : inr(amount);

/** Centre formats: [code, name, description, payback limit (months), breakeven limit (months), standard investment, tagline]. */
export const FM: any[][] = [];

/**
 * Investment policy: cost of capital %, IRR hurdle %, year-3 EBITDA margin %, horizon (months), tax %,
 * depreciation life (months), residual value %, minimum justification length, minimum score.
 */
export const POL: {
  coc: number;
  irr: number;
  y3: number;
  hz: number;
  tax: number;
  dep: number;
  res: number;
  just: number;
  min: number;
} = {coc: 0, irr: 0, y3: 0, hz: 0, tax: 0, dep: 0, res: 0, just: 0, min: 0};

/** Returns the format definition row for a format code (undefined if unknown). */
export const fm = (formatCode: string): any[] | undefined => FM.find(format => format[0] === formatCode);

const ASSET = 'Asset';

/**
 * Standard cost book per format: capex lines, deposit, pre-operative cost, monthly opex lines, variable costs,
 * demand and revenue defaults. (The capex lines are already scaled so capex + deposit + pre-op equals the
 * format's standard investment.)
 */
export const BOOK: Record<string, any> = {};

/** Returns the cost book for a format, falling back to Shop-in-Shop for unknown codes. */
export const bookFor = (formatCode: string): any => BOOK[formatCode] || BOOK.SIS;

/** Creates an empty request for a format, pre-filled with that format's cost book. */
export function blank(formatCode: string): any {
  const book = JSON.parse(JSON.stringify(bookFor(formatCode)));
  return {
    f: formatCode,
    title: '',
    city: '',
    state: '',
    loc: '',
    by: ME,
    golive: '',
    ct: {
      radius: 0,
      pop: 0,
      hh: 0,
      ses: 'A',
      docs: 0,
      clinics: 0,
      pharm: 0,
      hosp: 0,
      beds: 0,
      comp: 0,
      near: 0,
      cannib: 0,
      names: '',
    },
    dm: {
      mode: book.dm.mode || 'build',
      rx: 0,
      path: 0,
      cap: 0,
      wd: 30,
      hf: book.dm.hf,
      hc: book.dm.hc,
      b2b: book.dm.b2b,
      camp: book.dm.camp,
      capp: book.dm.capp || 0,
    },
    rv: Object.assign({out: 0, log: 0}, book.rv),
    ramp: [30, 55, 80, 100],
    cx: book.cx,
    dep: book.dep,
    pre: book.pre,
    ox: book.ox,
    vc: book.vc,
    just: Array(10).fill(''),
    fit: [0, 0, 0, 0],
    risk: [0, 0, 0, 0],
  };
}

/** The ten justification blocks: [heading, prompt]. */
export const JB: [string, string][] = [];

/** Strategic-fit questions: [question, answer options (index = points)]. */
export const FITQ: [string, string[]][] = [];

/** Risk-readiness questions: [question, answer options (index = points)]. */
export const RISKQ: [string, string[]][] = [];

/**
 * The request number for a format and sequence, e.g. SP365/CAPEX/SIS/2026/0050. The server gives
 * the real number when a draft is saved; this only re-labels one while its format is being changed.
 */
export const idFor = (formatCode: string, sequence: number | string, year: number = new Date().getFullYear()): string =>
  'SP365/CAPEX/' + formatCode + '/' + year + '/' + String(sequence).padStart(4, '0');

/**
 * Puts the server's policy book in place of the built-in one (GET /partner-requests/options), so
 * the sums shown while typing use the same formats, hurdles and cost books the server checks with.
 * The lists are filled in place: every screen keeps importing the same FM, POL, BOOK ...
 */
export function applyPartnerOptions(options: {
  FM?: any[][];
  POL?: Record<string, number>;
  BOOK?: Record<string, any>;
  JB?: [string, string][];
  FITQ?: [string, string[]][];
  RISKQ?: [string, string[]][];
  me?: string;
}): void {
  const fill = (list: any[], values?: any[]) => {
    if (values && values.length) {
      list.splice(0, list.length, ...values);
    }
  };
  fill(FM, options.FM);
  fill(JB, options.JB);
  fill(FITQ, options.FITQ);
  fill(RISKQ, options.RISKQ);
  if (options.POL) {
    Object.assign(POL, options.POL);
  }
  if (options.BOOK && Object.keys(options.BOOK).length) {
    Object.keys(BOOK).forEach(key => delete BOOK[key]);
    Object.assign(BOOK, options.BOOK);
  }
  if (options.me) {
    ME = options.me;
  }
}

/** Scenario multipliers applied to the plan: `v` volume, `r` realisation (price), `o` fixed opex. */
export interface Scenario {
  v: number;
  r: number;
  o: number;
}

/** Runs the 36-month financial model for a request under a scenario (base case when omitted). */
export function calc(request: any, scenario?: Scenario): any {
  scenario = scenario || {v: 1, r: 1, o: 1};
  const demand = request.dm;
  const revenue = request.rv;
  const variableCost = request.vc;
  const catchment = request.ct;

  // Patients per day, by source
  const doctorPatients = n(catchment.docs) * n(demand.rx) * (n(demand.path) / 100) * (n(demand.cap) / 100);
  const hostPatients = n(demand.hf) * (n(demand.hc) / 100);
  const b2bPatients = n(demand.b2b);
  const workingDays = n(demand.wd) || 30;
  const campPatients = n(demand.camp) / workingDays;
  const patientsPerDay =
    (demand.mode === 'build' ? doctorPatients + hostPatients + b2bPatients + campPatients : n(demand.capp)) *
    scenario.v;

  // Revenue per patient: list price realised across walk-in / B2B / corporate mix, plus home-collection charge
  const blendedRealisation =
    (n(revenue.mw) + (n(revenue.mb) * n(revenue.b2br)) / 100 + (n(revenue.mc) * n(revenue.corp)) / 100) / 100;
  const testRevenuePerPatient = n(revenue.arpp) * blendedRealisation * scenario.r;
  const homeCollectionRevenue = (n(revenue.hcs) / 100) * n(revenue.hcc);
  const revenuePerPatient = testRevenuePerPatient + homeCollectionRevenue;

  // Variable cost per patient
  const testCost = (n(variableCost.test) / 100) * testRevenuePerPatient;
  const logisticsCost = n(variableCost.log);
  const homeCollectionCost = (n(revenue.hcs) / 100) * n(variableCost.hc);
  const partnerShare = (n(variableCost.part) / 100) * revenuePerPatient;
  const overheadCost = (n(variableCost.ovh) / 100) * revenuePerPatient;
  const contributionPerPatient =
    revenuePerPatient - testCost - logisticsCost - homeCollectionCost - partnerShare - overheadCost;

  const fixedOpexPerMonth = request.ox.reduce((sum: number, line: any[]) => sum + n(line[1]), 0) * scenario.o;
  const capex = request.cx.reduce((sum: number, line: any[]) => sum + n(line[2]), 0);
  const assetCapex = request.cx
    .filter((line: any[]) => line[1] === ASSET)
    .reduce((sum: number, line: any[]) => sum + n(line[2]), 0);
  const totalInvestment = capex + n(request.dep) + n(request.pre);
  // Outsourcing and logistics spend avoided each month
  const costAvoidedPerMonth = n(revenue.out) + n(revenue.log);
  const annualGrowth = n(revenue.g) / 100;
  const steadyRevenue = patientsPerDay * workingDays * revenuePerPatient;
  const steadyEbitda = patientsPerDay * workingDays * contributionPerPatient + costAvoidedPerMonth - fixedOpexPerMonth;
  const residualValue = (assetCapex * POL.res) / 100;
  const months: any[] = [];
  const cashFlows: number[] = [-totalInvestment];
  const depreciationPerMonth = assetCapex / POL.dep;

  let cumulativeCash = -totalInvestment;
  let paybackMonth: number | null = null;
  let breakevenMonth: number | null = null;
  let lossCarriedForward = 0;

  for (let month = 1; month <= 36; month++) {
    // Ramp-up: months 1-3, 4-6, 7-12, then 100% with annual growth from year 2
    const rampFactor =
      (n(request.ramp[month <= 3 ? 0 : month <= 6 ? 1 : month <= 12 ? 2 : 3]) / 100) *
      (month > 12 ? Math.pow(1 + annualGrowth, Math.ceil(month / 12) - 1) : 1);
    const monthRevenue = patientsPerDay * workingDays * revenuePerPatient * rampFactor;
    const monthEbitda =
      patientsPerDay * workingDays * contributionPerPatient * rampFactor + costAvoidedPerMonth - fixedOpexPerMonth;
    const monthVariableCost = patientsPerDay * workingDays * (revenuePerPatient - contributionPerPatient) * rampFactor;
    const taxableProfit = monthEbitda - depreciationPerMonth;

    // Losses are carried forward and set off against later profits before tax
    let tax = 0;
    if (taxableProfit < 0) {
      lossCarriedForward -= taxableProfit;
    } else {
      const lossSetOff = Math.min(lossCarriedForward, taxableProfit);
      lossCarriedForward -= lossSetOff;
      tax = (POL.tax / 100) * (taxableProfit - lossSetOff);
    }

    const cashAfterTax = monthEbitda - tax;
    cumulativeCash += cashAfterTax;
    if (breakevenMonth === null && monthEbitda >= 0) {
      breakevenMonth = month;
    }
    if (paybackMonth === null && cumulativeCash >= 0) {
      paybackMonth = month;
    }
    months.push({
      k: month,
      rev: monthRevenue,
      e: monthEbitda,
      cum: cumulativeCash,
      vcst: monthVariableCost,
      tax,
      pt: patientsPerDay * workingDays * rampFactor,
    });
    // Deposit and residual asset value are recovered at the end of the horizon
    cashFlows.push(cashAfterTax + (month === 36 ? n(request.dep) + residualValue : 0));
  }

  const monthlyDiscountRate = Math.pow(1 + POL.coc / 100, 0.08333333333333333) - 1;
  const npv = cashFlows.reduce((sum, cash, period) => sum + cash / Math.pow(1 + monthlyDiscountRate, period), 0);
  const npvAt = (monthlyRate: number): number =>
    cashFlows.reduce((sum, cash, period) => sum + cash / Math.pow(1 + monthlyRate, period), 0);

  // IRR by bisection on the monthly rate, annualised; -98 / 999 when there is no root in range
  let irr: number;
  {
    let low = -0.5;
    let high = 1;
    const npvAtLow = npvAt(low);
    if (npvAtLow * npvAt(high) > 0) {
      irr = cashFlows.reduce((sum, cash) => sum + cash, 0) < 0 ? -98 : 999;
    } else {
      for (let step = 0; step < 80; step++) {
        const mid = (low + high) / 2;
        if (npvAt(mid) * npvAtLow > 0) {
          low = mid;
        } else {
          high = mid;
        }
      }
      irr = 100 * (Math.pow(1 + low, 12) - 1);
    }
  }

  const yearMonths = (yearIndex: number): any[] => months.slice(12 * yearIndex, 12 * yearIndex + 12);
  const sumOf = (list: any[], key: string): number => list.reduce((sum, item) => sum + item[key], 0);
  const year3Revenue = sumOf(yearMonths(2), 'rev');
  const year3Ebitda = sumOf(yearMonths(2), 'e');

  return {
    ppd: patientsPerDay,
    doc: doctorPatients,
    host: hostPatients,
    b2b: b2bPatients,
    camp: campPatients,
    wd: workingDays,
    blend: blendedRealisation,
    base: testRevenuePerPatient,
    hcr: homeCollectionRevenue,
    rpp: revenuePerPatient,
    cT: testCost,
    cL: logisticsCost,
    cH: homeCollectionCost,
    cP: partnerShare,
    cO: overheadCost,
    con: contributionPerPatient,
    fixed: fixedOpexPerMonth,
    capex,
    asset: assetCapex,
    inv: totalInvestment,
    ben: costAvoidedPerMonth,
    steadyRev: steadyRevenue,
    steadyE: steadyEbitda,
    resid: residualValue,
    mon: months,
    cf: cashFlows,
    pay: paybackMonth,
    be: breakevenMonth,
    npv,
    irr,
    y3m: year3Revenue > 0 ? (year3Ebitda / year3Revenue) * 100 : 0,
    bePpd:
      contributionPerPatient > 0
        ? Math.max(0, Math.ceil((fixedOpexPerMonth - costAvoidedPerMonth) / (contributionPerPatient * workingDays)))
        : null,
    y: yearMonths,
    sum: sumOf,
    rec: n(request.dep) + residualValue,
  };
}

/** Scores a request against policy from its `calc` result: gates, section scores, total, verdict and message. */
export function score(request: any, result: any): any {
  const format: any = fm(request.f);
  const justificationsDone = request.just.filter((text: string) => text.trim().length >= POL.just).length;
  const gates: [string, boolean, string][] = [
    [
      'Cash payback within policy',
      result.pay !== null && result.pay <= format[3],
      (result.pay === null ? 'Never' : result.pay + ' mo') + ' vs ≤' + format[3] + ' mo',
    ],
    [
      'EBITDA breakeven within policy',
      result.be !== null && result.be <= format[4],
      (result.be === null ? 'Never' : result.be + ' mo') + ' vs ≤' + format[4] + ' mo',
    ],
    ['IRR clears hurdle + risk premium', result.irr >= POL.irr, pctF(result.irr) + ' vs ≥' + POL.irr + '%'],
    ['NPV positive at ' + POL.coc + '% p.a.', result.npv > 0, inrL(result.npv)],
    ['Year-3 EBITDA margin', result.y3m >= POL.y3, result.y3m.toFixed(1) + '% vs ≥' + POL.y3 + '%'],
    ['All 10 justification blocks complete', justificationsDone === 10, justificationsDone + '/10'],
  ];
  // Full points when the gate passes, half when it is a near miss
  const points = (passes: boolean, nearMiss: boolean, max: number): number => (passes ? max : nearMiss ? max / 2 : 0);
  const catchment = request.ct;

  const financialScore =
    points(gates[0][1], result.pay !== null && result.pay <= 1.5 * format[3], 15) +
    points(gates[2][1], result.irr >= 15, 10) +
    points(gates[4][1], result.y3m >= 10, 10) +
    points(gates[3][1], result.npv > -0.1 * result.inv, 5);

  const catchmentDefined = n(catchment.pop) > 0 && n(catchment.radius) > 0;
  const marketScore =
    (n(catchment.docs) >= 40 ? 8 : n(catchment.docs) >= 15 ? 4 : 0) +
    (n(catchment.pop) >= 5e4 && catchmentDefined ? 7 : n(catchment.pop) >= 2e4 && catchmentDefined ? 3.5 : 0) +
    (catchmentDefined && n(catchment.comp) <= 4 ? 5 : catchmentDefined && n(catchment.comp) <= 8 ? 2.5 : 0) +
    (n(catchment.cannib) > 0 && n(catchment.cannib) <= 10
      ? 5
      : n(catchment.cannib) > 0 && n(catchment.cannib) <= 25
      ? 2.5
      : 0);

  const fitScore = request.fit.reduce((sum: number, answer: any) => sum + n(answer), 0);
  const riskScore = request.risk.reduce((sum: number, answer: any) => sum + n(answer), 0);
  const total = Math.round(financialScore + marketScore + fitScore + riskScore);
  const failedGates = gates.slice(0, 5).filter(gate => !gate[1]).length;
  const needsWaiver = failedGates > 0;

  const message =
    total < POL.min
      ? 'Scores under ' + POL.min + '. Strengthen the case before submitting.'
      : needsWaiver
      ? 'Fails ' +
        failedGates +
        ' investment gate' +
        (failedGates > 1 ? 's' : '') +
        '. It can be submitted, but the CMD would have to sanction against a recorded waiver.'
      : justificationsDone < 10
      ? 'Financial gates are met. Complete the justification blocks to submit.'
      : 'Clears every gate and scores ' + total + '. Ready to submit.';

  return {
    gate: gates,
    jd: justificationsDone,
    fails: failedGates,
    fin: Math.round(financialScore),
    mk: Math.round(marketScore),
    st: fitScore,
    rk: riskScore,
    tot: total,
    hard: needsWaiver,
    msg: message,
    verdict: total < POL.min ? 'Below policy' : needsWaiver ? 'Needs waiver' : total >= 75 ? 'Strong case' : 'Within policy',
    ok: !needsWaiver && total >= POL.min && justificationsDone === 10,
  };
}
