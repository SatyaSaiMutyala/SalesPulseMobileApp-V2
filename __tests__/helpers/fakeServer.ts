/**
 * A stand-in for the Sales Pulse 365 server, for tests. It answers the mobile
 * API from the sample leads, with the same paging, search and stage rules in
 * miniature, and records every request.
 */
import {contacts as sampleContacts, pipelineLeads} from '../../src/data';
import {USER} from './session';

export type Call = {method: string; path: string; query: Record<string, string>; body: any};

export type FakeServer = {
  calls: Call[];
  leads: any[];
  contacts: any[];
  quotes: any[];
  /** The Approval check of a quote (GET /quotes/{id}/check), by quote id; none = not found. */
  quoteChecks: Record<string, any>;
  tourPlans: any[];
  /** Today's visits of the signed-in person, planned and made. */
  dayVisits: any[];
  dayHq: string | null;
  dcrReports: any[];
  /** Expense rows of the month, and who is on hold. */
  expenseHolds: Record<string, boolean>;
  /** Camp requests, as the server would send them in full. */
  camps: any[];
  /** Add Test Requests, whole. */
  testRequests: any[];
  /** Approved special-price quotes of the account, as the commitments endpoint sends them. */
  commitments: any[];
  /** Ledger entries of the account LEAD-2357, oldest first: [date, document, debit, credit, unpaid]. */
  ledger: [string, string, number, number, boolean][];
  /** The signed-in person's own lab location (an eDOS location code), when they have one. */
  dosOwnLab: string | null;
  /** Whether the person is management (may download the whole DOS). */
  dosManagement: boolean;
  /** Whether inbox broadcasts not yet acknowledged pop up on Home (off, so other Home tests see Welcome). */
  broadcastPopups: boolean;
  /** Proposal templates and saved proposals (whole, with `snap`). */
  proposalTemplates: any[];
  proposals: any[];
  /** The brochure library, and who (besides management) may upload. */
  brochures: any[];
  brochureUploaders: string[];
  /** The signed-in person's notifications, newest first, and the phones registered for pushes. */
  notifications: any[];
  devices: any[];
  /** Broadcasts in my inbox and the ones I sent, who received those, and the chats by thread id. */
  broadcastInbox: any[];
  broadcastSent: any[];
  broadcastRecipients: any[];
  chats: Record<number, {head: any; messages: any[]}>;
  /** Visits and follow-ups booked after today (Home: Coming up). */
  upcoming: any[];
  /** Corporate leads, whole. */
  corpLeads: any[];
  /** Partnering requests, whole (the app's sample cases stand in for the database). */
  partnerRequests: any[];
  /** Path (or "METHOD path") → [status, body] to answer instead of the built-in behaviour. */
  overrides: Record<string, [number, any]>;
  /** When true every request fails as if there were no connection. */
  offline: boolean;
};

const STAGES = ['leads', 'opp', 'neg', 'con', 'ver', 'cli', 'pen', 'set', 'smp', 'acc', 'dor'];

const detail = (lead: any) => ({
  log: [],
  cts: [],
  docs: {},
  vc: {},
  vn: {},
  ck: {},
  rv: {},
  ...lead,
  health: lead.health || 'ok',
  ready: !!lead.ready,
  rules: [],
  next_stage: STAGES[STAGES.indexOf(lead.st) + 1] || null,
  previous_stage: STAGES[STAGES.indexOf(lead.st) - 1] || null,
  can: lead.can || {verify: true, record_client_signature: true, tdpl_sign: true, setup: true, change_owner: true, is_owner: false, edit: true, move_back: lead.st !== 'acc' && lead.st !== 'leads', mark_lost: true},
});

/** The phone's own today, as the app works it out. */
const now = new Date();
const TODAY = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

/** The DOS as the server sends it: a few eDOS entries and the labs that process them. */
const DOS_LABS = [
  {code: 'Begumpet', name: 'Hyderabad NRL (Begumpet)', count: 4},
  {code: 'Bangalore', name: 'Bengaluru Lab', count: 2},
];
const dosItem = (code: string, name: string, type: string, department: string, method: string, sample: string, tat: string, days: number | null, mrp: number | null, l2l: number | null, labs: string[]) =>
  ({code, name, type, department, method, sample_type: sample, tat, tat_days: days, mrp, l2l, labs});
const DOS = [
  dosItem('BC101', 'Glucose, Fasting', 'Test', 'Biochemistry', 'Hexokinase', 'Plasma, fluoride', 'Same day, by 9 PM', 0, 120, 60, ['Begumpet', 'Bangalore']),
  dosItem('BC105', 'HbA1c', 'Test', 'Biochemistry', 'HPLC', 'Whole blood, EDTA', 'Next day, by 9 PM', 1, 550, 330, ['Begumpet', 'Bangalore']),
  dosItem('MD101', 'HBV DNA, Quantitative', 'Test', 'Molecular Diagnostics', 'Real-time PCR', 'Plasma, EDTA', 'Day 4, by 9 PM', 3, 4500, 2700, ['Begumpet']),
  dosItem('PK101', 'TrustCare Basic', 'Package', 'Package', '', '', '', null, 999, null, []),
  dosItem('PR101', 'Lipid Profile', 'Profile', 'Biochemistry', 'Enzymatic', 'Serum', 'Same day', 0, 700, 420, ['Begumpet']),
];

const ok = (data: any, more: object = {}, message = 'Loaded.') => [200, {success: true, message, data, ...more}] as [number, any];

export function installFakeServer(): FakeServer {
  const server: FakeServer = {
    calls: [],
    dosOwnLab: null,
    dosManagement: true,
    broadcastPopups: false,
    leads: (pipelineLeads as any[]).map(lead => ({...lead})),
    contacts: (sampleContacts as any[]).map(contact => ({...contact})),
    quotes: [],
    quoteChecks: {},
    tourPlans: [
      {id: 1, date: '2026-12-02', code: 'TLE078', emp: 'Javeed Syed', calls: [{no: 1, name: 'HEAD OFFICE', accountId: 10260}, {no: 2, name: 'TL HYDERABAD', accountId: null}], total: 2, ta: null, pub: false, pubAt: null},
      {id: 2, date: '2026-12-01', code: 'TLC074', emp: 'Trapti Chauhan', calls: [{no: 1, name: 'TL CHANDIGARH', accountId: 11361}], total: 3, ta: 250, pub: false, pubAt: null},
      {id: 3, date: '2026-11-20', code: 'TLE078', emp: 'Javeed Syed', calls: [{no: 1, name: 'RAHI CARE', accountId: null}], total: 1, ta: null, pub: true, pubAt: '2026-11-19T18:00:00+05:30'},
    ],
    dayVisits: [
      {id: 'T:9:1', visitId: null, ref: 'T:9:1', emp: USER.name, code: 'TLE0001', date: TODAY, client: 'SEV CLINIC', accountId: 11, src: 'plan', st: 'planned', legacy: false, time: null, purpose: null, pin: null, in: null, out: null, flags: [], repeats: 0},
      {id: 'T:9:2', visitId: null, ref: 'T:9:2', emp: USER.name, code: 'TLE0001', date: TODAY, client: 'UDUPI MARKET', accountId: null, src: 'plan', st: 'planned', legacy: false, time: null, purpose: null, pin: {la: 17.5, lo: 78.5}, in: null, out: null, flags: [], repeats: 0},
    ],
    dayHq: null,
    dcrReports: [
      {id: 71, date: '2026-11-21', emp: 'Gururaja P Devadiga', code: 'TLE0388', role: 'Territory Growth Manager', hq: 'Ex-HQ', tourPlanId: null, calls: ['SRS DIAGNOSTIC', 'B K CLINIC', 'SRS DIAGNOSTIC']},
      {id: 70, date: '2026-11-20', emp: 'Syed Arafath', code: 'TLE0390', role: 'Regional Growth Manager', hq: 'Ex-HQ', tourPlanId: null, calls: ['PUNARV HEALTH', '']},
    ],
    expenseHolds: {},
    camps: [
      {
        id: 'CR-0002', by: 'Gururaja P Devadiga', st: 'Pending', fs: null, rd: 1, type: 'paid', title: 'Thyroid screening', purpose: 'Lead generation',
        time: '8:00 am to 12:00 pm', d1: '2026-12-05', d2: '2026-12-06', org: 'Green Meadows RWA', orgt: 'Residential society (RWA)', contact: 'Sunitha Rao', phone: '9848012345',
        state: 'Telangana', area: 'Kukatpally', venue: 'Club house', addr: 'Phase 2', catch: 2000, footfall: 200, samples: 120, conv: 10, fav: 900, comp: 'Low', past: 'No', pastn: '',
        lines: [{n: 'Thyroid Profile', lp: 600, cp: 400, vol: 100}], pay: 'Participants pay at the camp (cash / UPI)',
        staff: 4, rate: 800, cons: 35, trans: 2000, coll: 1000, fee: 0, oth: 0, lab: 'Hub lab', perms: ['Venue or society permission'],
        mats: [{n: 'Gloves (box)', q: 5}, {n: 'Alcohol swabs', q: 200}], note: '',
        trail: [['28 Nov', 'Gururaja P Devadiga', 'Raised the camp request', 'Gururaja P Devadiga', '2026-11-28T10:00:00+05:30']], nt: [], chat: [],
      },
    ],
    commitments: [
      {id: 'QN-0001', v: 2, st: 'Approved', d: '2026-09-30', bs: 'Overall monthly business', basis: 'overall', mv: 60000, start: '2026-10-01', end: '2027-09-30', pc: 93,
        vd: ['track', 'In progress · on track'], ended: false, nA: 1, nBad: 0,
        lines: [{n: 'Overall business on the client code', lp: null, rp: null, cm: 60000, ck: 'val', term: 12, ex: null, end: '2027-09-30', lad: null, started: true, cA: 108000, pct: 93,
          M: [['Oct 26', 60000, 60000, 66000, 110, true, false, 110, 0], ['Nov 26', 60000, 56000, 42000, 75, false, false, 75, 9000], ['Dec 26', 60000, 0, 0, 0, false, true, 0, 0]]}]},
      {id: 'QN-0002', v: 1, st: 'Accepted', d: '2025-07-31', bs: 'Per-test volume', basis: 'test', mv: 0, start: '2025-08-01', end: '2025-10-31', pc: 73,
        vd: ['broken', 'Broken'], ended: true, nA: 2, nBad: 1,
        lines: [
          {n: 'CBC', lp: 300, rp: 240, cm: 100, ck: 'vol', term: 3, ex: null, end: '2025-10-31', lad: null, started: true, cA: 285, pct: 95, M: [['Aug 25', 100, 100, 95, 95, true, false, 95, 0]]},
          {n: 'Lipid Profile', lp: 600, rp: 450, cm: 60, ck: 'vol', term: 3, ex: null, end: '2025-10-31', lad: null, started: true, cA: 90, pct: 50, M: [['Aug 25', 60, 60, 30, 50, true, false, 50, 0]]},
        ]},
    ],
    ledger: [
      ['10 Apr 2026', 'Invoice INV-001', 30000, 0, false],
      ['25 Apr 2026', 'NEFT payment', 0, 30000, false],
      ['5 Aug 2026', 'Invoice INV-002', 20000, 0, true],
    ],
    proposalTemplates: [
      {id: 'lg-quotation', name: 'General Quotation', cat: 'Other', desc: 'From the old app', file: 'old app', by: 'Sales Pulse', on: '2026-05-24', seed: true,
        src: '# Quotation\n\nDear {{client_contact|Contact Person}},\n\n## 1. SCOPE\n\n{{scope|Scope of Service|long}}', items: [], to_fill: 1, table: null, can: {edit: false, delete: false}},
      {id: 't-items', name: 'Health Check Packages', cat: 'Packages', desc: 'Priced packages', file: 'created in Sales Pulse', by: 'Venkata Suman', on: '2026-06-01', seed: false,
        src: '# Packages for {{client_name}}\n\n{{items}}', items: [{c: 'PKG-1', n: 'Essential Health Check', d: '42 tests', qty: 50, rate: 1200, disc: 0}], to_fill: 0, table: 'items',
        can: {edit: true, delete: true}},
    ],
    proposals: [
      {id: 6, ref: 'TL-PRP-2627-0006', org: 'SEV CLINIC', tn: 'General Quotation', value: null, date: '2026-11-20', status: 'Draft', ext: false, o: 'TLE0001', on: USER.name,
        ver: 1, approval: null, log: [],
        snap: {id: 6, tid: 'lg-quotation', tname: 'General Quotation', src: '# Quotation\n\nDear {{client_contact|Contact Person}},\n\n## 1. SCOPE\n\n{{scope|Scope of Service|long}}',
          ref: 'TL-PRP-2627-0006', date: '2026-11-20', days: 30, cl: {sel: '', org: 'SEV CLINIC', att: 'Dr Rao', des: '', email: 'rao@sev.test', city: 'Udupi'}, f: {scope: 'All routine tests'},
          items: [], gst: 0, mval: '', signn: USER.name, signd: 'CMD', owner: 'TLE0001', status: 'Draft'}},
      {id: 5, ref: 'EXT-5', org: 'Acme Motors', tn: 'External proposal · acme.pdf', value: 250000, date: '2026-11-10', status: 'Sent', ext: true, o: 'TLE0777', on: 'Trapti Chauhan',
        ver: 1, approval: null, log: [], snap: null},
      // Trapti's, waiting at its first stage: the signed-in CMD may decide it.
      {id: 4, ref: 'TL-PRP-2627-0004', org: 'ZEN LABS', tn: 'Health Check Packages', value: 55200, date: '2026-11-27', status: 'In approval', ext: false, o: 'TLE0777', on: 'Trapti Chauhan',
        ver: 1, overdue: true,
        approval: {t: 'S', tier: 'Standard', why: [['S', 'Highest discount 8%'], ['L', 'Value ₹55,200']], note: 'Matching a competing quote.', val: 55200, md: 8, at: '2026-11-28T09:00:00.000Z',
          st: [
            {lv: 'area', no: 1, s: 'wait', title: 'Area Manager · Anil Area', state: '', up: false, since: '2026-11-28T09:00:00.000Z', at: null, by: null, note: '', ch: []},
            {lv: 'state', no: 2, s: 'todo', title: 'State Manager, Telangana', state: '', up: false, since: null, at: null, by: null, note: '', ch: []},
          ]},
        log: [{at: '2026-11-28T09:00:00.000Z', a: 'Submitted for approval · Standard tier', n: 'Matching a competing quote.', by: 'Trapti Chauhan', by_level: 'Territory Manager'}],
        snap: {id: 4, tid: 't-items', tname: 'Health Check Packages', src: '# Packages for {{client_name}}\n\n{{items}}', ref: 'TL-PRP-2627-0004', date: '2026-11-27', days: 30,
          cl: {sel: '', org: 'ZEN LABS', att: 'Dr Mehta', des: '', email: 'mehta@zen.test', city: 'Pune'}, f: {},
          items: [{c: 'PKG-1', n: 'Essential Health Check', d: '42 tests', qty: 50, rate: 1200, disc: 8}], gst: 0, mval: '', signn: 'Trapti Chauhan', signd: 'Territory Manager',
          owner: 'TLE0777', status: 'In approval'}},
      // Mine and approved: ready to send.
      {id: 3, ref: 'TL-PRP-2627-0003', org: 'CITY HOSPITAL', tn: 'Health Check Packages', value: 60000, date: '2026-11-25', status: 'Approved', ext: false, o: 'TLE0001', on: USER.name,
        ver: 1,
        approval: {t: 'L', tier: 'Light', why: [['L', 'No discount']], note: '', val: 60000, md: 0, at: '2026-11-25T09:00:00.000Z',
          st: [{lv: 'area', no: 1, s: 'ok', title: 'Area Manager · Anil Area', state: '', up: false, since: null, at: '2026-11-25T11:00:00.000Z', by: null, note: 'Good to go.', ch: []}]},
        log: [
          {at: '2026-11-25T09:00:00.000Z', a: 'Submitted for approval · Light tier', n: '', by: USER.name, by_level: 'CMD'},
          {at: '2026-11-25T11:00:00.000Z', a: 'Approved · Area Manager stage', n: 'Good to go.', by: 'Anil Area', by_level: 'Area Manager'},
        ],
        snap: {id: 3, tid: 't-items', tname: 'Health Check Packages', src: '# Packages for {{client_name}}\n\n{{items}}', ref: 'TL-PRP-2627-0003', date: '2026-11-25', days: 30,
          cl: {sel: '', org: 'CITY HOSPITAL', att: 'Dr Iyer', des: '', email: 'iyer@city.test', city: 'Udupi'}, f: {},
          items: [{c: 'PKG-1', n: 'Essential Health Check', d: '42 tests', qty: 50, rate: 1200, disc: 0}], gst: 0, mval: '', signn: USER.name, signd: 'CMD', owner: 'TLE0001', status: 'Approved'}},
    ],
    brochures: [
      {id: 27, title: 'Lab Franchise Brochure', desc: '', cat: 'Franchise', size: 890132, fileName: 'TrustLab Lab Franchise.pdf', date: '2026-08-13', by: 'Venkata Suman', has_file: true},
      {id: 24, title: 'Corporate Overview Brochure', desc: 'Who we are', cat: 'Corporate', size: 561792, fileName: 'TrustLab Corporate Overview.pdf', date: '2026-06-01', by: 'Venkata Suman', has_file: true},
      {id: 20, title: 'Old Leaflet', desc: '', cat: 'Other', size: 1000, fileName: 'Old-Leaflet.pdf', date: '2026-05-01', by: '', has_file: false},
    ],
    brochureUploaders: [],
    broadcastInbox: [
      {
        id: 7, box: 'inbox', thread: 71, subject: 'Price list from 1 Dec', body: 'New prices apply from Monday.', prio: 'Urgent',
        from: {name: 'Rajesh Kumar', role: 'Director'}, at: '2026-11-30T09:00:00+05:30', needs_ack: true, replies_allowed: true, replies_closed: false, file: null,
        unread: 2, read: false, acked: false, reminded: false,
        last: {text: 'Please confirm by evening.', at: '2026-11-30T09:20:00+05:30', mine: false}, last_at: '2026-11-30T09:20:00+05:30',
        can: {reply: true, ack: true},
      },
    ],
    broadcastSent: [
      {
        id: 9, box: 'sent', subject: 'Monday review', body: 'Review at 9 am sharp.', prio: 'Normal', from: {name: USER.name, role: 'CMD'},
        at: '2026-11-29T18:00:00+05:30', needs_ack: true, replies_allowed: true, replies_closed: false, file: null,
        audience: {level: 'Zone', scope: 'South'}, recipients: 3, delivered: 2, read: 1, acked: 1, unread: 1, scheduled: false, reminders: 0,
        last_at: '2026-11-30T08:10:00+05:30', can: {close: true, remind: true, remove: true},
      },
    ],
    broadcastRecipients: [
      {thread: 91, name: 'Gururaja P Devadiga', code: 'TLE0388', role: 'Territory Growth Manager', has_login: true, delivered: true, read: true, acked: true, reminded: false, read_at: '2026-11-29T18:05:00+05:30', acked_at: '2026-11-29T18:06:00+05:30', unread: 1, last: {text: 'Will be there.', at: '2026-11-30T08:10:00+05:30', mine: false}},
      {thread: 92, name: 'Trapti Chauhan', code: 'TLC074', role: 'Area Growth Manager', has_login: true, delivered: true, read: false, acked: false, reminded: false, read_at: null, acked_at: null, unread: 0, last: null},
      {thread: 93, name: 'Syed Arafath', code: 'TLE0390', role: 'Regional Growth Manager', has_login: false, delivered: false, read: false, acked: false, reminded: false, read_at: null, acked_at: null, unread: 0, last: null},
    ],
    chats: {
      71: {
        head: {
          thread: 71, side: 'sales', broadcast_status: 'delivered', peer: {name: 'Rajesh Kumar', role: 'Director', code: 'TLE0002'}, acked: false, acked_at: null,
          broadcast: {id: 7, subject: 'Price list from 1 Dec', body: 'New prices apply from Monday.', prio: 'Urgent', from: {name: 'Rajesh Kumar', role: 'Director'}, at: '2026-11-30T09:00:00+05:30', needs_ack: true, replies_allowed: true, replies_closed: false, file: null, audience: {level: 'Country', scope: 'All India'}},
          can: {reply: true, ack: true, close: false},
        },
        messages: [
          {id: 502, mine: false, from: 'Rajesh Kumar', text: 'Please confirm by evening.', at: '2026-11-30T09:20:00+05:30', status: 'delivered', file: null, client_id: null},
          {id: 501, mine: true, from: USER.name, text: 'Does it apply to camps?', at: '2026-11-30T09:10:00+05:30', status: 'seen', file: null, client_id: 'c-501'},
        ],
      },
    },
    notifications: [
      {id: 3, kind: 'pricing', title: 'Special pricing request QV2-0006', body: 'SEV CLINIC — QV2-0006 approved', route: 'Pricing', ref: 'QV2-0006', from: 'Trapti Chauhan', read: false, at: new Date().toISOString()},
      {id: 2, kind: 'camp', title: 'Camp request from Gururaja P Devadiga', body: 'CR-0009 · Diabetes camp — sent for approval', route: 'Camps', ref: 'CR-0009', from: 'Gururaja P Devadiga', read: false, at: '2026-11-20T09:30:00+05:30'},
      {id: 1, kind: 'test', title: 'Test request TPR-AB2CD', body: 'Anti-TPO Panel — Moved to Operations', route: 'TestReq', ref: 'TPR-AB2CD', from: 'Trapti Chauhan', read: true, at: '2026-11-18T16:05:00+05:30'},
    ],
    devices: [],
    upcoming: [],
    corpLeads: [
      {id: 1, name: 'Acme Motors Ltd', ind: 'Manufacturing', src: 'Referral', web: '', gst: '', addr: '', state: 'Telangana', city: 'Hyderabad', mgr: 'Unassigned',
        hc: 5000, ehc: 3200, loc: 2, arpe: 850, pkg: 'Essential', camp: 'On-site Camp', tl: 'This quarter', renew: '', inc: 'In-house', st: 'Qualified', score: 82,
        ahc: true, bud: false, dm: true, next: '', fup: '2026-12-05', notes: '', sites: [{loc: 'Pune Plant', hc: 3000, ehc: 2000, status: 'Eligible'}],
        contacts: [{name: 'Anita Rao', desig: 'HR Head', dept: 'HR', role: 'Decision maker', mobile: '9848012345', primary: true}]},
      {id: 2, name: 'Zen Pharma', ind: 'Pharma', src: 'Broker', web: '', gst: '', addr: '', state: '', city: '', mgr: 'Unassigned',
        hc: 800, ehc: 500, loc: 1, arpe: 850, pkg: 'Advanced', camp: 'On-site Camp', tl: 'Next quarter', renew: '', inc: 'In-house', st: 'New', score: 55,
        ahc: false, bud: false, dm: false, next: '', fup: '', notes: '', sites: [], contacts: []},
    ],
    partnerRequests: JSON.parse(JSON.stringify(require('../fixtures/partnering.json').rows)),
    testRequests: [
      {
        id: 'TPR-AB2CD', name: 'Anti-TPO Panel', stage: 1, status: 'live', by: 'Gururaja P Devadiga', byUserId: 7, branch: 'WARANGAL', date: '2026-11-25', moved: '2026-11-26',
        isNew: true, code: '', proc: 'in', disc: 'Immunology', meth: 'CLIA', methO: '', pos: 'Outhoused to an external referral lab', ord: 'panel',
        purpose: 'Thyroid antibody screening for referrals.', win: 'Turnaround time', d1: true, d2: true, sample: false, ret: null, rv: {}, sc: {},
        params: [{name: 'Anti-TPO', isNew: true, code: '', proc: 'in', price: 650, evid: 'ATA guideline', alone: true}],
        doctors: [{name: 'Dr. Meena Rao', spec: '', hosp: '', cust: '', orders: 120, basis: 'Past orders to us', pick: true, now: true}],
        comps: [],
      },
    ],
    overrides: {},
    offline: false,
  };

  const answer = (call: Call): [number, any] | undefined => {
    const {method, path, query, body} = call;
    const override = server.overrides[`${method} ${path}`] || server.overrides[path];
    if (override) {
      return override;
    }
    if (path === '/auth/me') {
      return ok({user: USER}, {}, 'Profile loaded.');
    }
    if (path === '/masters/dropdowns') {
      return ok({version: 'v1', lists: []});
    }
    const geo: Record<string, any[]> = {
      '/masters/geo/zones': [{code: 'SZ', name: 'South'}, {code: 'NZ', name: 'North'}],
      '/masters/geo/states': [{code: 'TG', name: 'Telangana', type: 'State', zone: 'South', is_active: true}, {code: 'KA', name: 'Karnataka', type: 'State', zone: 'South', is_active: true}],
      '/masters/geo/regions': [{code: 'TG-HYD', name: 'Hyderabad', state_code: 'TG', zone: 'South', has_lab: true}],
      '/masters/geo/areas': [{code: 'TG-HYD-A01', name: 'Hyderabad Central', state_code: 'TG', region_code: 'TG-HYD'}],
      '/masters/geo/territories': [{code: 'TG-HYD-A01-T02', name: 'Banjara Hills', state_code: 'TG', region_code: 'TG-HYD', area_code: 'TG-HYD-A01', hq_name: 'Banjara Hills PO', hq_pin: '500034', area_class: 'Metro', manager_name: null}],
    };
    if (geo[path]) {
      return ok(geo[path], {meta: {page: 1, per_page: 500, total: geo[path].length, last_page: 1, has_more: false}});
    }
    if (path === '/masters/geo/pins') {
      const rows =
        query.search === '500034' || query['filter[territory]'] === 'TG-HYD-A01-T02'
          ? [{
              id: 1, pin_code: '500034', locality: 'Banjara Hills', district: 'Hyderabad', area_class: 'Metro', zone: 'South',
              state: {code: 'TG', name: 'Telangana'}, region: {code: 'TG-HYD', name: 'Hyderabad'},
              area: {code: 'TG-HYD-A01', name: 'Hyderabad Central'}, territory: {code: 'TG-HYD-A01-T02', name: 'Banjara Hills'},
              allowed: true,
            }]
          : query.search === '560011'
          ? [{
              // A real place, but not one of this person's locations.
              id: 2, pin_code: '560011', locality: 'Jayanagar', district: 'Bengaluru', area_class: 'Metro', zone: 'South',
              state: {code: 'KA', name: 'Karnataka'}, region: {code: 'KA-BLR', name: 'Bengaluru'},
              area: {code: 'KA-BLR-A01', name: 'Bengaluru South'}, territory: {code: 'KA-BLR-T1', name: 'Jayanagar'},
              allowed: false,
            }]
          : [];
      return ok(rows, {meta: {page: 1, per_page: 5, total: rows.length, last_page: 1, has_more: false}});
    }
    // One PIN code: the Geo Master's rows, or India Post's when the master does not hold it.
    const pinCall = path.match(/^\/masters\/geo\/pin\/(\d{6})$/);
    if (pinCall) {
      const none = {code: null, name: null};
      const post = (locality: string) =>
        ({id: null, pin_code: '500099', locality, district: 'Hyderabad', area_class: null, zone: 'South', state: {code: 'TG', name: 'Telangana'}, region: none, area: none, territory: none, allowed: true, source: 'post'});
      const rows: Record<string, any[]> = {
        '500034': [{
          id: 1, pin_code: '500034', locality: 'Banjara Hills', district: 'Hyderabad', area_class: 'Metro', zone: 'South',
          state: {code: 'TG', name: 'Telangana'}, region: {code: 'TG-HYD', name: 'Hyderabad'},
          area: {code: 'TG-HYD-A01', name: 'Hyderabad Central'}, territory: {code: 'TG-HYD-A01-T02', name: 'Banjara Hills'}, allowed: true, source: 'geo',
        }],
        // A real place, but not one of this person's locations.
        '560011': [{
          id: 2, pin_code: '560011', locality: 'Jayanagar', district: 'Bengaluru', area_class: 'Metro', zone: 'South',
          state: {code: 'KA', name: 'Karnataka'}, region: {code: 'KA-BLR', name: 'Bengaluru'},
          area: {code: 'KA-BLR-A01', name: 'Bengaluru South'}, territory: {code: 'KA-BLR-T1', name: 'Jayanagar'}, allowed: false, source: 'geo',
        }],
        // Not in the Geo Master: India Post knows two post offices for it.
        '500099': [post('Chintal'), post('Jeedimetla')],
      };
      return ok(rows[pinCall[1]] || []);
    }
    // ---- Price quotes: a small stand-in for Mobile\QuoteController ----
    const quoteView = (quote: any, role = quote.role || 'raiser') => {
      const n = quote.items.length;
      const pend = quote.items.filter((l: any) => l.st === 'Pending' || l.st === 'Draft').length;
      const ct = quote.items.filter((l: any) => l.st === 'Countered').length;
      const ap = quote.items.filter((l: any) => l.st === 'Approved' || l.st === 'Accepted').length;
      return {
        ...quote,
        lines: n, appr: ap, pend: pend + ct,
        totals: {req: quote.val || 0, appr: 0, annual: 0, pend, ap, rj: n - pend - ct - ap, ct, n, disc: 0},
        checklist: [],
        role,
        position: role === 'approver' ? 'CMD' : null,
        can: {
          edit: role === 'raiser' && quote.st === 'Draft',
          submit: role === 'raiser' && quote.st === 'Draft' && n > 0,
          withdraw: role === 'raiser' && quote.st === 'Pending',
          delete: role === 'raiser' && quote.st === 'Draft',
          decide: role === 'approver' && pend > 0 && quote.st !== 'Draft',
          respond: role === 'raiser' && ct > 0,
        },
      };
    };
    if (path === '/catalogue/items') {
      const all = [
        {code: 'BC004', name: 'Vitamin D (25-Hydroxy)', kind: 'Test', department: 'Biochemistry', sample_type: 'Serum', method: 'CLIA', components: null, tat: 'Same day', mrp: 1500, listed: 300},
        {code: 'BC450', name: 'Vitamin B12', kind: 'Test', department: 'Biochemistry', sample_type: 'Serum', method: null, components: null, tat: null, mrp: 900, listed: 220},
        {code: 'PR099', name: 'CBC Profile', kind: 'Profile', department: 'Haematology', sample_type: 'Whole Blood', method: null, components: null, tat: null, mrp: 600, listed: 270},
        // eDOS lists GeneXpert MTB under a code per sample type; the grouped list (group=1) makes it one option.
        ...(query.group
          ? [{code: 'PR471', name: 'GeneXpert MTB', kind: 'Test', department: 'Molecular', sample_type: 'Sputum', method: 'CBNAAT', components: null, tat: null, mrp: 3000, listed: 1800,
              variants: [{code: 'PR471', sample_type: 'Sputum'}, {code: 'PR668', sample_type: 'Pus'}]}]
          : [{code: 'PR471', name: 'GeneXpert MTB', kind: 'Test', department: 'Molecular', sample_type: 'Sputum', method: 'CBNAAT', components: null, tat: null, mrp: 3000, listed: 1800},
             {code: 'PR668', name: 'GeneXpert MTB', kind: 'Test', department: 'Molecular', sample_type: 'Pus', method: 'CBNAAT', components: null, tat: null, mrp: 3000, listed: 1800}]),
      ];
      const search = (query.search || '').toLowerCase();
      const rows = all.filter(
        item => (item.code + ' ' + item.name).toLowerCase().includes(search) && (!query['filter[kind]'] || String(query['filter[kind]']).split(',').includes(item.kind)),
      );
      return ok(rows, {meta: {page: 1, per_page: 12, total: rows.length, last_page: 1, has_more: false}, source: 'edos'});
    }
    if (path === '/quotes/history') {
      return ok({
        code: query.code || '',
        lines: [
          {quote: 'QV2-0009', old: 0, by: 'Someone', on: '02 Dec 2026', month: '2026-12', t: 'Vitamin B12', kind: 'Test', code: 'BC450',
            lp: 220, price: 150, disc: 32, commit: {qty: 60, per: 'month'}, ex: '2027-12-02', term: 12, st: 'Approved',
            perf: {v: 'kept', ach: 95, avg: 57, cmt: 60, months: 1}},
          {quote: 'QN-0070', old: 1, by: 'Old User', on: '10 Oct 2026', month: '2026-10', t: 'HbA1c', kind: 'Test', code: '',
            lp: 330, price: 250, disc: 24, commit: null, ex: null, term: 12, st: 'Rejected', perf: null},
        ],
      });
    }
    if (path === '/quotes/customers') {
      const search = (query.search || '').toLowerCase();
      const rows = server.leads
        .filter(lead => lead.st !== 'lost' && (!search || (lead.n + lead.id + (lead.code || '')).toLowerCase().includes(search)))
        .map(lead => ({lead: lead.id, name: lead.n, code: lead.code || '', is_account: lead.st === 'acc' || lead.st === 'dor', place: lead.s || ''}));
      const perPage = Number(query.per_page || 20);
      return ok(rows.slice(0, perPage), {meta: {page: 1, per_page: perPage, total: rows.length, last_page: 1, has_more: rows.length > perPage}});
    }
    if (path === '/quotes' && method === 'GET') {
      const search = (query.search || '').toLowerCase();
      const base = server.quotes.filter(quote => !search || (quote.id + quote.cust).toLowerCase().includes(search));
      const counts: Record<string, number> = {all: base.length};
      ['Draft', 'Pending', 'Countered', 'Approved', 'Accepted', 'Partial', 'Rejected'].forEach(status => {
        counts[status] = base.filter(quote => quote.st === status).length;
      });
      const rows = base.filter(quote => !query['filter[status]'] || quote.st === query['filter[status]']);
      return ok(rows.map(quote => quoteView(quote)), {meta: {page: 1, per_page: 20, total: rows.length, last_page: 1, has_more: false}, counts});
    }
    if (path === '/quotes' && method === 'POST') {
      const lead = server.leads.find(item => item.id === body.lead);
      if (!lead) {
        return [422, {success: false, message: 'Choose one of your own leads or accounts for this quote.', code: 'validation_failed'}];
      }
      const quote = {
        id: 'QV2-' + String(server.quotes.length + 1).padStart(4, '0'), old: 0, cust: String(lead.n).toUpperCase(), code: lead.code || lead.id,
        lead: lead.id, v: 1, reqFor: 'Customer', sub: body.sub || 'Test', basis: null, mv: null, ladder: null, val: 0,
        by: USER.name, on: '28 Nov 2026', st: 'Draft', note: '', notes: {s: '', a: ''}, items: [] as any[],
        trail: [['28 Nov 2026', 'SALES', 'Quote started for ' + lead.n]],
      };
      server.quotes.unshift(quote);
      return [201, {success: true, message: 'Quote ' + quote.id + ' started.', data: quoteView(quote)}];
    }
    const quoteCheck = path.match(/^\/quotes\/([^/]+)\/check$/);
    if (quoteCheck) {
      const check = server.quoteChecks[decodeURIComponent(quoteCheck[1])];
      return check ? ok(check) : [404, {success: false, message: 'This quote no longer exists.', code: 'not_found'}];
    }
    const oneQuote = path.match(/^\/quotes\/([^/]+)(\/actions)?$/);
    if (oneQuote) {
      const quote = server.quotes.find(item => item.id === decodeURIComponent(oneQuote[1]));
      if (!quote) {
        return [404, {success: false, message: 'This quote no longer exists.', code: 'not_found'}];
      }
      if (method === 'PUT') {
        Object.assign(quote, {basis: body.basis, mv: body.mv, ladder: body.ladder, sub: body.sub || quote.sub});
        quote.notes.s = body.notes?.s || '';
        quote.items = (body.items || []).map((line: any, index: number) => ({id: index + 1, st: 'Draft', rd: 1, cp: '', ccn: '', cper: '', cterm: '', cm: '', rnote: '', ...line}));
        quote.val = quote.items.reduce((sum: number, line: any) => sum + line.rp * (line.cn || 0), 0);
        return ok(quoteView(quote), {}, 'Draft saved.');
      }
      if (method === 'DELETE') {
        server.quotes = server.quotes.filter(item => item !== quote);
        return ok(null, {}, 'Draft deleted.');
      }
      if (oneQuote[2] && method === 'POST') {
        const line = body.line ? quote.items[body.line - 1] : null;
        const messages: Record<string, string> = {submit: 'Sent for approval.', approve: 'Approved.', approve_all: 'All approved.', counter: 'Counter sent to the sales person.', reject: 'Rejected.', accept: 'Counter accepted.', withdraw: 'Withdrawn. You can edit it now.', decline: 'Counter declined.', counter_back: 'Sent back to the approver.', note: 'Note saved.'};
        if (body.action === 'submit') {
          quote.items.forEach((item: any) => (item.st = 'Pending'));
        } else if (body.action === 'withdraw') {
          quote.items.forEach((item: any) => (item.st = 'Draft'));
        } else if (body.action === 'approve') {
          line.st = 'Approved';
        } else if (body.action === 'approve_all') {
          quote.items.forEach((item: any) => item.st === 'Pending' && (item.st = 'Approved'));
        } else if (body.action === 'counter') {
          Object.assign(line, {st: 'Countered', cp: body.cp});
        } else if (body.action === 'reject') {
          Object.assign(line, {st: 'Rejected', rnote: body.rnote});
        } else if (body.action === 'accept') {
          Object.assign(line, {st: 'Accepted', rp: line.cp});
        } else if (body.action === 'note') {
          quote.notes.a = body.text;
        }
        const statuses = quote.items.map((item: any) => item.st);
        quote.st = !statuses.length || statuses.every((st: string) => st === 'Draft') ? 'Draft'
          : statuses.some((st: string) => st === 'Pending') ? 'Pending'
          : statuses.includes('Countered') ? 'Countered'
          : statuses.includes('Accepted') ? 'Accepted' : statuses.every((st: string) => st === 'Rejected') ? 'Rejected' : 'Approved';
        quote.trail.push(['28 Nov 2026', quote.role === 'approver' ? 'APPROVER' : 'SALES', messages[body.action]]);
        return ok(quoteView(quote), {}, messages[body.action] || 'Saved.');
      }
      return ok(quoteView(quote));
    }
    if (path === '/contacts' && method === 'GET') {
      const search = (query.search || '').toLowerCase();
      const missing: Record<string, string> = {phone: 'ph', department: 'dep', designation: 'des'};
      const base = server.contacts.filter(
        contact =>
          (!search || (contact.name + contact.biz).toLowerCase().includes(search)) &&
          (!query['filter[department]'] || contact.dep === query['filter[department]']),
      );
      const matches = base.filter(contact => !query['filter[missing]'] || !contact[missing[query['filter[missing]']]]);
      const perPage = Number(query.per_page || 20);
      const page = Number(query.page || 1);
      const lastPage = Math.max(1, Math.ceil(matches.length / perPage));
      return ok(matches.slice((page - 1) * perPage, page * perPage), {
        meta: {page, per_page: perPage, total: matches.length, last_page: lastPage, has_more: page < lastPage},
        counts: {
          all: base.length,
          with_phone: base.filter(contact => contact.ph).length,
          nophone: base.filter(contact => !contact.ph).length,
          nodep: base.filter(contact => !contact.dep).length,
          nodes: base.filter(contact => !contact.des).length,
        },
      });
    }
    if (path === '/contacts' && method === 'POST') {
      const contact = {auth: 'N/A', type: 'Lead', primary: false, accountId: null, dep: '', des: '', ph: '', sal: '', ...body, id: 9001, biz: String(body.biz).toUpperCase()};
      server.contacts.unshift(contact);
      return [201, {success: true, message: 'Contact saved.', data: contact}];
    }
    const oneContact = path.match(/^\/contacts\/(\d+)$/);
    if (oneContact && method === 'PUT') {
      const contact = server.contacts.find(item => item.id === Number(oneContact[1]));
      Object.assign(contact, body);
      return ok(contact, {}, 'Contact saved.');
    }
    if (path === '/leads/attention') {
      return ok({stalled: 3, next_action_overdue: 1, first_sample_overdue: 0, review_due: 2, quiet: 0, dormant_days: 45});
    }
    if (path === '/leads/options') {
      return ok({
        types: ['Clinic', 'Hospital', 'Corporate'],
        legal_types: ['Proprietorship', 'Private Limited'],
        salutations: ['Mr.', 'Dr.'],
        authorities: ['Decision Maker', 'N/A'],
        departments: ['Clinical', 'Laboratory'],
        states: ['Karnataka', 'Telangana'],
        owners: [USER.name, 'Gururaja P Devadiga'],
        sources: ['Field visit', 'Referral'],
        payment_options: [{code: 'CA', name: 'Cash'}, {code: 'PP', name: 'Prepaid'}, {code: 'CR', name: 'Postpaid'}],
        lost_reasons: ['Price too high', 'Chose a competitor', 'Other'],
        checkers: [USER.name, 'Trapti Chauhan', 'Anil Area'],
        doc_max_mb: {ce: 5, pan: 2, id: 2, gst: 5, chq: 2, oth: 10},
        can_pick_owner: true,
        me: USER.name,
      });
    }

    // --- Account tabs: Sales and Ledger ------------------------------------------------------------
    const figures = path.match(/^\/leads\/([A-Za-z0-9_-]+)\/(sales|ledger|commitments|prices)$/);
    if (figures && method === 'GET') {
      if (figures[2] === 'prices') {
        const book = [
          {c: 'TLHA001', n: 'CBC', kind: 'Test', d: 'HAE', dn: 'Haematology', m: 'Cell counter', s: 'EDTA whole blood', p: 300, open: 280, rev: [{d: '2024-01-01', from: 280, to: 300}],
            sp: {cur: 240, d: '2026-10-15', q: 'QN-0011 v2', ev: [{d: '2026-08-01', from: 300, to: 260}, {d: '2026-10-15', from: 260, to: 240}]}},
          {c: 'TLBC001', n: 'Vitamin D', kind: 'Test', d: 'BIO', dn: 'Biochemistry', m: 'CLIA', s: 'Serum', p: 1400, open: 1400, rev: [], sp: null},
          {c: 'TLHA002', n: 'ESR', kind: 'Test', d: 'HAE', dn: 'Haematology', m: '', s: 'EDTA whole blood', p: null, open: null, rev: [], sp: null},
        ];
        const needle = (query.search || '').toLowerCase();
        const show = query['filter[show]'];
        const rows = book.filter(row => (!needle || (row.n + row.c + row.m).toLowerCase().includes(needle)) && (!query['filter[department]'] || row.d === query['filter[department]'])
          && (show !== 'sp' || row.sp) && (show !== 'l2' || !row.sp));
        const perPage = +query.per_page || 20;
        return ok(rows.slice((+query.page - 1) * perPage, +query.page * perPage), {
          meta: {page: +query.page, per_page: perPage, total: rows.length, last_page: Math.max(1, Math.ceil(rows.length / perPage)), has_more: false},
          stats: {tests: 1468, specials: 1, revised: 0, average_discount: '20%', parked: {id: 'QN-0011', v: 2}, from: '2021-11-28'},
          options: {departments: [{code: 'BIO', name: 'Biochemistry'}, {code: 'HAE', name: 'Haematology'}], samples: ['EDTA whole blood', 'Serum']},
        });
      }
      if (figures[2] === 'commitments') {
        return ok({today: '2026-11-28', current_fy: 2026, quotes: server.commitments, has_billing: true});
      }
      const fy = +query.fy;
      const thisYear = fy === 2026;
      if (figures[2] === 'sales') {
        const names = ['Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar'];
        const months = names.map((k, i) => ({k, y: i < 9 ? fy : fy + 1, key: `${i < 9 ? fy : fy + 1}-${String(((i + 3) % 12) + 1).padStart(2, '0')}`, v: thisYear && i === 0 ? 40000 : thisYear && i === 7 ? 60000 : 0, future: thisYear && i > 7}));
        return ok({
          fy, current_fy: 2026, total: thisYear ? 100000 : 0, billing_months: thisYear ? 2 : 0, average: thisYear ? 50000 : 0, this_month: thisYear ? 60000 : null, best: null, months,
          tests: thisYear ? [{n: 'CBC', v: 70000, c: 160, share: 70}, {n: 'Lipid Profile', v: 30000, c: 50, share: 30}] : [], has_data: true,
        });
      }
      let balance = 0;
      const all = (thisYear ? server.ledger : []).map(([d, doc, dr, cr, unpaid], id) => ({id: id + 1, d, doc, dr, cr, bal: (balance += dr - cr), unpaid})).reverse();
      const show = +query.per_page || 50;
      return ok({
        fy, current_fy: 2026, pay: 'PP', credit_limit: 100000, invoiced: all.reduce((sum, r) => sum + r.dr, 0), received: all.reduce((sum, r) => sum + r.cr, 0),
        outstanding: Math.max(0, balance), overdue: thisYear ? 20000 : 0, advance: 0, ageing: [0, 0, 0, thisYear ? 20000 : 0], last: thisYear ? '25 Apr 2026' : '',
        as_of: thisYear ? '28 Nov 2026' : `31 Mar ${fy + 1}`, entries: all.length, rows: all.slice(0, show), has_data: server.ledger.length > 0,
      }, {meta: {page: 1, per_page: show, total: all.length, last_page: 1, has_more: all.length > show}});
    }
    if (path === '/leads' && method === 'GET') {
      const search = (query.search || '').toLowerCase();
      const base = server.leads.filter(
        lead =>
          (!search || (lead.n + lead.c + lead.id).toLowerCase().includes(search)) &&
          (!query['filter[type]'] || lead.t === query['filter[type]']) &&
          (!query['filter[corp]'] || lead.t === 'Corporate'),
      );
      const counts: Record<string, number> = {lost: 0};
      STAGES.forEach(stage => {
        counts[stage] = base.filter(lead => lead.st === stage).length;
      });
      // A comma list matches any of the stages, as on the server.
      const matches = base.filter(lead => !query['filter[stage]'] || query['filter[stage]'].split(',').includes(lead.st));
      const perPage = Number(query.per_page || 20);
      const page = Number(query.page || 1);
      const lastPage = Math.max(1, Math.ceil(matches.length / perPage));
      return ok(
        matches.slice((page - 1) * perPage, page * perPage).map(lead => ({
          id: lead.id, st: lead.st, since: lead.since || '', last: lead.last || '', n: lead.n, t: lead.t, s: lead.s, o: lead.o,
          c: lead.c, ph: lead.ph, city: lead.city, val: lead.val, wp: lead.wp, close: lead.close, na: lead.na || '', nd: lead.nd || '',
          health: 'ok', ready: false,
        })),
        {
          meta: {page, per_page: perPage, total: matches.length, last_page: lastPage, has_more: page < lastPage},
          counts,
          stats: {total: matches.length, valued: 2, value: 250000, weighted: 100000, stalled: 1, close_passed: 0, ready: 1},
        },
      );
    }
    if (path === '/leads' && method === 'POST') {
      const lead = {...body, id: 'LEAD-9001', st: 'leads', since: '2026-11-28', last: '2026-11-28', o: body.o || USER.name, n: String(body.n).toUpperCase()};
      server.leads.unshift(lead);
      return [201, {success: true, message: 'Lead LEAD-9001 created.', data: detail(lead)}];
    }
    const docCall = path.match(/^\/leads\/([^/]+)\/documents(?:\/([a-z]+))?(\/link)?$/);
    if (docCall) {
      const lead = server.leads.find(item => item.id === decodeURIComponent(docCall[1]));
      lead.docs = lead.docs || {};
      if (method === 'POST') {
        lead.docs[body.key] = {name: 'pan-card.pdf', size: 122880, ref: 7, mark: 1};
        return [201, {success: true, message: 'Business PAN Card attached.', data: {docs: lead.docs}}];
      }
      if (method === 'DELETE') {
        delete lead.docs[docCall[2]];
        return ok({docs: lead.docs}, {}, 'Business PAN Card removed.');
      }
      return ok({url: 'http://server.test/files/lead-documents/7?signature=abc', name: 'pan-card.pdf', expires_in: 600}, {}, 'Ready.');
    }
    // The contract's e-signature steps: the server emails the link and, on "send", moves the lead.
    const signing = path.match(/^\/leads\/([^/]+)\/contract\/(send|resend|tdpl-send)$/);
    if (signing && method === 'POST') {
      const lead = server.leads.find(item => item.id === decodeURIComponent(signing[1]));
      if (!lead) {
        return [404, {success: false, message: 'This lead no longer exists.', code: 'not_found'}];
      }
      if (signing[2] !== 'tdpl-send' && !lead.em) {
        return [422, {success: false, message: 'This lead has no email address. Add it with Edit lead, then send again.', code: 'not_ready'}];
      }
      if (signing[2] === 'send') {
        Object.assign(lead, {st: 'cli', sent: '2026-11-28', es: {to: lead.em, at: '2026-11-28 10:00', st: 'pending', signed: null}});
        lead.can = {...(lead.can || {}), send_contract: false, resend_contract: true};
        return ok(detail(lead), {}, 'Contract emailed to ' + lead.em + ' for e-signature.');
      }
      if (signing[2] === 'resend') {
        lead.es = {to: lead.em, at: '2026-11-28 11:30', st: 'pending', signed: null};
        return ok(detail(lead), {}, 'Signing link resent to ' + lead.em + '.');
      }
      lead.es1 = {name: 'Venkata Suman', to: 'cmd@example.test', at: '2026-11-28 12:00', st: 'pending', signed: null};
      return ok(detail(lead), {}, 'TDPL signing link emailed to cmd@example.test.');
    }
    const one = path.match(/^\/leads\/([^/]+)$/);
    if (one) {
      const lead = server.leads.find(item => item.id === decodeURIComponent(one[1]));
      if (!lead) {
        return [404, {success: false, message: 'This lead no longer exists.', code: 'not_found'}];
      }
      if (method === 'PATCH') {
        Object.assign(lead, body.patch);
        if (body.log) {
          lead.log = [...(lead.log || []), [body.log, '2026-11-28']];
        }
        return ok(detail(lead), {}, body.patch.st ? 'Moved to the next stage.' : 'Saved.');
      }
      return ok(detail(lead));
    }
    // --- Tour plan ---------------------------------------------------------------------------
    const planOut = (plan: any) => ({
      ...plan,
      can: plan.can || {edit: true, delete: true, publish: !plan.pub, reopen: plan.pub},
    });
    const attention = (plan: any) => plan.total === 0 || plan.total > plan.calls.length;
    const tourView = () => {
      const needle = (query.search || '').toLowerCase();
      return server.tourPlans.filter(
        plan =>
          (!needle || (plan.emp + ' ' + plan.calls.map((c: any) => c.name).join(' ')).toLowerCase().includes(needle)) &&
          (!query['filter[employee]'] || plan.code === query['filter[employee]'] || plan.emp === query['filter[employee]']) &&
          (!query['filter[from]'] || plan.date >= query['filter[from]']) &&
          (!query['filter[to]'] || plan.date <= query['filter[to]']),
      );
    };
    if (path === '/tour-plans/people') {
      return ok([
        {code: 'TLE0001', name: USER.name, role: 'CMD'},
        {code: 'TLE078', name: 'Javeed Syed', role: 'Area Growth Manager'},
        {code: 'TLC074', name: 'Trapti Chauhan', role: 'Territory Growth Manager'},
      ]);
    }
    if (path === '/tour-plans/customers') {
      const needle = (query.search || '').toLowerCase();
      const rows = [
        {id: 501, lead: 'LEAD-501', name: 'APOLLO CLINIC', is_account: true, place: 'Hyderabad, Telangana'},
        {id: 502, lead: 'LEAD-502', name: 'SEV CLINIC', is_account: false, place: 'Udupi, Karnataka'},
      ].filter(row => row.name.toLowerCase().includes(needle));
      return ok(rows, {meta: {page: 1, per_page: 6, total: rows.length, last_page: 1, has_more: false}});
    }
    if (path === '/tour-plans' && method === 'GET') {
      const view = tourView();
      const rows = view.filter(plan => !query['filter[attention]'] || attention(plan));
      const perPage = Number(query.per_page || 20);
      const page = Number(query.page || 1);
      const slice = rows.slice((page - 1) * perPage, page * perPage);
      return ok(slice.map(planOut), {
        meta: {page, per_page: perPage, total: rows.length, last_page: Math.max(1, Math.ceil(rows.length / perPage)), has_more: page * perPage < rows.length},
        stats: {
          plans: view.length,
          unpublished: view.filter(plan => !plan.pub).length,
          calls: view.reduce((sum, plan) => sum + plan.total, 0),
          employees: new Set(view.map(plan => plan.emp)).size,
          attention: view.filter(attention).length,
          attention_unpublished: view.filter(plan => attention(plan) && !plan.pub).length,
        },
      });
    }
    if (path === '/tour-plans' && method === 'POST') {
      const emp = body.emp || USER.name;
      if (server.tourPlans.some(plan => plan.emp === emp && plan.date === body.date)) {
        return [409, {success: false, message: emp + ' already has a plan on this day. Edit that one instead.', code: 'plan_exists'}];
      }
      const plan = {
        id: Math.max(0, ...server.tourPlans.map(one => one.id)) + 1,
        date: body.date,
        code: body.code ?? USER.employee_code,
        emp,
        calls: body.calls.map((call: any, i: number) => ({no: i + 1, name: call.name, accountId: call.accountId ?? null})),
        total: body.calls.length,
        ta: body.ta ?? null,
        pub: false,
        pubAt: null,
      };
      server.tourPlans.push(plan);
      return [201, {success: true, message: 'Plan created.', data: planOut(plan)}];
    }
    if (path === '/tour-plans/publish' && method === 'POST') {
      const due = tourView().filter(plan => !plan.pub && (!query['filter[attention]'] || attention(plan)));
      due.forEach(plan => {
        plan.pub = true;
      });
      return ok({published: due.length, ids: due.map(plan => plan.id)}, {}, due.length + ' plan' + (due.length > 1 ? 's' : '') + ' published to DCR.');
    }
    const onePlan = path.match(/^\/tour-plans\/(\d+)(\/reopen)?$/);
    if (onePlan) {
      const plan = server.tourPlans.find(one => one.id === Number(onePlan[1]));
      if (!plan) {
        return [404, {success: false, message: 'This plan no longer exists.', code: 'not_found'}];
      }
      if (onePlan[2]) {
        plan.pub = false;
        return ok(planOut(plan), {}, 'Plan reopened.');
      }
      if (method === 'DELETE') {
        server.tourPlans = server.tourPlans.filter(one => one !== plan);
        return ok(null, {}, 'Plan deleted.');
      }
      Object.assign(plan, {
        date: body.date,
        calls: body.calls.map((call: any, i: number) => ({no: i + 1, name: call.name, accountId: call.accountId ?? null})),
        total: body.calls.length,
        ta: body.ta ?? null,
        ...(body.emp ? {emp: body.emp, code: body.code ?? null} : {}),
      });
      return ok(planOut(plan), {}, 'Plan updated.');
    }
    // --- DCR: the day and its history -----------------------------------------------------------
    const oldVisit = (report: any, name: string, n: number) => ({
      id: 'V-' + report.id + n, visitId: report.id * 10 + n, reportId: report.id, n, emp: report.emp, code: report.code, date: report.date,
      client: name, accountId: null, src: 'plan', st: 'done', legacy: true, time: null, doctor: 'Dr Rao', meeting: true, followUp: false, note: 'discuss with lab owner',
      in: {t: '09:0' + n, la: 12.87 + n / 1000, lo: 77.65, acc: null, mock: false, addr: 'Bengaluru, Karnataka', photo: 'http://test.local/photo-' + n + '.jpg', dist: null, range: null, reason: null},
      out: null, flags: [], repeats: 0,
    });
    const withVisits = (report: any) => ({...report, visits: report.calls.map((name: string, i: number) => oldVisit(report, name, i + 1))});
    if (path === '/dcr/options') {
      return ok({
        purposes: ['New business / first introduction', 'Price negotiation', 'Payment collection'],
        asked_by: ['My own plan', 'Client asked for it'],
        roles: ['Owner / doctor', 'Front desk / staff', 'No one'],
        outcomes: ['Met the decision-maker', 'Person not available'],
        results: ['New business agreed', 'Information shared only', 'No result'],
        gave: ['Nothing', 'Gift, meal or hospitality', 'Other'],
        no_result: ['Information shared only', 'No result'],
        gave_needs_detail: ['Gift, meal or hospitality', 'Other'],
        hq_types: ['HQ', 'Ex-HQ'],
        rules: {range: 150, outRange: 200, weakGps: 100, shortMin: 5, repeatDays: 30},
      });
    }
    if (path === '/reports/filters') {
      return ok({
        customers: [{value: 'C1', label: 'SEV CLINIC', note: 'C1 · ₹1.0 L'}],
        managers: [{value: 'Ravi Kumar', label: 'Ravi Kumar', note: '₹1.5 L'}],
        labs: [{value: 'Begumpet', label: 'Begumpet', note: '₹2.2 L'}],
        states: [{value: 'Telangana', label: 'Telangana', note: '₹2.2 L'}],
        regions: [{value: 'R1', label: 'Hyderabad', state: 'Telangana', note: '₹2.2 L'}],
      });
    }
    if (path.startsWith('/reports/hub/')) {
      return ok({
        period: query.period || 'month', range: {from: '2026-01', to: '2026-12', label: 'Jan 2026 – Dec 2026', months: 12},
        counts: {lead: 12, opportunity: 5, negotiation: 3, signoff: 1, contract_verify: 0, client_approval: 0, approval: 1, setup: 0, won: 4},
        outcomes: {won: 4, open: 22, lost: 2},
        kpi: {total: 28, won: 4, lost: 2, open_pipeline: 22, win_rate: 66.7, conversion_pct: 14.3, pipeline_value: 850000, window_leads: 20, window_won: 3, window_rate: 15},
        series: [{key: '2026-12', label: 'Dec 2026', leads: 6, accounts: 1, cohort_won: 1, rate: 16.7}],
        locations: [{state: 'Telangana', leads: 20, accounts: 3, lost: 1, rate: 15}],
        segments: [{name: 'Hospital', count: 3}],
      });
    }
    if (path === '/reports/links' && method === 'POST') {
      return ok({
        records_url: 'https://example.test/api/mobile/v1/reports/records.csv?signature=abc',
        print_url: 'https://example.test/api/mobile/v1/reports/print?signature=abc',
        expires_at: '2026-12-15T11:15:00+05:30',
      });
    }
    if (path === '/reports') {
      const v = (key: string, label: string, value: string, tag: string) => ({
        key, label, value, tag, note: label + ' note.',
        rows: [{label: 'Target', value: '–'}, {label: 'MoM', value: '▲ 2.2%'}, {label: 'YoY', value: '▼ 5.1%'}],
      });
      return ok({
        period: {key: query.period || 'month', label: 'This month', from: '2026-12-01', to: '2026-12-15', heading: 'DECEMBER 2026 TO DATE'},
        camps: query.camps || 'in', scope: 'company', owner: null, empty: false, cached: false,
        vitals: [
          v('revenue', 'Net revenue', '₹2.2 L', 'NO TARGET SET'), v('b2c', 'B2C revenue mix', '31.8%', 'BELOW LEADERS'),
          v('recurring', 'Recurring revenue', '₹1.9 L', 'STICKY BASE'), v('runrate', 'Revenue / working day', '₹22,000', 'RUN-RATE'),
          v('new', 'New-client revenue', '₹30,000', 'WON THIS PERIOD'),
        ],
        basket: [
          v('arpp', 'ARPP · avg rev / patient', '₹612', 'DILUTING'), v('arpt', 'ARPT · avg rev / test', '₹380', 'DILUTING'),
          v('tpr', 'Tests per registration', '1.61', 'CONTRACTING'), v('rpp', 'Registrations per patient', '1.04', 'RETURNING PATIENTS'),
          v('rpv', 'Revenue per registration', '₹598', 'TICKET SIZE'),
        ],
        coverage: {from: '2025-02-01', to: '2026-12-10', lines: 298579, months: 23, line: 'Sales files cover Feb 2025 — 10 Dec 2026 · 2,98,579 billed lines across 23 months'},
      });
    }
    if (path === '/home/performance') {
      // Ravi's team: 2.2L billed of a 12L target, billing loaded to day 10 of 31.
      return ok({
        month: '2026-12', month_name: 'December', today: '2026-12-15', days_in_month: 31,
        as_of: '2026-12-10', days_gone: 10, days_left: 21, scope: 'team',
        target: 1200000, achieved: 220000, pct: 0.1833, pace: 0.3226,
        avg: 22000, landing: 682000, need: 46666.67, default_target: 500000, loaded: true,
        people: [
          {id: 1, name: 'Ravi Kumar', me: true, target: 600000, default_target: false, achieved: 150000, pct: 0.25},
          {id: 3, name: 'Suresh Babu', me: false, target: 200000, default_target: false, achieved: 30000, pct: 0.15},
          {id: 2, name: 'Anita Rao', me: false, target: 500000, default_target: true, achieved: 40000, pct: 0.08},
        ],
      });
    }
    if (path === '/dcr/day') {
      const mine = !query.employee;
      return ok({
        date: TODAY, today: TODAY, person: {code: mine ? 'TLE0001' : query.employee, name: mine ? USER.name : 'Javeed Syed'},
        hq: server.dayHq, joint: false, can_file: true, report_id: null, tour_plan: {id: 9, published: true},
        visits: mine && (!query.date || query.date === TODAY) ? server.dayVisits : [], upcoming: server.upcoming, can: {act: mine && (!query.date || query.date === TODAY)},
      });
    }
    if (path === '/dcr/places') {
      const needle = (query.search || '').toLowerCase();
      return ok([
        {name: 'Udupi Bus Stand, Udupi, Karnataka', la: 13.34, lo: 74.74},
        {name: 'Manipal, Udupi, Karnataka', la: 13.35, lo: 74.78},
      ].filter(place => place.name.toLowerCase().includes(needle.split(',')[0])));
    }
    if (path === '/dcr/route') {
      return ok({km: 4.62, mins: 72, estimated: false});
    }
    if (path === '/dcr/members') {
      return ok([{name: 'Javeed Syed', code: 'TLE078', role: 'Area Growth Manager'}, {name: 'Trapti Chauhan', code: 'TLC074', role: 'TGM'}]);
    }
    if (path === '/dcr/calls' && method === 'POST') {
      const made = body.calls.map((call: any, i: number) => ({
        id: 'V-' + (600 + i), visitId: 600 + i, ref: 'V:' + (600 + i), reportId: 80, n: call.n || server.dayVisits.length + i + 1, emp: USER.name, code: 'TLE0001', date: body.date,
        client: call.client, accountId: call.accountId ?? null, src: 'dcr', st: 'planned', legacy: false, time: call.time || null, doctor: call.doctor || null,
        from: call.from || null, to: call.to || null, km: call.km ?? null, travelMin: call.mins ?? null, member: call.member || null, pin: null, in: null, out: null, flags: [], repeats: 0,
      }));
      if (body.date === TODAY) {
        server.dayVisits.push(...made);
      }
      return [201, {success: true, message: 'DCR created successfully!', data: made}];
    }
    if (path === '/dcr/quality') {
      return ok({n: 0, avg: 0, dm: 0, res: 0, own: 0, rep: 0, flag: 0, byP: [], days: 30});
    }
    if (path === '/dcr/address') {
      return ok({addr: 'MG Road, Udupi, Karnataka'});
    }
    if (path === '/dcr/planned' && method === 'POST') {
      const ref = 'P:' + (server.dayVisits.length + 1);
      server.dayVisits.push({id: ref, visitId: null, ref, emp: USER.name, code: 'TLE0001', date: TODAY, client: String(body.client).toUpperCase(), accountId: null, src: 'unplanned', st: 'planned', legacy: false, time: null, purpose: null, pin: null, in: null, out: null, flags: [], repeats: 0});
      return [201, {success: true, message: 'Added to today.', data: {ref}}];
    }
    const plannedCall = path.match(/^\/dcr\/planned\/(\d+)$/);
    if (plannedCall && method === 'DELETE') {
      server.dayVisits = server.dayVisits.filter(visit => visit.ref !== 'P:' + plannedCall[1]);
      return ok(null, {}, 'Removed.');
    }
    if (path === '/dcr/check-in') {
      const at = server.dayVisits.findIndex(visit => visit.ref && visit.st === 'planned');
      const visit = {...server.dayVisits[at], id: 'V-501', visitId: 501, st: 'in',
        in: {t: '10:00', la: 17.4435, lo: 78.461, acc: 18, mock: false, addr: 'MG Road, Udupi, Karnataka', photo: 'http://test.local/selfie.jpg', dist: null, range: 'ref', reason: null}};
      server.dayVisits[at] = visit;
      server.dayHq = server.dayHq || 'HQ';
      return [201, {success: true, message: 'Checked in at ' + visit.client + ' · 10:00 AM', data: visit}];
    }
    const visitCall = path.match(/^\/dcr\/visits\/(\d+)\/(check-out|report|repeats)$/);
    if (visitCall) {
      const at = server.dayVisits.findIndex(visit => visit.visitId === Number(visitCall[1]));
      if (visitCall[2] === 'repeats') {
        return ok({count: 0, dates: []});
      }
      if (visitCall[2] === 'check-out') {
        // The check-out form closes the visit in one step.
        server.dayVisits[at] = {
          ...server.dayVisits[at], st: 'done', out: {t: '10:25', la: body.la ?? null, lo: body.lo ?? null, acc: body.acc ?? null, moved: 4, mins: 25},
          meetingDone: body.meeting, nextDate: body.followUp, tasks: body.tasks, note: body.notes,
        };
        return ok(server.dayVisits[at], {}, 'Check-out submitted successfully!');
      }
      server.dayVisits[at] = {...server.dayVisits[at], ...body, st: 'done'};
      return ok(server.dayVisits[at], {}, 'Visit saved.');
    }
    if (path === '/dcr/reports') {
      const needle = (query.search || '').toLowerCase();
      const look = (report: any) => report.calls.some((call: string) => !call) || new Set(report.calls).size < report.calls.length;
      const view = server.dcrReports.filter(
        report =>
          (!needle || (report.emp + ' ' + report.calls.join(' ')).toLowerCase().includes(needle)) &&
          (!query['filter[from]'] || report.date >= query['filter[from]']) &&
          (!query['filter[day]'] || report.date === query['filter[day]']),
      );
      const rows = view.filter(report => !query['filter[look]'] || look(report));
      return ok(query.include === 'visits' ? rows.map(withVisits) : rows, {
        meta: {page: 1, per_page: 20, total: rows.length, last_page: 1, has_more: false},
        stats: {
          reports: view.length, employees: new Set(view.map(report => report.emp)).size,
          calls: view.reduce((sum, report) => sum + report.calls.filter(Boolean).length, 0),
          busiest: Math.max(0, ...view.map(report => report.calls.filter(Boolean).length)),
          look: view.filter(look).length, checkins: view.reduce((sum, report) => sum + report.calls.length, 0),
          photos: view.reduce((sum, report) => sum + report.calls.length, 0), duplicates: 0,
        },
      });
    }
    const oneReport = path.match(/^\/dcr\/reports\/(\d+)$/);
    if (oneReport) {
      const report = server.dcrReports.find(one => one.id === Number(oneReport[1]));
      return report ? ok(withVisits(report)) : [404, {success: false, message: 'This report no longer exists.', code: 'not_found'}];
    }
    if (path === '/dcr/clients') {
      const rows = [{n: 'SRS DIAGNOSTIC', accountId: 5, st: 'My Accounts', since: '2026-11-17', total: 2, last: '2026-11-21', b: 0, a: 2}];
      return ok(rows, {meta: {page: 1, per_page: 20, total: 1, last_page: 1, has_more: false}});
    }
    if (path === '/dcr/days') {
      return ok({month: query.month, days: Object.fromEntries(server.dcrReports.map(report => [report.date, 1]))});
    }
    // --- Expenses --------------------------------------------------------------------------------
    const expenseRows = () =>
      [
        {name: 'Gururaja P Devadiga', code: 'TLE0388', des: 'Territory Growth Manager', days: 2, paid: 2, hq: 1, ex: 1, calls: 14, avg: 7, full: 1, earned: 437.5,
          dd: [{date: '2026-11-20', d: 20, dow: 5, hq: true, calls: 8, earn: 250}, {date: '2026-11-21', d: 21, dow: 6, hq: false, calls: 6, earn: 187.5}]},
        {name: 'Javeed Syed', code: 'TLE078', des: 'Area Growth Manager', days: 1, paid: 0, hq: 0, ex: 1, calls: 3, avg: 3, full: 0, earned: 0,
          dd: [{date: '2026-11-20', d: 20, dow: 5, hq: false, calls: 3, earn: 0}]},
      ].map(row => ({...row, hold: !!server.expenseHolds[row.code], status: server.expenseHolds[row.code] ? 'On hold' : 'Pending', paidOn: null}));
    if (path === '/expenses' && method === 'GET') {
      const rows = expenseRows().filter(row => !query['filter[employee]'] || row.code === query['filter[employee]']);
      const held = rows.filter(row => row.hold);
      const sum = (key: string) => rows.reduce((total, row: any) => total + row[key], 0);
      return ok(rows, {
        meta: {page: 1, per_page: 100, total: rows.length, last_page: 1, has_more: false},
        totals: {employees: rows.length, days: sum('days'), paid_days: sum('paid'), calls: sum('calls'), avg: 5.7, full: sum('full'), earned: sum('earned'),
          held: held.length, held_amount: held.reduce((total, row) => total + row.earned, 0), paid: 0},
        month: query.month || '2026-11',
        months: [{key: '2026-11', label: 'November 2026'}, {key: '2026-10', label: 'October 2026'}],
        policy: {code: 'TDPL/HR/POL-026', daily_rate: 250, full_day_calls: 8, slabs: [
          {range: '0–3 calls', from: 0, share: 0, rule: 'Not eligible'}, {range: '4–5 calls', from: 4, share: 50, rule: '50% of daily rate'},
          {range: '6–7 calls', from: 6, share: 75, rule: '75% of daily rate'}, {range: '8+ calls', from: 8, share: 100, rule: '100% of daily rate'}]},
        can: {hold: USER.role === 'mgmt'},
      });
    }
    if (path === '/expenses/person') {
      const row = expenseRows().find(one => one.code === query.employee);
      return row
        ? ok({...row, dd: row.dd.map(day => ({...day, list: Array.from({length: day.calls}, (_, i) => ({biz: 'CLINIC ' + (i + 1), from: 'Udupi', to: 'Manipal', addr: 'MG Road', doctor: i ? '' : 'Rao', pl: 540, inn: 545 + i * 30}))}))})
        : [404, {success: false, message: 'No calls were filed by this person in this month.', code: 'not_found'}];
    }
    if (path === '/expenses/hold' && method === 'PUT') {
      (body.all ? expenseRows().map(row => row.code) : [body.employee]).forEach((code: string) => {
        server.expenseHolds[code] = body.hold;
      });
      const row = expenseRows().find(one => one.code === body.employee);
      return ok({month: body.month, hold: body.hold, employees: 1}, {}, body.all ? (body.hold ? 'All employees on hold' : 'All holds released') : row!.name + (body.hold ? ' held' : ' hold released'));
    }
    // --- My Team -----------------------------------------------------------------------------
    const members = [
      {n: 1, name: 'Venkata Suman', code: 'TLE0150', role: 'CMD', loc: 'ECIL', ph: '9848000001', email: 'cmd@example.test', boss: 0, dup: false, missing: false},
      {n: 2, name: 'Javeed Syed', code: 'TLE078', role: 'Area Growth Manager', loc: 'HYDERABAD', ph: '9848000002', email: 'j@example.test', boss: 1, dup: false, missing: false},
      {n: 3, name: 'Gururaja P Devadiga', code: 'TLE0388', role: 'Territory Growth Manager', loc: 'UDUPI', ph: '9848000003', email: null, boss: 2, dup: true, missing: true},
      {n: 4, name: 'Mohd Yasser', code: 'TLE0388', role: 'Territory Growth Associate', loc: '', ph: '', email: '', boss: 3, dup: true, missing: true},
    ];
    if (path === '/team/tree') {
      return ok(members);
    }
    if (path === '/team') {
      const needle = (query.search || '').toLowerCase();
      const rows = members.filter(
        member =>
          (!needle || (member.name + member.code + member.loc + member.ph + member.role).toLowerCase().includes(needle)) &&
          (!query['filter[role]'] || member.role === query['filter[role]']) &&
          (query['filter[flag]'] !== 'miss' || member.missing) &&
          (query['filter[flag]'] !== 'dup' || member.dup),
      );
      return ok(rows, {
        meta: {page: 1, per_page: 30, total: rows.length, last_page: 1, has_more: false},
        stats: {total: members.length, shown: rows.length, roles: new Set(rows.map(member => member.role)).size, missing: 2, duplicates: 1},
        options: {roles: [...new Set(members.map(member => member.role))].sort(), locations: ['ECIL', 'HYDERABAD', 'UDUPI']},
      });
    }
    // --- Camp requests ---------------------------------------------------------------------------
    const campCalc = (camp: any) => {
      const lv = camp.lines.reduce((sum: number, line: any) => sum + line.lp * line.vol, 0);
      const cv = camp.lines.reduce((sum: number, line: any) => sum + line.cp * line.vol, 0);
      const days = 2;
      const stf = camp.staff * camp.rate * days;
      const con = camp.cons * camp.samples;
      const cost = stf + con + camp.trans + camp.coll + camp.fee + camp.oth;
      const fu = Math.round((camp.footfall * camp.conv) / 100) * camp.fav;
      return {days, lv, cv, stf, con, cost, fu, net: cv + fu - cost, roi: cost ? Math.round(((cv + fu - cost) / cost) * 100) : 0, disc: lv ? Math.round((1 - cv / lv) * 100) : 0};
    };
    const campOut = (camp: any) => {
      const mine = camp.by === USER.name;
      const label = camp.st === 'Approved' && camp.fs === 'done' ? (camp.act ? 'Completed' : 'Packed and ready') : camp.st;
      const owners: Record<string, string> = {audit: 'Auditor', proc: 'Procurement', mm: 'Material Management'};
      const waiting = camp.st === 'Pending' ? 'CMD' : camp.st === 'Approved' && camp.fs !== 'done' ? owners[camp.fs] : camp.st === 'Rejected' ? null : camp.st === 'Approved' ? null : 'salesperson';
      const unread = (camp.nt || []).filter((update: any) => !update.ack).length;
      return {
        ...camp, calc: campCalc(camp), label, with: waiting, unread, approvers: ['CMD'], floors: camp.lines.map(() => 300), totals: null,
        can: {
          raiser: mine, decide: !mine && camp.st === 'Pending', decide_as: mine ? null : 'CMD', see_floors: !mine, below_floor: false,
          fulfil: !mine && camp.st === 'Approved' && owners[camp.fs] ? camp.fs : null,
          edit: mine && camp.st === 'Changes requested', reply: mine && camp.st === 'Info requested', accept: mine && camp.st === 'Conditionally approved',
          results: mine && camp.st === 'Approved' && camp.fs === 'done', chat: camp.st === 'Approved', ack: mine && unread > 0,
        },
      };
    };
    if (path === '/camps/options') {
      return ok({
        types: [
          {key: 'paid', title: 'Paid camp', description: 'Participants pay the camp price on the spot'},
          {key: 'org', title: 'Sponsored by organiser', description: 'The organiser pays TDPL for the camp; participants pay nothing'},
          {key: 'free', title: 'Free camp', description: 'TDPL bears the cost and works for follow-up business'},
        ],
        purposes: ['Lead generation', 'Brand building'], organiser_types: ['Corporate / company', 'Residential society (RWA)'],
        labs: ['Hub lab', 'Outsource lab'], permissions: ['Venue or society permission'], materials: ['Gloves (box)', 'Alcohol swabs'],
        competition: ['None', 'Low', 'Medium', 'High'],
        pay_options: {free: ['None. Free for participants'], org: ['Organiser pays in advance'], paid: ['Participants pay at the camp (cash / UPI)']},
        payment_methods: ['Cash', 'UPI', 'Card', 'Bank transfer', 'Cheque'], states: ['Karnataka', 'Telangana'],
        defaults: {rate: 800, cons: 35, state: 'Telangana'}, fulfilment: {audit: 'Auditor', proc: 'Procurement', mm: 'Material Management'}, approver: true,
      });
    }
    if (path === '/camps/catalogue') {
      const needle = (query.search || '').toLowerCase();
      const rows = [{n: 'Thyroid Profile', code: 'T001', kind: 'Test', lp: 600}, {n: 'TrustCare Plus', code: 'P001', kind: 'Package', lp: 1500}]
        .filter(row => row.n.toLowerCase().includes(needle));
      return ok(rows, {meta: {page: 1, per_page: 25, total: rows.length, last_page: 1, has_more: false}});
    }
    if (path === '/camps' && method === 'GET') {
      const needle = (query.search || '').toLowerCase();
      const view = server.camps.filter(camp => !needle || (camp.title + camp.id + camp.org + camp.area).toLowerCase().includes(needle));
      const rows = view.filter(camp => !query['filter[status]'] || camp.st === query['filter[status]']).map(campOut);
      const count = (status: string) => view.filter(camp => camp.st === status).length;
      return ok(
        rows.map(camp => ({id: camp.id, title: camp.title, by: camp.by, org: camp.org, area: camp.area, state: camp.state, type: camp.type, d1: camp.d1, d2: camp.d2,
          st: camp.st, fs: camp.fs, rd: camp.rd, footfall: camp.footfall, label: camp.label, with: camp.with, unread: camp.unread, calc: camp.calc})),
        {
          meta: {page: 1, per_page: 20, total: rows.length, last_page: 1, has_more: false},
          counts: {all: view.length, ack: 0, Pending: count('Pending'), 'Info requested': count('Info requested'), 'Conditionally approved': 0,
            'Changes requested': count('Changes requested'), Approved: count('Approved'), Rejected: count('Rejected')},
          stats: {all: view.length, pending: count('Pending'), changes: count('Changes requested'), info: count('Info requested'), approved: count('Approved'),
            expected: view.reduce((sum, camp) => sum + campCalc(camp).cv + campCalc(camp).fu, 0),
            results_due: view.filter(camp => camp.st === 'Approved' && camp.fs === 'done' && !camp.act).length},
        },
      );
    }
    if (path === '/camps' && method === 'POST') {
      if (!body.title) {
        return [422, {success: false, message: 'Required', code: 'validation_failed', errors: {title: ['Required'], _step: ['0']}}];
      }
      const camp = {...body, id: 'CR-000' + (server.camps.length + 2), by: USER.name, st: 'Pending', fs: null, rd: 1, nt: [], chat: [],
        lines: body.lines.map((line: any) => ({...line, lp: 600})), trail: [['28 Nov', USER.name, 'Raised the camp request']]};
      server.camps.unshift(camp);
      return [201, {success: true, message: camp.id + ' sent for approval.', data: campOut(camp)}];
    }
    const campCall = path.match(/^\/camps\/([A-Za-z0-9-]+)(\/actions)?$/);
    if (campCall) {
      const camp = server.camps.find(one => one.id === campCall[1]);
      if (!camp) {
        return [404, {success: false, message: 'This camp request no longer exists.', code: 'not_found'}];
      }
      if (!campCall[2]) {
        return ok(campOut(camp));
      }
      const said: Record<string, [any, string]> = {
        approve: [{st: 'Approved', fs: 'audit'}, camp.id + ' approved.'],
        ask_changes: [{st: 'Changes requested'}, 'Sent back to the salesperson.'],
        reject: [{st: 'Rejected'}, 'Rejected.'],
        audit_done: [{fs: 'mm'}, 'All available. Passed to Material Management.'],
        mm_done: [{fs: 'done'}, 'Packed and ready.'],
        materials: [{}, 'Saved.'],
        chat: [{chat: [...(camp.chat || []), {by: 'CMD', text: body.note, at: '28 Nov, 10:30 AM', name: USER.name}]}, 'Message sent.'],
      };
      const [change, message] = said[body.action] || [{}, 'Done.'];
      if (body.mats) {
        camp.mats = camp.mats.map((material: any) => ({...material, ...(body.mats.find((sent: any) => sent.n === material.n) || {})}));
      }
      Object.assign(camp, change);
      if (body.note && body.action !== 'chat') {
        camp.trail = [...camp.trail, ['28 Nov', 'CMD', body.note]];
      }
      return ok(campOut(camp), {}, message);
    }
    // --- Approvals: one inbox across the modules -------------------------------------------------
    if (path === '/approvals') {
      const all = [
        {kind: 'camp', id: 'CR-0002', title: 'Thyroid screening', sub: 'CR-0002 · Green Meadows RWA · raised by Gururaja P Devadiga', need: 'Decide the camp request', action: 'decide', since: '2026-11-27', amount: 13600},
        {kind: 'lead', id: 'LEAD-1', title: 'SEV CLINIC', sub: 'LEAD-1 · Contract Verification · Gururaja P Devadiga', need: 'Verify the contract', action: 'decide', since: '2026-11-26', amount: null},
        {kind: 'quote', id: 'QV2-0001', title: 'CITY HOSPITAL', sub: 'QV2-0001 · 2 lines · raised by Gururaja P Devadiga', need: 'Decide the special prices', action: 'decide', since: '2026-11-21', amount: 50000},
        {kind: 'quote', id: 'QV2-0002', title: 'OWN CLINIC', sub: 'QV2-0002 · 3 lines · raised by ' + USER.name, need: 'Answer the counter-offer', action: 'answer', since: '2026-11-20', amount: 20000},
      ];
      const needle = (query.search || '').toLowerCase();
      const view = all.filter(item => !needle || (item.id + ' ' + item.title).toLowerCase().includes(needle));
      const rows = view.filter(item => !query['filter[kind]'] || item.kind === query['filter[kind]']);
      const count = (test: (item: any) => boolean) => view.filter(test).length;
      return ok(rows, {
        meta: {page: 1, per_page: 20, total: rows.length, last_page: 1, has_more: false},
        counts: {all: view.length, decide: count(i => i.action === 'decide'), answer: count(i => i.action === 'answer'),
          quote: count(i => i.kind === 'quote'), camp: count(i => i.kind === 'camp'), lead: count(i => i.kind === 'lead')},
      });
    }
    // --- Add Test Request ------------------------------------------------------------------------
    const testOut = (r: any) => {
      const own = r.by === USER.name;
      const draft = r.status === 'live' && r.stage === 0;
      const review = !own && r.status === 'live' && r.stage >= 1 && r.stage <= 5;
      const desks = ['Requestor', 'Commercial (CGO / Business Head)', 'Operations (COO & Quality Manager)', 'Economics (CFO)', 'Clinical (Lab Head)', 'CMD (Chairman)', 'eDOS build'];
      return {
        ...r, score: {dem: 12, uti: 20, pts: 32 + Object.values(r.sc || {}).reduce((sum: number, n: any) => sum + n, 0), av: 50, band: 'Borderline'},
        label: r.status === 'live' ? '0' + r.stage + ' · ' + desks[r.stage].split(' ')[0] : r.status, days: 2,
        orders: r.doctors.reduce((sum: number, d: any) => sum + (d.orders || 0), 0), passengers: 0, named_doctors: r.doctors.length,
        with: r.status === 'live' ? desks[r.stage] : null, waiting: null, missing: [], mine: (draft && own) || review,
        can: {requestor: own, edit: draft && own, delete: draft && own, submit: draft && own, review, override: review && r.stage !== 5},
      };
    };
    if (path === '/test-requests/options') {
      return ok({
        disciplines: ['Biochemistry', 'Immunology'], methods: ['Not specified — lab decides', 'CLIA', 'Other'],
        provisions: ['Outhoused to an external referral lab'], branches: ['WARANGAL', 'NOIDA'], bases: ['Past orders to us', 'Doctor told us'],
        how_known: ['Saw their report'], win_reasons: ['Turnaround time', 'Price'],
        stages: [], desk_scores: [], default_method: 'Not specified — lab decides', other_method: 'Other',
        reviewer: USER.role === 'mgmt', me: USER.name,
      });
    }
    if (path === '/test-requests' && method === 'GET') {
      const needle = (query.search || '').toLowerCase();
      const view = server.testRequests.filter(r => !needle || (r.name + r.id + r.by).toLowerCase().includes(needle));
      const rows = view
        .filter(r => (!query['filter[status]'] || r.status === query['filter[status]']) && (!query['filter[branch]'] || r.branch === query['filter[branch]']))
        .map(testOut);
      const stages = [0, 0, 0, 0, 0, 0, 0];
      view.forEach(r => {
        stages[r.status === 'approved' ? 6 : r.stage] += r.status === 'live' || r.status === 'approved' ? 1 : 0;
      });
      return ok(rows, {
        meta: {page: 1, per_page: 100, total: rows.length, last_page: 1, has_more: false},
        counts: {all: view.length, mine: view.map(testOut).filter(r => r.mine).length, live: view.filter(r => r.status === 'live').length,
          approved: 0, rejected: view.filter(r => r.status === 'rejected').length, deferred: 0, stages},
      });
    }
    if (path === '/test-requests' && method === 'POST') {
      const made = {id: 'TPR-NEW22', stage: 0, status: 'live', by: USER.name, date: '2026-11-28', moved: '2026-11-28', sample: false, ret: null, rv: {}, sc: {},
        params: [], doctors: [], comps: [], ...body};
      server.testRequests.unshift(made);
      return [201, {success: true, message: 'Draft saved', data: testOut(made)}];
    }
    const testCall = path.match(/^\/test-requests\/([A-Za-z0-9-]+)(\/actions)?$/);
    if (testCall) {
      const r = server.testRequests.find(one => one.id === testCall[1]);
      if (!r) {
        return [404, {success: false, message: 'This test request no longer exists.', code: 'not_found'}];
      }
      if (method === 'DELETE') {
        server.testRequests = server.testRequests.filter(one => one !== r);
        return ok(null, {}, 'Draft deleted');
      }
      if (method === 'PUT') {
        Object.assign(r, body);
        return ok(testOut(r), {}, 'Draft saved');
      }
      if (!testCall[2]) {
        return ok(testOut(r));
      }
      const said: Record<string, [any, string]> = {
        submit: [{stage: 1}, r.id + ' routed to Commercial (CGO / Business Head)'],
        approve: [{stage: r.stage + 1}, 'Moved to Operations'],
        back: [{stage: 0, ret: {by: USER.name, note: body.note}}, 'Sent back to the requestor'],
        defer: [{status: 'deferred'}, 'Deferred'],
        reject: [{status: 'rejected'}, 'Rejected'],
      };
      Object.assign(r, said[body.action][0]);
      return ok(testOut(r), {}, said[body.action][1]);
    }

    // --- Partnering requests ---------------------------------------------------------------------
    const partnerBook = require('../fixtures/partnering.json');
    const partnerOut = (r: any) => {
      const owner = ({'With CGO': 'CGO', 'With CFO': 'CFO', 'With CMD': 'CMD'} as any)[r.st] || null;
      const raiser = r.by === USER.name;
      const edit = raiser && (r.st === 'Draft' || r.st === 'Returned');
      const decide = USER.role === 'mgmt' && !!owner && !raiser;
      return {
        ...r, owner, queue: decide || (raiser && r.st === 'Returned'), in_progress: raiser && !['Sanctioned', 'Declined', 'Returned'].includes(r.st),
        can: {raiser, edit, submit: edit, decide, for: decide && owner !== 'CMD' ? owner : null, conditions: decide && owner === 'CMD'},
      };
    };
    if (path === '/partner-requests/options') {
      const {FM, POL, BOOK, JB, FITQ, RISKQ} = partnerBook;
      return ok({FM, POL, BOOK, JB, FITQ, RISKQ, statuses: [], approver: USER.role === 'mgmt', me: USER.name});
    }
    if (path === '/partner-requests' && method === 'GET') {
      const needle = (query.search || '').toLowerCase();
      const view = server.partnerRequests.map(partnerOut).filter(r => !needle || (r.id + ' ' + r.title + ' ' + r.city + ' ' + r.loc).toLowerCase().includes(needle));
      const counts: Record<string, number> = {all: view.length, queue: view.filter(r => r.queue).length, mine: view.filter(r => r.in_progress).length};
      view.forEach(r => {
        counts[r.st] = (counts[r.st] || 0) + 1;
      });
      const rows = view.filter(r => (!query['filter[status]'] || r.st === query['filter[status]']) && (!query['filter[format]'] || r.f === query['filter[format]'])
        && (!query['filter[queue]'] || r.queue) && (!query['filter[mine]'] || r.in_progress));
      return ok(rows, {meta: {page: 1, per_page: 100, total: rows.length, last_page: 1, has_more: false}, counts});
    }
    if (path === '/partner-requests' && method === 'POST') {
      const made = {...body, seq: 51, id: 'SP365/CAPEX/' + body.f + '/2026/0051', st: 'Draft', by: USER.name, on: '2026-11-28', dn: '', ev: [['28 Nov', 'SALES', 'Request started']]};
      server.partnerRequests.unshift(made);
      return [201, {success: true, message: made.id + ' saved as a draft', data: partnerOut(made)}];
    }
    const partnerCall = path.match(/^\/partner-requests\/(\d+)(\/actions)?$/);
    if (partnerCall) {
      const r = server.partnerRequests.find(one => one.seq === +partnerCall[1]);
      if (!r) {
        return [404, {success: false, message: 'This partnering request no longer exists.', code: 'not_found'}];
      }
      if (method === 'PUT') {
        Object.assign(r, body);
        return ok(partnerOut(r), {}, r.id + ' saved as a draft');
      }
      if (!partnerCall[2]) {
        return ok(partnerOut(r));
      }
      const next: Record<string, string> = {'With CGO': 'With CFO', 'With CFO': 'With CMD', 'With CMD': 'Sanctioned'};
      const to: Record<string, string> = {submit: 'With CGO', ok: next[r.st], conditions: 'Sanctioned', return: 'Returned', decline: 'Declined'};
      r.st = to[body.action];
      r.dn = body.note || '';
      return ok(partnerOut(r), {}, r.id + ' ' + r.st.toLowerCase());
    }

    // --- Corporate leads -------------------------------------------------------------------------
    const corpOut = (lead: any) => ({...lead, can_convert: lead.st === 'Qualified'});
    if (path === '/corp-leads/options') {
      return ok({
        sources: ['Referral', 'Broker', 'Tender'], industries: ['Manufacturing', 'Pharma'], incumbents: ['In-house', 'Existing vendor'], packages: ['Essential', 'Advanced'],
        camp_modes: ['On-site Camp', 'Walk-in at lab'], timelines: ['This quarter', 'Next quarter'], departments: ['HR', 'Finance'], roles: ['Decision maker', 'Influencer'],
        site_statuses: ['Eligible', 'In-house'], statuses: ['New', 'Contacted', 'Qualified', 'Lost'], states: ['Karnataka', 'Telangana'],
        managers: ['Unassigned', 'Gururaja P Devadiga'],
      });
    }
    if (path === '/corp-leads' && method === 'GET') {
      const needle = (query.search || '').toLowerCase();
      const view = server.corpLeads.filter(lead => !needle || (lead.name + ' ' + lead.contacts.map((c: any) => c.name).join(' ')).toLowerCase().includes(needle));
      const counts: Record<string, number> = {all: view.length};
      view.forEach(lead => {
        counts[lead.src] = (counts[lead.src] || 0) + 1;
      });
      const rows = view.filter(lead => !query['filter[source]'] || lead.src === query['filter[source]']).map(corpOut);
      rows.sort((a, b) => (query.sort === 'name' ? a.name.localeCompare(b.name) : query.sort === '-head' ? b.hc - a.hc : b.score - a.score));
      const all = server.corpLeads;
      return ok(rows, {
        meta: {page: 1, per_page: 20, total: rows.length, last_page: 1, has_more: false}, counts,
        stats: {open: all.length, lives: all.reduce((sum, lead) => sum + lead.hc, 0), avg_score: all.length ? Math.round(all.reduce((sum, lead) => sum + lead.score, 0) / all.length) : 0},
      });
    }
    if (path === '/corp-leads' && method === 'POST') {
      const made = {...body, id: 9};
      server.corpLeads.unshift(made);
      return [201, {success: true, message: 'Lead created', data: corpOut(made)}];
    }
    const corpCall = path.match(/^\/corp-leads\/(\d+)(\/convert)?$/);
    if (corpCall) {
      const lead = server.corpLeads.find(one => one.id === +corpCall[1]);
      if (!lead) {
        return [404, {success: false, message: 'This lead no longer exists, or it has already been converted.', code: 'not_found'}];
      }
      if (corpCall[2]) {
        server.corpLeads = server.corpLeads.filter(one => one !== lead);
        return ok(null, {}, lead.name + ' moved to Opportunities');
      }
      Object.assign(lead, body);
      return ok(corpOut(lead), {}, 'Lead updated');
    }

    // --- Proposals -------------------------------------------------------------------------------
    // The approval in miniature: the tier follows the highest discount (over 5% Standard, over 10%
    // Full); Light is approved by the Area Manager, the others by the State Manager after him.
    // The signed-in person is CMD: they may decide any stage of someone else's proposal.
    const TIERS: Record<string, string> = {L: 'Light', S: 'Standard', F: 'Full'};
    const FINAL = ['Approved', 'Sent', 'Accepted', 'Lost'];
    const LOCKED = ['In approval', 'Not approved', ...FINAL];
    const stage = (no: number, lv: string, title: string, state: string, more: object = {}) =>
      ({lv, no, s: state, title, state: '', up: false, since: null, at: null, by: null, note: '', ch: [], ...more});
    const wording = (st: any[], preview = false) =>
      st.map((one, index) => ({
        ...one,
        state: preview
          ? index === 0 ? 'Approves first' : 'Approves after the stage before'
          : ({todo: 'Waiting for the stage before', wait: 'Waiting for a decision', ok: 'Approved', okc: 'Approved with changes', info: 'Asked for more information', no: 'Not approved', na: 'Not needed · CMD decided'} as any)[one.s],
      }));
    const whoApproves = (form: any) => {
      const top = Math.max(0, ...(form.items || []).map((item: any) => +item.disc || 0));
      const t = top > 10 ? 'F' : top > 5 ? 'S' : 'L';
      const st = [stage(1, 'area', 'Area Manager · Anil Area', 'todo'), ...(t === 'L' ? [] : [stage(2, 'state', 'State Manager, Telangana', 'todo')])];
      return {t, tier: TIERS[t], why: [[t, top ? `Highest discount ${top}%` : 'No discount']], st: wording(st, true), first: 'Anil Area', esc_hours: t === 'F' ? 48 : 24, by_cmd: false};
    };
    const waitingAt = (p: any) => (p.approval ? p.approval.st.findIndex((one: any) => one.s === 'wait') : -1);
    const stageLine = (p: any) => {
      const at = waitingAt(p);
      return p.status === 'In approval' && at >= 0
        ? `Stage ${at + 1} of ${p.approval.st.length} · with ${p.approval.st[at].title.replace(/^.* · /, '')}`
        : p.status === 'Draft' ? 'Not submitted yet' : FINAL.includes(p.status) && p.approval ? 'Approved by ' + USER.name : '';
    };
    const logged = (p: any, a: string, n = '') => p.log.push({at: '2026-11-30T10:00:00.000Z', a, n, by: USER.name, by_level: 'CMD'});
    const proposalOut = (p: any, full = false) => {
      const mine = p.on === USER.name;
      const locked = LOCKED.includes(p.status);
      const review = p.status === 'In approval' && !mine && waitingAt(p) >= 0;
      const {snap, approval, log, ...card} = p;
      const out = {
        ...card, ver: p.ver || 1, mine, tier: approval ? approval.t : null, stage: stageLine(p), overdue: !!p.overdue,
        can: {open: mine && !p.ext, preview: !p.ext, status: mine && FINAL.includes(p.status), review, delete: USER.role === 'mgmt'},
      };
      if (!full) {
        return out;
      }
      const at = waitingAt(p);
      return {
        ...out,
        snap: snap ? {...snap, status: p.status, ver: p.ver || 1} : null,
        approval: approval ? {...approval, st: wording(approval.st)} : null,
        log: log || [],
        owner: {name: p.on, level: mine ? 'CMD' : 'Territory Manager', place: mine ? 'All zones' : 'Begumpet Territory'},
        locked,
        banner: p.status === 'In approval' && at >= 0
          ? {tone: 'am', title: `With ${approval.st[at].title.replace(/^.* · /, '')} for approval`, text: `Stage ${at + 1} of ${approval.st.length} · ${approval.tier} tier. It is locked while it is reviewed.`}
          : p.status === 'Returned' ? {tone: 'rt', title: 'Returned by Anil Area', at: '2026-11-30T09:00:00.000Z', text: '“Add the sample count.” Make the changes and submit again.'}
          : p.status === 'Not approved' ? {tone: 'no', title: 'Not approved by ' + USER.name, text: 'Start a new version to change it and submit again.'}
          : FINAL.includes(p.status) ? {tone: 'ok', title: p.status === 'Approved' ? 'Approved · ready to send' : p.status === 'Sent' ? 'Sent to the client' : 'Marked ' + p.status, text: 'Any change starts a new version that needs approval again.'}
          : null,
        who_approves: locked || !snap ? null : whoApproves(snap),
        on_behalf: review ? `You are acting as CMD at the Area Manager stage, which is waiting for Anil Area. Your decision closes the stages left.` : null,
        can: {...out.can, edit: mine && !p.ext && !locked, submit: mine && !p.ext && !locked, withdraw: mine && p.status === 'In approval',
          send: mine && !p.ext && ['Approved', 'Sent'].includes(p.status), new_version: mine && !p.ext && locked && p.status !== 'In approval'},
      };
    };
    const refused = (message: string) => [409, {success: false, message, code: 'not_allowed'}] as [number, any];
    if (path === '/proposals/options') {
      return ok({
        statuses: ['Draft', 'In approval', 'Returned', 'Approved', 'Sent', 'Accepted', 'Lost', 'Expired', 'Not approved'], owner_statuses: FINAL,
        reject_reasons: ['Discount too high', 'Value too low for the effort', 'Other'], categories: ['Corporate', 'Packages', 'Clinic', 'Other'],
        tiers: TIERS, rules: {disc: {L: 5, S: 10}, val: {L: 100000, S: 500000}, esc: {L: 24, S: 24, F: 48}, ext: 'F'},
        today: '2026-11-28', me: {code: 'TLE0001', name: USER.name, designation: 'CMD', level: 'CMD', place: 'All zones'},
        can_manage_templates: USER.role === 'mgmt', sees_all: USER.role === 'mgmt', approves: true,
      });
    }
    if (path === '/proposals/templates' && method === 'GET') {
      const needle = (query.search || '').toLowerCase();
      return ok(server.proposalTemplates.filter(t => !needle || (t.name + t.cat + t.desc).toLowerCase().includes(needle)));
    }
    if (path === '/proposals/templates' && method === 'POST') {
      const made = {...body, id: 't-new', file: 'created in Sales Pulse', by: USER.name, on: '2026-11-28', seed: false, items: [], to_fill: 1, table: null, can: {edit: true, delete: true}};
      server.proposalTemplates.push(made);
      return [201, {success: true, message: 'Template saved', data: made}];
    }
    const templateCall = path.match(/^\/proposals\/templates\/([A-Za-z0-9_-]+)$/);
    if (templateCall) {
      if (method === 'DELETE') {
        server.proposalTemplates = server.proposalTemplates.filter(t => t.id !== templateCall[1]);
        return ok(null, {}, 'Template deleted');
      }
      const template = server.proposalTemplates.find(t => t.id === templateCall[1]);
      Object.assign(template, body);
      return ok(template, {}, 'Template saved');
    }
    if (path === '/proposals/customers') {
      const needle = (query.search || '').toLowerCase();
      const rows = [
        {id: 'c7', org: 'SEV CLINIC', att: 'Dr Rao', des: 'Owner', email: 'rao@sev.test', city: 'Udupi', src: 'Customer Pipeline'},
        {id: 'k2', org: 'Acme Motors', att: 'Anita', des: 'HR Head', email: '', city: '', src: 'Corporate Pipeline'},
      ].filter(c => !needle || c.org.toLowerCase().includes(needle));
      return ok(rows, {meta: {page: 1, per_page: 20, total: rows.length, last_page: 1, has_more: false}});
    }
    if (path === '/proposals/catalogue') {
      const rows = [{c: 'PKG-1', n: 'Essential Health Check', d: '42 tests', r: 1200, t: false}, {c: 'T-CBC', n: 'Complete Blood Count', d: '', r: 300, t: true}]
        .filter(entry => !query['filter[tests]'] || entry.t);
      return ok(rows, {meta: {page: 1, per_page: 30, total: rows.length, last_page: 1, has_more: false}});
    }
    if (path === '/proposals/approval-preview' && method === 'POST') {
      return ok(whoApproves(body));
    }
    if (path === '/proposals' && method === 'GET') {
      const needle = (query.search || '').toLowerCase();
      const view = server.proposals.filter(p => (!needle || (p.org + p.ref + p.tn).toLowerCase().includes(needle)) && (!query['filter[owner]'] || p.o === query['filter[owner]']));
      const counts: Record<string, number> = {all: view.length, waiting: view.filter(p => proposalOut(p).can.review).length};
      view.forEach(p => {
        counts[p.status] = (counts[p.status] || 0) + 1;
      });
      const rows = view.map(p => proposalOut(p)).filter(p => (!query['filter[status]'] || p.status === query['filter[status]']) && (!query['filter[waiting]'] || p.can.review));
      const owners = [...new Map(server.proposals.map(p => [p.o, {code: p.o, name: p.on}])).values()];
      return ok(rows, {meta: {page: 1, per_page: 20, total: rows.length, last_page: 1, has_more: false}, counts, owners});
    }
    if (path === '/proposals' && method === 'POST') {
      const template = server.proposalTemplates.find(t => t.id === body.tid);
      const id = 7;
      const ref = 'TL-PRP-2627-0007';
      const snap = {...body, id, ref, tname: template.name, tcat: template.cat, src: template.src, owner: 'TLE0001'};
      const made = {id, ref, org: body.cl.org, tn: template.name, value: null, date: body.date, status: 'Draft', ext: false, o: 'TLE0001', on: USER.name, ver: 1, approval: null, log: [], snap};
      server.proposals.unshift(made);
      return [201, {success: true, message: 'Draft saved', data: proposalOut(made, true)}];
    }
    if (path === '/proposals/external' && method === 'POST') {
      const made: any = {id: 8, ref: body.ref || 'EXT-8', org: body.org, tn: 'External proposal', value: body.value ? +body.value : null, date: body.date, status: 'Draft', ext: true,
        o: 'TLE0001', on: USER.name, ver: 1, approval: null, log: [], snap: null};
      if (body.submit) {
        made.status = 'In approval';
        made.approval = {t: 'F', tier: 'Full', why: [['F', 'External proposal']], st: [stage(1, 'area', 'Area Manager · Anil Area', 'wait')], note: '', val: made.value, md: null, at: null};
      }
      server.proposals.unshift(made);
      return [201, {success: true, message: body.submit ? 'Registered and sent to Anil Area for approval' : 'External proposal registered as a draft', data: proposalOut(made, true)}];
    }
    const proposalCall = path.match(/^\/proposals\/(\d+)(?:\/(status|submit|withdraw|decision|new-version))?$/);
    if (proposalCall) {
      const p = server.proposals.find(one => one.id === +proposalCall[1]);
      if (!p) {
        return [404, {success: false, message: 'This proposal no longer exists, or it is not yours to open.', code: 'not_found'}];
      }
      p.log = p.log || [];
      const action = proposalCall[2];
      if (method === 'DELETE') {
        server.proposals = server.proposals.filter(one => one !== p);
        return ok(null, {}, 'Proposal deleted');
      }
      if (action === 'status') {
        if (!FINAL.includes(p.status)) {
          return refused(`A proposal can be marked ${body.status} only after it is approved.`);
        }
        p.status = body.status;
        logged(p, body.status === 'Sent' && body.to ? 'Sent to client' : 'Marked ' + body.status, body.to ? 'To ' + body.to : '');
        return ok(proposalOut(p, true), {}, body.status === 'Sent' ? 'Marked as Sent and saved. Nothing is emailed yet: send the proposal from your own mail.' : p.ref + ' marked ' + body.status);
      }
      if (action === 'submit') {
        if (!p.snap.signn) {
          return [422, {success: false, message: 'Enter the signatory before you submit the proposal.', code: 'validation_failed'}];
        }
        const who = whoApproves(p.snap);
        p.approval = {t: who.t, tier: who.tier, why: who.why, st: who.st.map((one, index) => ({...one, s: index === 0 ? 'wait' : 'todo'})), note: body.note || '', val: p.value, md: 0, at: null};
        p.status = 'In approval';
        logged(p, `Submitted for approval · ${who.tier} tier`, body.note || '');
        return ok(proposalOut(p, true), {}, 'Submitted. Anil Area has been asked to approve it.');
      }
      if (action === 'withdraw') {
        Object.assign(p, {status: 'Draft', approval: null});
        logged(p, 'Withdrawn from approval');
        return ok(proposalOut(p, true), {}, 'Withdrawn. You can edit it and submit again.');
      }
      if (action === 'new-version') {
        Object.assign(p, {status: 'Draft', approval: null, ver: (p.ver || 1) + 1});
        logged(p, `Version ${p.ver} started · needs approval again`);
        return ok(proposalOut(p, true), {}, `Version ${p.ver} started. Make your changes and submit it for approval.`);
      }
      if (action === 'decision') {
        const at = waitingAt(p);
        if (p.status !== 'In approval' || at < 0) {
          return refused('This proposal is no longer waiting for you.');
        }
        const now = p.approval.st[at];
        Object.assign(now, {s: body.decision, by: USER.name + ' (CMD)', at: '2026-11-30T10:00:00.000Z', note: body.note || ''});
        if (body.decision === 'info') {
          p.status = 'Returned';
          logged(p, 'Asked for more information (as CMD)', body.note);
          return ok(proposalOut(p, true), {}, `Returned to ${p.on} for more information.`);
        }
        if (body.decision === 'no') {
          p.status = 'Not approved';
          logged(p, 'Not approved (as CMD)', body.reason);
          return ok(proposalOut(p, true), {}, `Not approved. ${p.on} has been told why.`);
        }
        const lines = p.snap ? p.snap.items : [];
        now.ch = Object.keys(body.disc || {}).map(index => `${lines[+index].n}: discount ${lines[+index].disc}% → ${body.disc[index]}%`);
        Object.keys(body.disc || {}).forEach(index => (lines[+index].disc = body.disc[index]));
        // CMD's decision closes the stages left.
        p.approval.st.forEach((one: any) => one.s === 'todo' && (one.s = 'na'));
        p.status = 'Approved';
        logged(p, (body.decision === 'okc' ? 'Approved with changes' : 'Approved') + ' · Area Manager stage (as CMD)', now.ch.join('; '));
        logged(p, 'Fully approved · ready to send');
        return ok(proposalOut(p, true), {}, `Fully approved. ${p.on} can now send it to the client.`);
      }
      if (method === 'PUT') {
        if (LOCKED.includes(p.status)) {
          return [409, {success: false, message: 'This proposal is locked while it is reviewed. Withdraw it to change it.', code: 'not_editable'}];
        }
        Object.assign(p, {org: body.cl.org, date: body.date, snap: {...p.snap, ...body}});
        return ok(proposalOut(p, true), {}, 'Draft saved');
      }
      return ok(proposalOut(p, true));
    }

    // --- DOS: the directory of services ------------------------------------------------------------
    // The DOS download link: the person's own lab always; else the lab asked for; else (management) the whole DOS.
    if (path === '/dos/download' && method === 'POST') {
      const code = server.dosOwnLab || (DOS_LABS.some(l => l.code === body?.lab) ? body.lab : null);
      const lab = code ? DOS_LABS.find(l => l.code === code)! : null;
      if (!lab && !server.dosManagement) {
        return [422, {success: false, message: 'Choose a lab location first. The DOS is downloaded for one lab.', code: 'lab_required'}];
      }
      return ok({url: 'https://example.test/api/mobile/v1/dos/export.pdf?lab=' + (code || 'all') + '&signature=x', lab: lab ? {code: lab.code, name: lab.name} : null,
        file: 'DOS - ' + (lab ? lab.name : 'All labs') + ' - 2026-12-09.pdf', entries: DOS.length, expires_at: '2026-12-09T10:15:00+05:30'}, {}, 'Ready.');
    }
    if (path === '/dos' && method === 'GET') {
      const words = (query.search || '').toLowerCase().split(/\s+/).filter(Boolean);
      // A person with a lab location of their own always gets that lab.
      const labCode = server.dosOwnLab || (DOS_LABS.some(l => l.code === query['filter[lab]']) ? query['filter[lab]'] : null);
      const place = labCode ? query['filter[place]'] : null;
      const counts = {all: DOS.length, test: 0, profile: 0, package: 0};
      DOS.forEach(item => counts[item.type.toLowerCase() as 'test']++);
      const found = DOS.filter(
        item =>
          (!query['filter[type]'] || item.type === query['filter[type]']) &&
          (!place || (place === 'lp') === item.labs.includes(labCode!)) &&
          words.every(word => [item.code, item.name, item.method, item.sample_type, item.department].join(' ').toLowerCase().includes(word)),
      ).map(item => {
        if (!labCode) {
          return item;
        }
        const local = item.labs.includes(labCode);
        const other = item.labs.find((l: string) => l !== labCode);
        return {...item, local, sent_to: local || !other ? null : DOS_LABS.find(l => l.code === other)!.name, extra_days: local || labCode === 'Begumpet' ? 0 : 1};
      });
      if (labCode) {
        found.sort((x: any, y: any) => Number(y.local) - Number(x.local));
      }
      const perPage = Number(query.per_page || 20);
      const page = Number(query.page || 1);
      const lp = labCode ? DOS.filter(item => item.labs.includes(labCode)).length : 0;
      const matchedLp = found.filter((item: any) => item.local).length;
      return ok(found.slice((page - 1) * perPage, page * perPage), {
        meta: {page, per_page: perPage, total: found.length, last_page: Math.max(1, Math.ceil(found.length / perPage)), has_more: page * perPage < found.length},
        counts,
        lab: labCode ? {code: labCode, name: DOS_LABS.find(l => l.code === labCode)!.name, lp, outhouse: DOS.length - lp} : null,
        matched: labCode ? {lp: matchedLp, outhouse: found.length - matchedLp} : null,
        lab_fixed: !!server.dosOwnLab,
        labs: DOS_LABS,
        source: 'edos',
        fetched_at: '2026-11-30T10:00:00+05:30',
      });
    }

    // --- Brochure library --------------------------------------------------------------------------
    const mayUpload = USER.role === 'mgmt' || server.brochureUploaders.includes('TLE0001');
    if (path === '/brochures' && method === 'GET') {
      const needle = (query.search || '').toLowerCase();
      const view = server.brochures.filter(b => !needle || (b.title + b.desc + b.cat).toLowerCase().includes(needle));
      const counts: Record<string, number> = {all: view.length};
      view.forEach(b => {
        counts[b.cat] = (counts[b.cat] || 0) + 1;
      });
      const rows = view.filter(b => !query['filter[category]'] || b.cat === query['filter[category]']).map(b => ({...b, can: {remove: mayUpload}}));
      rows.sort((a, b) => (query.sort === 'az' ? a.title.localeCompare(b.title) : query.sort === 'big' ? b.size - a.size : b.date.localeCompare(a.date)));
      return ok(rows, {
        meta: {page: 1, per_page: 20, total: rows.length, last_page: 1, has_more: false}, counts,
        options: {categories: ['Franchise', 'Corporate', 'Partnership', 'Shop in Shop', 'Other']}, can: {upload: mayUpload, manage_access: USER.role === 'mgmt'},
      });
    }
    if (path === '/brochures' && method === 'POST') {
      const made = {id: 31, title: body.fields.title, desc: body.fields.desc || '', cat: body.fields.cat, size: 122880, fileName: 'camp-offer.pdf', date: '2026-11-28', by: USER.name, has_file: true};
      server.brochures.unshift(made);
      return [201, {success: true, message: 'Brochure uploaded', data: {...made, can: {remove: true}}}];
    }
    if (path === '/brochures/uploaders') {
      const needle = (query.search || '').toLowerCase();
      const rows = [{code: 'TLE0001', name: 'Gururaja P Devadiga', designation: 'Territory Manager'}, {code: 'TLE0002', name: 'Trapti Chauhan', designation: 'Area Manager'}]
        .filter(person => !needle || person.name.toLowerCase().includes(needle))
        .map(person => ({...person, can_upload: server.brochureUploaders.includes(person.code)}));
      return ok(rows, {meta: {page: 1, per_page: 30, total: rows.length, last_page: 1, has_more: false}});
    }
    const uploaderCall = path.match(/^\/brochures\/uploaders\/([A-Za-z0-9_.-]+)$/);
    if (uploaderCall && method === 'PUT') {
      server.brochureUploaders = server.brochureUploaders.filter(code => code !== uploaderCall[1]).concat(body.allowed ? [uploaderCall[1]] : []);
      return ok({code: uploaderCall[1], can_upload: !!body.allowed}, {}, body.allowed ? 'Gururaja P Devadiga can now upload brochures' : 'Gururaja P Devadiga can no longer upload brochures');
    }
    const brochureCall = path.match(/^\/brochures\/(\d+)(\/link|\/email)?$/);
    if (brochureCall) {
      const brochure = server.brochures.find(one => one.id === +brochureCall[1]);
      if (!brochure) {
        return [404, {success: false, message: 'This brochure has been removed.', code: 'not_found'}];
      }
      if (brochureCall[2] === '/link') {
        return ok({url: 'https://files.example.test/brochure-files/' + brochure.id + '?signature=abc', name: brochure.fileName, expires_in: 600}, {}, 'Ready.');
      }
      if (brochureCall[2] === '/email') {
        return ok(null, {}, 'Email with “' + brochure.title + '” sent to ' + body.to.length + ' address');
      }
      if (method === 'DELETE') {
        server.brochures = server.brochures.filter(one => one !== brochure);
        return ok(null, {}, 'Brochure removed');
      }
    }

    // --- Broadcast and its chats -----------------------------------------------------------------
    const unreadCounts = () => {
      const inbox = server.broadcastInbox.reduce((n, b) => n + b.unread, 0);
      const sentUnread = server.broadcastSent.reduce((n, b) => n + b.unread, 0);
      return {inbox, sent: sentUnread, total: inbox + sentUnread};
    };
    if (path === '/broadcasts/live') {
      // No live line in tests: the screens ask again instead.
      return ok({enabled: false, key: null, host: null, port: 443, tls: true, channel: 'user.' + USER.id, event: 'chat'});
    }
    if (path === '/broadcasts/pending') {
      return ok(server.broadcastPopups ? server.broadcastInbox.filter(b => !b.acked) : []);
    }
    if (path === '/broadcasts/unread') {
      return ok(unreadCounts());
    }
    if (path === '/broadcasts/options') {
      return ok({
        levels: ['Country', 'Zone', 'State', 'Region', 'Territory', 'Employee'], priorities: ['Normal', 'Important', 'Urgent'], everyone: 42,
        places: {Zone: [{name: 'North', people: 12}, {name: 'South', people: 30}], State: [{name: 'Telangana', people: 18}], Region: [], Territory: []},
        file: {types: ['pdf', 'jpg', 'png'], max_mb: 25},
      });
    }
    if (path === '/broadcasts/people') {
      const needle = (query.search || '').toLowerCase();
      const rows = server.broadcastRecipients.filter(r => !needle || r.name.toLowerCase().includes(needle)).map(r => ({code: r.code, name: r.name, role: r.role}));
      return ok(rows, {meta: {page: 1, per_page: 30, total: rows.length, last_page: 1, has_more: false}});
    }
    if (path === '/broadcasts' && method === 'GET') {
      const needle = (query.search || '').toLowerCase();
      const all = query['filter[box]'] === 'sent' ? server.broadcastSent : server.broadcastInbox;
      const rows = all.filter(b => (!needle || (b.subject + b.body).toLowerCase().includes(needle)) && (query['filter[state]'] !== 'unread' || b.unread > 0));
      return ok(rows, {meta: {page: 1, per_page: 20, total: rows.length, last_page: 1, has_more: false}, counts: unreadCounts(), can: {send: USER.is_management}});
    }
    if (path === '/broadcasts' && method === 'POST') {
      const f = body.fields || body;
      if (!f.subject) {
        return [422, {success: false, code: 'validation_failed', message: 'Please enter a subject.', errors: {subject: ['Please enter a subject.']}}];
      }
      const made = {
        id: 100 + server.broadcastSent.length, box: 'sent', subject: f.subject, body: f.body, prio: f.prio || 'Normal', from: {name: USER.name, role: 'CMD'},
        at: f.send_at || new Date().toISOString(), needs_ack: f.ack === '1', replies_allowed: f.reply !== '0', replies_closed: false, file: null,
        audience: {level: f.level, scope: f.scope || 'All India'}, recipients: 42, delivered: 0, read: 0, acked: 0, unread: 0, scheduled: !!f.send_at, reminders: 0,
        last_at: null, can: {close: true, remind: true, remove: true},
      };
      server.broadcastSent.unshift(made);
      return [201, {success: true, message: made.scheduled ? 'Broadcast scheduled.' : 'Broadcast sent to 42 people.', data: made}];
    }
    const chatCall = path.match(/^\/broadcasts\/threads\/(\d+)\/(messages|seen|delivered|typing)$/);
    if (chatCall) {
      const chat = server.chats[+chatCall[1]];
      if (!chat) {
        return [404, {success: false, code: 'not_found', message: 'This conversation is no longer there.'}];
      }
      if (chatCall[2] === 'messages' && method === 'GET') {
        return ok(chat.messages, {meta: {has_more: false}, head: chat.head});
      }
      if (chatCall[2] === 'messages') {
        const f = body.fields || body;
        if (chat.head.broadcast.replies_closed && chat.head.side === 'sales') {
          return [409, {success: false, code: 'replies_closed', message: 'The sender has closed replies on this broadcast.'}];
        }
        const made = {id: 600 + chat.messages.length, mine: true, from: USER.name, text: f.text || '', at: new Date().toISOString(), status: 'sent', file: body.hasFile ? {name: 'photo.jpg', mime: 'image/jpeg', size: 2048, image: true, url: 'https://files.test/photo.jpg'} : null, client_id: f.client_id || null};
        chat.messages.unshift(made);
        return [201, {success: true, message: 'Sent.', data: made}];
      }
      if (chatCall[2] === 'seen') {
        chat.messages.forEach(m => !m.mine && (m.status = 'seen'));
        server.broadcastInbox.forEach(b => b.thread === +chatCall[1] && ((b.unread = 0), (b.read = true)));
      }
      return ok({thread: +chatCall[1], seen: chatCall[2] === 'seen'});
    }
    const broadcastCall = path.match(/^\/broadcasts\/(\d+)(\/threads|\/ack|\/close|\/reopen|\/remind)?$/);
    if (broadcastCall) {
      const id = +broadcastCall[1];
      const mine = server.broadcastSent.find(b => b.id === id);
      const action = broadcastCall[2] || '';
      if (action === '/ack') {
        const chat = Object.values(server.chats).find(c => c.head.broadcast.id === id);
        if (chat) {
          chat.head.acked = true;
          chat.head.acked_at = new Date().toISOString();
          chat.head.can.ack = false;
        }
        server.broadcastInbox.forEach(b => b.id === id && ((b.acked = true), (b.can.ack = false)));
        return ok(null, {}, 'Acknowledged.');
      }
      // A broadcast sent to me: GET /broadcasts/{id} is my side of it (with my chat, `thread`).
      const received = server.broadcastInbox.find(b => b.id === id);
      if (!mine && received && !action) {
        return ok(received);
      }
      if (!mine) {
        return [404, {success: false, code: 'not_found', message: 'This broadcast has been removed.'}];
      }
      if (action === '/threads') {
        const needle = (query.search || '').toLowerCase();
        const state = query['filter[state]'];
        const is: Record<string, (r: any) => boolean> = {unread: r => r.unread > 0, replied: r => !!r.last && !r.last.mine, read: r => r.read, unseen: r => !r.read, acked: r => r.acked, pending: r => !r.acked};
        const found = server.broadcastRecipients.filter(r => !needle || r.name.toLowerCase().includes(needle));
        const counts: Record<string, number> = {all: found.length};
        Object.keys(is).forEach(key => (counts[key] = found.filter(is[key]).length));
        const rows = found.filter(r => !state || is[state](r));
        return ok(rows, {meta: {page: 1, per_page: 30, total: rows.length, last_page: 1, has_more: false}, counts});
      }
      if (action === '/close' || action === '/reopen') {
        mine.replies_closed = action === '/close';
        return ok(mine, {}, mine.replies_closed ? 'Replies closed.' : 'Replies open again.');
      }
      if (action === '/remind') {
        mine.reminders += 1;
        return ok({reminded: 1}, {}, 'Reminder sent to 1 person.');
      }
      if (method === 'DELETE') {
        server.broadcastSent = server.broadcastSent.filter(b => b !== mine);
        return ok(null, {}, 'Broadcast removed.');
      }
      return ok(mine);
    }

    // --- Notifications ---------------------------------------------------------------------------
    if (path === '/notifications/unread') {
      const unread = server.notifications.filter(n => !n.read);
      return ok({unread: unread.length, latest: unread[0] || null});
    }
    if (path === '/notifications' && method === 'GET') {
      const rows = server.notifications.filter(n => !query['filter[unread]'] || !n.read);
      return ok(rows, {
        meta: {page: 1, per_page: 30, total: rows.length, last_page: 1, has_more: false},
        counts: {all: server.notifications.length, unread: server.notifications.filter(n => !n.read).length}, push: false,
      });
    }
    if (path === '/notifications/read-all') {
      server.notifications.forEach(n => (n.read = true));
      return ok({marked: 2}, {}, 'All marked as read.');
    }
    if (path === '/notifications/delete') {
      const before = server.notifications.length;
      server.notifications = body.all ? [] : server.notifications.filter(n => !body.ids.includes(n.id));
      const gone = before - server.notifications.length;
      return ok({deleted: gone}, {}, gone === 1 ? '1 notification deleted.' : gone + ' notifications deleted.');
    }
    const notificationCall = path.match(/^\/notifications\/(\d+)(\/read)?$/);
    if (notificationCall) {
      const one = server.notifications.find(n => n.id === +notificationCall[1]);
      if (!one) {
        return [404, {success: false, message: 'This notification is no longer there.', code: 'not_found'}];
      }
      if (method === 'DELETE') {
        server.notifications = server.notifications.filter(n => n !== one);
        return ok({deleted: 1}, {}, 'Notification deleted.');
      }
      one.read = true;
      return ok(one, {}, 'Marked as read.');
    }
    if (path === '/devices') {
      if (method === 'POST') {
        server.devices.push(body);
      }
      return ok(null, {}, 'This phone will get notifications.');
    }
    return undefined;
  };

  (globalThis as any).fetch = jest.fn(async (input: any, init?: any) => {
    const request = input instanceof Request ? input : new Request(input, init);
    const url = new URL(request.url);
    const text = request.method === 'GET' ? '' : await request.text();
    const call: Call = {
      method: request.method,
      path: url.pathname.replace('/api/mobile/v1', ''),
      query: Object.fromEntries(url.searchParams.entries()),
      // Form data (a file upload) is not JSON: keep the field values that can be read.
      body: text
        ? (() => {
            try {
              return JSON.parse(text);
            } catch {
              const key = /name="key"\r?\n\r?\n([^\r\n]+)/.exec(text);
              // Every plain field of the form, by name.
              const fields: Record<string, string> = {};
              const each = /name="([a-z_]+)"\r?\n\r?\n([^\r\n]*)/g;
              let found: RegExpExecArray | null;
              while ((found = each.exec(text))) {
                fields[found[1]] = found[2];
              }
              return {form: true, key: key ? key[1] : null, hasFile: /name="file"/.test(text), fields};
            }
          })()
        : null,
    };
    server.calls.push(call);
    const result = server.offline ? undefined : answer(call);
    if (!result) {
      throw new TypeError('Network request failed');
    }
    return new Response(JSON.stringify(result[1]), {status: result[0], headers: {'Content-Type': 'application/json'}});
  });

  return server;
}
