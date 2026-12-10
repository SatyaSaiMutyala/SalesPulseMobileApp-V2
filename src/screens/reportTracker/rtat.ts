/**
 * Report Tracker rules — a line-for-line port of the website's page (salespulseuat public/sp/pages/rtat.js),
 * so the app counts exactly what the website counts.
 *
 * Data comes from GET /report-tracker (the website's ReportTrackerController): test rows from the LIS. Every
 * count is per VISIT (order number): a visit takes the state of its worst test — any test overdue => the visit is
 * overdue; else any test not released => in process (its earliest due test); else released, late when a test was
 * released after its due time. Visits are counted by the day they were REGISTERED (reg, the LIS billdate). The TAT
 * clock pauses while a test is on hold; a hold that started after the due time does not move it. A test whose sample
 * has not come in is left out of its visit's state; a visit with no sample at all is "Sample not received yet".
 *
 * Days are offsets from today (0 today, -1 yesterday) and hours decimal, against the server's clock (`now`).
 */

export type RawClient = {id: string; n: string; ty: string; ter: string; o: string};
export type RawReport = {
  id: string; cl: string; pt: string; age: number | null; t: string; dp: string; rt: string; tat: number;
  reg: string; rcv: string | null; sch: string | null; rel: string | null; stage: string; ls: string;
  hr: string; hs: string | null; hm: number; hn: number; lf: string | null; lt: string | null; lr: string; ll: boolean;
};
export type TrackerData = {now: string; synced: string | null; sales: [string, string][]; clients: RawClient[]; reports: RawReport[]};

/** The clock the rules run against: today's midnight and the hour now (decimal). */
export type Clock = {t0: Date; nowH: number};

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "Y-m-d H:i:s" => local Date */
export const pdt = (s: string): Date => {
  const m = String(s).match(/^(\d{4})-(\d\d)-(\d\d)[ T](\d\d):(\d\d)/);
  return m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) : new Date(NaN);
};
export const clockAt = (now: string | null): Clock => {
  const d = now ? pdt(now) : new Date();
  const t0 = new Date(d);
  t0.setHours(0, 0, 0, 0);
  return {t0, nowH: d.getHours() + d.getMinutes() / 60};
};
/** => [day offset from today, decimal hours] */
export const dh = (c: Clock, s: string): [number, number] => {
  const d = pdt(s);
  const z = new Date(d);
  z.setHours(0, 0, 0, 0);
  return [Math.round((+z - +c.t0) / 864e5), d.getHours() + d.getMinutes() / 60];
};
/** Day offset <=> YYYY-MM-DD (the app's date picker). */
export const isoOf = (c: Clock, off: number) => {
  const d = dOf(c, off);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
export const offOf = (c: Clock, iso: string) => dh(c, iso + ' 00:00')[0];

/** The app's picked days: from–to as day offsets (one day when they are equal). None is the website's today. */
export type Span = {from: number; to: number};
/** Whether a day offset falls in the picked days (none: today). A plain number is one day. */
export const within = (x: number | null | undefined, d: Span | number | null) =>
  x != null && (d == null ? x === 0 : typeof d === 'number' ? x === d : x >= d.from && x <= d.to);
function dOf(c: Clock, off: number) {
  const d = new Date(c.t0);
  d.setDate(d.getDate() + off);
  return d;
}
export const fd = (c: Clock, off: number) => {
  const d = dOf(c, off);
  return off === 0 ? 'Today' : off === -1 ? 'Yesterday' : d.getDate() + ' ' + MON[d.getMonth()];
};
export const hm = (h: number) => {
  const H = Math.floor(h);
  const M = Math.round((h - H) * 60);
  return String(H).padStart(2, '0') + ':' + String(M).padStart(2, '0');
};
export const fdt = (c: Clock, off: number, h: number) => fd(c, off) + ' ' + hm(h);
export const fdq = (c: Clock, off: number | null, h: number | null) => (off == null ? '—' : fdt(c, off, h || 0));
export const hrs = (d1: number, h1: number, d2: number, h2: number) => (d2 - d1) * 24 + (h2 - h1);
const addH = (d: number, h: number, x: number): [number, number] => {
  h += x;
  const k = Math.floor(h / 24);
  return [d + k, h - k * 24];
};
export const heldBy = (reason: string) =>
  /patient|client|doctor|\bdr\b|clinician|physician|consult|fasting|consent|payment|detail|history|advice|referr/i.test(reason || '') ? 'pp' : 'pd';
export const BY: Record<string, string> = {pp: 'Patient / client', pd: 'Department'};
export const holdStage = (ls: string) =>
  /resultentered|result entered/i.test(ls || '') ? 'After testing' : /inlab|in lab/i.test(ls || '') ? 'In testing' : /collected|booked/i.test(ls || '') ? 'At accession' : ls || '—';
export const spanTxt = (h: number) =>
  h < 1 ? Math.round(h * 60) + ' min' : h < 48 ? Math.round(h * 10) / 10 + ' h' : Math.round((h / 24) * 10) / 10 + ' days';
export const tatTxt = (t: number) => (t === 0 ? 'Same day' : t + ' day' + (t > 1 ? 's' : ''));

/** A test row read against the clock (the website's load()). */
export function readRows(c: Clock, reports: RawReport[]): any[] {
  return reports.map(x => {
    const ns = !x.rcv || !x.sch;
    const [rd, rh] = ns ? [null, null] : dh(c, x.rcv as string);
    const [sd, sh] = ns ? [null, null] : dh(c, x.sch as string);
    const o: any = {
      ns, id: x.id, cl: x.cl, pt: x.pt, age: x.age, t: x.t, dp: x.dp, rt: x.rt, tat: +x.tat || 0,
      rg: dh(c, (x.reg || x.rcv || x.sch) + ' 00:00')[0], rd, rh, sd, sh, st: x.rel ? 'rel' : 'pend',
      cx: !x.rel && (x.stage || '').startsWith('Cancelled: '), stage: x.stage || '', ls: x.ls || '',
    };
    if (x.rel) {
      [o.ad, o.ah] = dh(c, x.rel);
    }
    o.osd = sd;
    o.osh = sh;
    o.hn = +x.hn || 0;
    if (!ns && +x.hm > 0) {
      [o.sd, o.sh] = addH(sd as number, sh as number, +x.hm / 60);
    }
    if (x.hr && x.hs && !x.rel && !ns && !o.cx) {
      const [hd, hh] = dh(c, x.hs);
      o.hr = x.hr;
      o.hsd = hd;
      o.hsh = hh;
      o.hlate = hrs(o.sd, o.sh, hd, hh) >= 0;
    }
    if (x.lf && x.lt) {
      [o.lfd, o.lfh] = dh(c, x.lf);
      [o.ltd, o.lth] = dh(c, x.lt);
      o.lr = x.lr || '';
      o.ll = !!x.ll;
    }
    return o;
  });
}

/** The status of one report (or visit) against the clock (the website's sof()). */
export function sof(c: Clock, r: any): any {
  if (r.cx) {
    return {k: 'cx'};
  }
  if (r.ns) {
    return {k: 'ns'};
  }
  if (r.hr && r.st !== 'rel') {
    return {k: 'hold', hf: Math.max(0, hrs(r.hsd, r.hsh, 0, c.nowH)), lateAt: !!r.hlate};
  }
  if (r.st === 'rel') {
    const late = hrs(r.sd, r.sh, r.ad, r.ah);
    return {k: late > 0.05 ? 'late' : 'rel', late: Math.max(0, late), act: hrs(r.rd, r.rh, r.ad, r.ah)};
  }
  const od = hrs(r.sd, r.sh, 0, c.nowH);
  if (od > 0) {
    return {k: 'od', od};
  }
  return {k: r.sd === 0 ? 'due' : 'pend', inh: -od};
}

export const stTxt = (c: Clock, r: any, s: any): string =>
  s.k === 'hold'
    ? 'On hold ' + spanTxt(s.hf) + ' · ' + r.hr + (s.lateAt ? ' · already late at hold' : ' · clock paused')
    : s.k === 'cx'
    ? r.stage
    : s.k === 'ns'
    ? 'Sample not received yet'
    : s.k === 'rel'
    ? 'Released ' + fdt(c, r.ad, r.ah)
    : s.k === 'late'
    ? 'Released late · ' + fdt(c, r.ad, r.ah) + ' · ' + spanTxt(s.late) + ' after schedule'
    : s.k === 'od'
    ? 'Overdue by ' + spanTxt(s.od)
    : s.k === 'due'
    ? 'Due ' + hm(r.sh) + ' · in ' + spanTxt(s.inh)
    : 'Due ' + fdt(c, r.sd, r.sh);

export const CHIP: Record<string, [string, string]> = {
  hold: ['ON HOLD', 'blue'], cx: ['CANCELLED', 'neutral'], ns: ['SAMPLE PENDING', 'neutral'], rel: ['RELEASED', 'ok'],
  late: ['RELEASED LATE', 'warn'], od: ['OVERDUE', 'bad'], due: ['DUE TODAY', 'warn'], pend: ['IN PROCESS', 'neutral'],
};

/** Test rows => one row per visit, taking the times and state of its worst test (the website's visits()). */
export function visits(c: Clock, T: any[]): any[] {
  const M: Record<string, any[]> = {};
  T.forEach(t => {
    const k = t.cl + '|' + t.id;
    (M[k] || (M[k] = [])).push(t);
  });
  return Object.values(M).map(ts => {
    const rg = Math.min(...ts.map(t => t.rg));
    const names = ts.map(t => t.t);
    const sm = ts.filter(t => !t.ns && !t.cx);
    const cx = ts.filter(t => t.cx);
    const base = {
      rg, n: ts.length, nsN: ts.length - sm.length - cx.length, cxN: cx.length,
      rpN: cx.filter(t => /^Cancelled: replaced/.test(t.stage)).length, all: names.join(', '),
      t: names[0] + (ts.length > 1 ? ' +' + (ts.length - 1) + ' more' : ''),
      dp: [...new Set(ts.map(t => t.dp).filter(Boolean))].join(', '),
      lis: ts.map(t => ({t: t.t, ls: t.ls, rp: /^Cancelled: replaced/.test(t.stage), cx: t.cx})),
    };
    if (!sm.length && cx.length && cx.length === ts.length) {
      return {...cx[0], ...base, ns: true, cx: true, st: 'cx', rd: null, rh: null, sd: null, sh: null, stage: cx[0].stage};
    }
    if (!sm.length) {
      return {...ts[0], ...base, T: ts, ns: true, st: 'pend', rd: null, rh: null, sd: null, sh: null, stage: 'Sample not received yet'};
    }
    const S = sm.map(t => ({t, s: sof(c, t)}));
    const un = S.filter(x => x.t.st !== 'rel');
    const run = un.filter(x => x.s.k !== 'hold');
    const held = un.filter(x => x.s.k === 'hold');
    const od = run.filter(x => x.s.k === 'od');
    // the clock runs while any test still to do is not on hold; the visit is ON HOLD only when all of them are
    const key = run.length
      ? (od.length ? od : run).sort((a, b) => a.t.sd - b.t.sd || a.t.sh - b.t.sh)[0].t
      : held.length
      ? held.sort((a, b) => a.t.hsd - b.t.hsd || a.t.hsh - b.t.hsh)[0].t
      : S.sort((a, b) => b.s.late - a.s.late || b.t.ad - a.t.ad || b.t.ah - a.t.ah)[0].t;
    const rc = sm.reduce((m, t) => (t.rd < m.rd || (t.rd === m.rd && t.rh < m.rh) ? t : m));
    const wait = un.map(x => x.t.t + (x.t.stage ? ' — ' + x.t.stage : '')).join('; ');
    return {
      ...key, ...base, ns: false, rd: rc.rd, rh: rc.rh, tat: Math.max(...sm.map(t => t.tat)), st: un.length ? 'pend' : 'rel',
      du: Math.max(...sm.map(t => t.sd)), stage: un.length ? key.stage : '', wait: un.length && sm.length > 1 ? wait : '',
      hl: held.map(x => x.t), hadHold: sm.some(t => t.hn > 0), T: ts,
    };
  });
}

/**
 * The counts of a set of visits (the website's stats()). `d` is the app's picked days (from–to): the same counts
 * for them — registered in them, due in them, and the holds, overdue and on time of the visits registered in
 * them — each as it stands now. Without `d` it is the website's today, unchanged.
 */
export function stats(c: Clock, rs: any[], d: Span | null = null) {
  const mine = (r: any) => d == null || within(r.rg, d);
  const o = {sched: 0, rel: 0, dlv: 0, relLate: 0, late: 0, pendT: 0, pendHold: 0, od: 0, oldest: 0, on: 0, tot: 0, hold: 0,
    holdP: 0, holdD: 0, hold48: 0, holdLate: 0, holdMax: 0, hh: 0, pct: null as number | null};
  rs.forEach(r => {
    const s = sof(c, r);
    if (!r.ns && within(r.du, d)) {
      o.dlv++;
      if (r.st === 'rel') {
        o.rel++;
        if (s.k === 'late') {
          o.relLate++;
        }
      } else {
        o.pendT++;
        if (s.k === 'hold') {
          o.pendHold++;
        }
      }
    }
    if (r.hl && r.hl.length && mine(r)) {
      o.hold++;
      const by = new Set(r.hl.map((t: any) => heldBy(t.hr)));
      const mx = Math.max(...r.hl.map((t: any) => hrs(t.hsd, t.hsh, 0, c.nowH)));
      if (by.has('pp')) {
        o.holdP++;
      }
      if (by.has('pd')) {
        o.holdD++;
      }
      o.holdMax = Math.max(o.holdMax, mx);
      if (mx > 48) {
        o.hold48++;
      }
      if (r.hl.some((t: any) => t.hlate)) {
        o.holdLate++;
      }
    }
    if (r.st === 'rel' && (d == null ? r.rg >= -30 : within(r.rg, d)) && r.hadHold) {
      o.hh++;
    }
    if (within(r.rg, d)) {
      o.sched++;
    }
    if (s.k === 'od' && (d == null ? r.rg < 0 : within(r.rg, d))) {
      o.od++;
      o.oldest = Math.max(o.oldest, s.od);
    }
    if (s.k === 'late' && r.rg >= -14) {
      o.late++;
    }
    if (r.st === 'rel' && (d == null ? r.rg >= -30 : within(r.rg, d))) {
      o.tot++;
      if (s.k === 'rel') {
        o.on++;
      }
    }
  });
  o.pct = o.tot ? Math.round((o.on / o.tot) * 100) : null;
  return o;
}

export const holdSub = (o: ReturnType<typeof stats>) =>
  o.hold
    ? [o.holdP ? o.holdP + ' patient / client' : '', o.holdD ? o.holdD + ' department' : '', o.hold48 ? o.hold48 + ' over 48 h' : '', o.holdLate ? o.holdLate + ' already late' : '']
        .filter(Boolean)
        .join(' · ')
    : 'none';

/** What each count is (the website's POP): [title, test(visit, status, registered day)]. */
export const POP: Record<string, [string, (r: any, s: any, d: any) => boolean]> = {
  // The tiles; with picked days (d, from–to) the same counts for them, as stats(c, rs, d).
  sched: ['Registered today', (r, s, d) => within(r.rg, d)],
  rel: ['Released · due today', (r, s, d) => !r.ns && within(r.du, d) && r.st === 'rel'],
  dlv: ['Due today', (r, s, d) => !r.ns && within(r.du, d)],
  relLate: ['Released late · due today', (r, s, d) => !r.ns && within(r.du, d) && s.k === 'late'],
  pendT: ['Still to release · due today', (r, s, d) => !r.ns && within(r.du, d) && r.st !== 'rel'],
  hold: ['On hold · TAT paused', (r, s, d) => !!(r.hl && r.hl.length) && (d == null || within(r.rg, d))],
  od: ['Overdue · registered earlier', (r, s, d) => s.k === 'od' && (d == null ? r.rg < 0 : within(r.rg, d))],
  pct: ['Released · registered in the last 30 days', (r, s, d) => r.st === 'rel' && (d == null ? r.rg >= -30 : within(r.rg, d))],
  dSched: ['All visits', (r, s, d) => r.rg === d],
  dOn: ['Released on time', (r, s, d) => r.rg === d && s.k === 'rel'],
  dLate: ['Released late', (r, s, d) => r.rg === d && s.k === 'late'],
  dOd: ['Overdue', (r, s, d) => r.rg === d && s.k === 'od'],
  dDue: ['In process', (r, s, d) => r.rg === d && !['rel', 'late', 'od', 'cx'].includes(s.k)],
};

/** The picked days as words: "Today", "3 Dec", "1 Dec – 5 Dec". */
export const spanName = (c: Clock, d: Span | null) =>
  d == null ? 'Today' : d.from === d.to ? fd(c, d.from) : fd(c, d.from) + ' – ' + fd(c, d.to);

/** A tile's title for picked days. */
export const POP_DAY: Record<string, string> = {
  sched: 'Registered', rel: 'Released · due', dlv: 'Due', relLate: 'Released late · due', pendT: 'Not released · due',
  hold: 'On hold now · registered', od: 'Overdue · registered', pct: 'Released · registered',
};

/** The visits behind a count, in the website's order. */
export function popList(c: Clock, key: string, vs: any[], day: Span | number | null = null) {
  const P = POP[key];
  return vs
    .map(r => ({r, s: sof(c, r)}))
    .filter(x => P[1](x.r, x.s, day))
    .sort((a, b) => b.r.rg - a.r.rg || (a.r.sd ?? 99) - (b.r.sd ?? 99) || (a.r.sh ?? 0) - (b.r.sh ?? 0));
}

/** "By date": the last 15 registration days with their counts (the website's byDate()); `days` widens it for the app's date picker. */
export function byDate(c: Clock, all: any[], days = 15) {
  const M: Record<number, {sched: number; on: number; late: number; od: number; due: number}> = {};
  all.forEach(r => {
    if (r.rg > 0 || r.rg < -(days - 1)) {
      return;
    }
    const s = sof(c, r);
    const m = M[r.rg] || (M[r.rg] = {sched: 0, on: 0, late: 0, od: 0, due: 0});
    m.sched++;
    if (s.k === 'rel') {
      m.on++;
    } else if (s.k === 'late') {
      m.late++;
    } else if (s.k === 'od') {
      m.od++;
    } else if (s.k !== 'cx') {
      m.due++;
    }
  });
  return Object.keys(M)
    .map(Number)
    .sort((a, b) => b - a)
    .map(day => ({day, ...M[day], pct: Math.round((M[day].on / M[day].sched) * 100)}));
}

/** "On hold": the tests on hold now (longest first) and those resumed today (the website's holdView()). */
export function holds(c: Clock, vs: any[]) {
  const now: any[] = [];
  vs.forEach(r => (r.hl || []).forEach((t: any) => now.push({r, t, hf: Math.max(0, hrs(t.hsd, t.hsh, 0, c.nowH))})));
  now.sort((a, b) => b.hf - a.hf);
  const resumed: any[] = [];
  vs.forEach(r => (r.T || []).forEach((t: any) => {
    if (t.ltd === 0 && !t.hr) {
      resumed.push({r, t});
    }
  }));
  resumed.sort((a, b) => b.t.lth - a.t.lth);
  return {now, resumed};
}

/** Everything the screen needs, from the server's answer. */
export function model(data: TrackerData) {
  const clock = clockAt(data.now);
  const all = visits(clock, readRows(clock, data.reports || []));
  return {clock, visits: all, clients: data.clients || [], sales: data.sales || [], synced: data.synced};
}
