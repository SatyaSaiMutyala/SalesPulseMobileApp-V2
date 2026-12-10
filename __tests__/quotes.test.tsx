/**
 * Price quotes against a stand-in server: the list, starting a quote, building and sending a
 * draft with tests searched from the catalogue, and an approver's decision.
 */
import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {Provider} from 'react-redux';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {ToastHost} from '../src/components/ui';
import {quotesApi} from '../src/features/quotes/quotesApi';
import {createAppStore} from '../src/store';
import {AppStoreProvider} from '../src/store/AppStore';
import {FakeServer, installFakeServer} from './helpers/fakeServer';
import {SIGNED_IN} from './helpers/session';
import {screenText} from './helpers/text';

let mockRoute: {name: string; params?: any} = {name: 'Pricing'};
const mockNavigation = {navigate: jest.fn(), goBack: jest.fn(), replace: jest.fn(), addListener: jest.fn(() => jest.fn())};
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => mockNavigation,
  useRoute: () => mockRoute,
}));

const {PricingScreen} = require('../src/screens/pricing/PricingScreen');
const {QuoteScreen} = require('../src/screens/pricing/QuoteScreen');
const {NewQuoteScreen} = require('../src/screens/pricing/NewQuoteScreen');

let server: FakeServer;
beforeEach(() => {
  server = installFakeServer();
  Object.values(mockNavigation).forEach(fn => (fn as jest.Mock).mockClear());
});

type Tree = ReactTestRenderer.ReactTestRenderer;
const settle = (ms = 100) =>
  ReactTestRenderer.act(async () => {
    await new Promise<void>(resolve => setTimeout(() => resolve(), ms));
  });

async function mount(element: React.ReactElement) {
  const store = createAppStore(SIGNED_IN);
  let tree!: Tree;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(
      <Provider store={store}>
        <SafeAreaProvider>
          <AppStoreProvider>
            {element}
            <ToastHost />
          </AppStoreProvider>
        </SafeAreaProvider>
      </Provider>,
    );
  });
  await settle();
  return {store, tree, text: () => screenText(tree)};
}

const textOf = (node: ReactTestRenderer.ReactTestInstance | string): string =>
  typeof node === 'string' ? node : node.children.map(textOf).join('');
const press = async (tree: Tree, label: string) => {
  const found = tree.root.findAll(node => typeof node.props.onPress === 'function' && !node.props.disabled && textOf(node).includes(label));
  if (!found.length) {
    throw new Error(`Nothing to press with "${label}"`);
  }
  await ReactTestRenderer.act(async () => found[found.length - 1].props.onPress());
  await settle();
};
const input = (tree: Tree, label: string) =>
  tree.root.find(node => (node.type as any) === 'TextInput' && String(node.props.accessibilityLabel || '').startsWith(label));
const type = async (tree: Tree, label: string, value: string) => {
  await ReactTestRenderer.act(async () => input(tree, label).props.onChangeText(value));
};
const calls = (method: string, path: RegExp) => server.calls.filter(call => call.method === method && path.test(call.path));
const quote = (over: any = {}) => ({
  id: 'QV2-0001', old: 0, cust: 'SEV CLINIC', code: 'LEAD-2357', lead: 'LEAD-2357', v: 1, reqFor: 'Customer', sub: 'Test',
  basis: 'test', mv: null, ladder: null, val: 15000, by: 'Someone', on: '28 Nov 2026', st: 'Pending', note: 'awaiting approval',
  notes: {s: '', a: ''}, trail: [['28 Nov 2026', 'SALES', 'Submitted 1 line(s) for approval']],
  items: [{id: 1, code: 'BC004', kind: 'Test', t: 'Vitamin D (25-Hydroxy)', lp: 300, rp: 200, ck: 'vol', cn: 75, per: 'month', term: 12, note: '', st: 'Pending', rd: 1, cp: '', ccn: '', cper: '', cterm: '', cm: '', rnote: '', can_decide: true, needs_text: ''}],
  ...over,
});

test('the list, its tabs and its figures come from the server', async () => {
  server.quotes = [quote(), quote({id: 'QV2-0002', cust: 'CITY HOSPITAL', st: 'Approved'})];
  mockRoute = {name: 'Pricing'};
  const {tree, text} = await mount(<PricingScreen />);

  expect(calls('GET', /^\/quotes$/)[0].query).toMatchObject({page: '1', per_page: '20', sort: '-raised'});
  expect(text()).toContain('2 quotes');
  expect(text()).toContain('SEV CLINIC');
  expect(text()).toContain('CITY HOSPITAL');

  // The "Approved" tile filters the list to that status.
  await press(tree, 'approved or accepted');
  const last = calls('GET', /^\/quotes$/).pop()!;
  expect(last.query['filter[status]']).toBe('Approved');
  expect(text()).not.toContain('SEV CLINIC');

  await press(tree, 'CITY HOSPITAL');
  expect(mockNavigation.navigate).toHaveBeenCalledWith('Quote', {id: 'QV2-0002'});
  await ReactTestRenderer.act(async () => tree.unmount());
});

test('a new quote is started on the server for a customer with a client code', async () => {
  mockRoute = {name: 'NewQuote'};       // opens the list with the sheet up
  const {tree, text} = await mount(<PricingScreen />);

  // The website's "New request" list of customers.
  expect(calls('GET', /^\/quotes\/customers$/).some(call => call.query.for === 'pricing')).toBe(true);
  await press(tree, 'Start quote');
  expect(text()).toContain('Choose the customer.');
  expect(calls('POST', /^\/quotes$/)).toHaveLength(0);

  const customer = server.leads.find(lead => lead.st !== 'lost')!;
  await press(tree, customer.n);
  await press(tree, 'Start quote');
  await settle(200);

  expect(calls('POST', /^\/quotes$/)[0].body).toEqual({lead: customer.id, sub: 'Test'});
  expect(mockNavigation.navigate).toHaveBeenCalledWith('Quote', {id: 'QV2-0001'});
  await ReactTestRenderer.act(async () => tree.unmount());
});

test('from a lead, the draft is created first and the quote then opens', async () => {
  const lead = server.leads[0];
  mockRoute = {name: 'NewQuote', params: {lead: lead.id, cust: lead.n}};
  const {tree} = await mount(<NewQuoteScreen />);
  await settle(200);
  expect(calls('POST', /^\/quotes$/)[0].body).toMatchObject({lead: lead.id});
  expect(mockNavigation.replace).toHaveBeenCalledWith('Quote', {id: 'QV2-0001'});
  await ReactTestRenderer.act(async () => tree.unmount());
});

test('building a draft: tests are searched from the catalogue, then saved and sent', async () => {
  server.quotes = [quote({st: 'Draft', note: '', basis: 'test', items: [], val: 0, role: 'raiser'})];
  mockRoute = {name: 'Quote', params: {id: 'QV2-0001'}};
  const {tree, text} = await mount(<QuoteScreen />);

  expect(text()).toContain('You raised this quote');
  // Nothing is asked until two letters are typed and typing pauses.
  // The test search (calls with a search text) waits for two letters and a pause.
  const searches = () => calls('GET', /^\/catalogue\/items$/).filter(call => !!call.query.search);
  await type(tree, 'Test · search', 'v');
  await settle(450);
  expect(searches()).toHaveLength(0);
  await type(tree, 'Test · search', 'vitamin');
  await settle(800);
  await settle(50); // one more turn for the results to be drawn
  // As the website, Tests include profiles.
  expect(searches()[0].query).toMatchObject({search: 'vitamin', 'filter[kind]': 'Test,Profile'});
  expect(text()).toContain('Vitamin B12');

  // Picking fills the name and the L2L price from the catalogue.
  await press(tree, 'Vitamin D (25-Hydroxy)');
  expect(input(tree, 'Listed').props.value).toBe('300');
  // The picked item is remembered by its eDOS code.
  expect(text()).toContain('From the test list (BC004 · Serum)');

  await press(tree, '+ Add line');
  expect(text()).toContain('Enter the requested price.');
  await type(tree, 'Requested', '200');
  await type(tree, 'Tests *', '75');
  await press(tree, '+ Add line');
  expect(text()).toContain('1 line');

  // Submit saves what is on screen first, then sends it.
  await press(tree, 'Submit for approval');
  await settle(300);
  const saved = calls('PUT', /^\/quotes\/QV2-0001$/)[0].body;
  expect(saved).toMatchObject({basis: 'test'});
  expect(saved.items[0]).toMatchObject({code: 'BC004', t: 'Vitamin D (25-Hydroxy)', lp: 300, rp: 200, cn: 75, per: 'month', term: 12});
  // The app sends the content only: no status, no totals.
  expect(saved.st).toBeUndefined();
  expect(saved.items[0].st).toBeUndefined();
  expect(calls('POST', /\/actions$/)[0].body).toEqual({action: 'submit'});
  expect(text()).toContain('Sent for approval.');
  expect(text()).toContain('Withdraw to edit');
  await ReactTestRenderer.act(async () => tree.unmount());
});

test('as on the website: a test under several sample-type codes asks which sample type, or any', async () => {
  server.quotes = [quote({st: 'Draft', note: '', basis: 'test', items: [], val: 0, role: 'raiser'})];
  mockRoute = {name: 'Quote', params: {id: 'QV2-0001'}};
  const {tree, text} = await mount(<QuoteScreen />);

  await type(tree, 'Test · search', 'genexpert');
  await settle(800);
  await settle(50);
  // The Tests list is grouped: one option, its first code and how many sample types.
  const searches = calls('GET', /^\/catalogue\/items$/).filter(call => !!call.query.search);
  expect(searches[searches.length - 1].query).toMatchObject({search: 'genexpert', group: '1'});
  expect(text()).toContain('PR471 +1 · CBNAAT');
  expect(text()).toContain('2 sample types');

  // Picking it asks which sample type; Proceed with none chosen says what to do.
  await press(tree, 'GeneXpert MTB');
  expect(text()).toContain('Which sample type?');
  expect(text()).toContain('This test is listed under 2 codes, one for each sample type.');
  await press(tree, 'Proceed');
  expect(text()).toContain('Choose a sample type, or tick “Apply for any sample type”.');
  // "Any sample type": the price holds for every code of the test.
  await press(tree, 'Apply for any sample type');
  await press(tree, 'Proceed');
  expect(text()).not.toContain('Which sample type?');
  expect(input(tree, 'Listed').props.value).toBe('1800');
  expect(text()).toContain('any sample type');
  expect(text()).toContain('Any sample type: PR471, PR668');
  await type(tree, 'Requested', '1500');
  await type(tree, 'Tests *', '10');
  await press(tree, '+ Add line');
  expect(text()).toContain('1 line');
  expect(text()).toContain('🧪 Any sample type');

  // The same test for one sample type now is already on the quote (its code is one of the line's).
  await type(tree, 'Test · search', 'genexpert');
  await settle(800);
  await settle(50);
  await press(tree, 'GeneXpert MTB');
  await press(tree, 'Pus');
  await press(tree, 'Proceed');
  expect(text()).toContain('From the test list (PR668 · Pus)');
  await type(tree, 'Requested', '1500');
  await type(tree, 'Tests *', '10');
  await press(tree, '+ Add line');
  expect(text()).toContain('This test is already on the quote. Edit its line instead.');

  // Saved as the website keeps it.
  await press(tree, 'Save draft');
  await settle(300);
  const saved = calls('PUT', /^\/quotes\/QV2-0001$/)[0].body;
  expect(saved.items[0]).toMatchObject({code: 'PR471', t: 'GeneXpert MTB', anyS: true, alt: ['PR471', 'PR668'], mt: 'CBNAAT'});
  expect(saved.items[0].smp).toBeUndefined();
  await ReactTestRenderer.act(async () => tree.unmount());
});

test('an approver decides a line through the server; a reader can do nothing', async () => {
  server.quotes = [quote({role: 'approver', deciding: 'Admin · no limit'})];
  mockRoute = {name: 'Quote', params: {id: 'QV2-0001'}};
  const {store, tree, text} = await mount(<QuoteScreen />);

  expect(text()).toContain('You are deciding this quote');
  expect(text()).toContain('Deciding as Admin · no limit');
  expect(text()).not.toContain('Submit for approval');
  await press(tree, 'Approve');     // the line's own button
  await settle(200);
  expect(calls('POST', /\/actions$/)[0].body).toEqual({action: 'approve', line: 1});
  expect(text()).toContain('Approved.');
  expect(quotesApi.endpoints.quote.select({id: 'QV2-0001'})(store.getState()).data!.st).toBe('Approved');
  await ReactTestRenderer.act(async () => tree.unmount());

  server.quotes = [quote({role: 'viewer'})];
  const reader = await mount(<QuoteScreen />);
  expect(reader.text()).toContain('You can read this quote');
  expect(reader.tree.root.findAll(node => typeof node.props.onPress === 'function' && textOf(node) === 'Approve')).toHaveLength(0);
  await ReactTestRenderer.act(async () => reader.tree.unmount());
});

test('repeat within 6 months: the approver sees the earlier price, how it did and a suggestion', async () => {
  const second = {...quote().items[0], id: 2, code: 'HM001', t: 'CBC', lp: 250, rp: 180};
  server.quotes = [quote({role: 'approver', deciding: 'Admin · no limit', code: 'KA127HSCA', items: [quote().items[0], second]})];
  server.quoteChecks['QV2-0001'] = {
    code: 'KA127HSCA', months: ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], asOf: '2026-12-02',
    client: {fresh: true},
    tests: {
      'bc004|vitamin d (25-hydroxy)': {n: 1, act: 1, lo: 220, ty: 220, had: true,
        rep: {price: 220, on: '2026-09-02', days: 92, moAgo: 3, cmt: 50, ref: 'QN-1042', still: true, sinceN: 3, avgSince: 60, ach: 120}},
      'hm001|cbc': {n: 0, had: false, rep: null},
    },
    lines: [{k: 'bc004|vitamin d (25-hydroxy)', base: null}, {k: 'hm001|cbc', base: null}],
  };
  mockRoute = {name: 'Quote', params: {id: 'QV2-0001'}};
  const {tree, text} = await mount(<QuoteScreen />);
  await settle(200);

  expect(text()).toContain('Repeat within 6 months');
  expect(text()).toContain('Approved 3 months ago on QN-1042 · 2 Sep 2026 · still in force');
  expect(text()).toContain('Performed well');
  expect(text()).toContain('now asking 9% lower');
  expect(text()).toContain('Actual since: 60 / month (120%) against 50 committed — commitment exceeded.');
  expect(text()).toContain('Approve 75%');
  expect(text()).toContain('Reject 25%');
  expect(text()).toContain('Approving it again needs a reason.');
  // the other test was not given a special price in the 6 months
  expect(text()).toContain('Not a repeat');
  expect(text()).toContain('No special price on this test for this client in the 6 months before this request.');
  expect(text()).toContain('1 repeat within 6 months will stay pending: approve it on its line, with a reason.');

  // Approve on the repeat asks for a reason first; nothing is sent until it is given.
  const approveButtons = () => tree.root.findAll(node => typeof node.props.onPress === 'function' && textOf(node) === 'Approve');
  await ReactTestRenderer.act(async () => approveButtons()[0].props.onPress());
  await settle();
  expect(text()).toContain('Reason for approving a repeat within 6 months (required)');
  expect(calls('POST', /\/actions$/)).toHaveLength(0);
  await press(tree, 'Approve with reason');
  expect(text()).toContain('Add the reason for approving a repeat within 6 months.');
  expect(calls('POST', /\/actions$/)).toHaveLength(0);
  await type(tree, 'Reason for approving', 'Commitment exceeded: 60 a month against 50');
  await press(tree, 'Approve with reason');
  await settle(200);
  expect(calls('POST', /\/actions$/)[0].body).toEqual({action: 'approve', line: 1, reason: 'Commitment exceeded: 60 a month against 50'});

  // The line that is not a repeat is approved straight away.
  const cbc = approveButtons();
  await ReactTestRenderer.act(async () => cbc[cbc.length - 1].props.onPress());
  await settle(200);
  expect(calls('POST', /\/actions$/).map(call => call.body)).toContainEqual({action: 'approve', line: 2});
  await ReactTestRenderer.act(async () => tree.unmount());
});

test('TruCost for management: the target, the margin, where it is done, and in the repeat suggestion', async () => {
  const second = {...quote().items[0], id: 2, code: 'HM001', t: 'CBC', lp: 250, rp: 180, cn: 100};
  server.quotes = [quote({role: 'approver', deciding: 'Admin · no limit', code: 'KA127HSCA', items: [quote().items[0], second]})];
  const row = (target: number) => ({lab: 'BEG', labName: 'TrustLab - Begumpet NRL', target, cprt: 90, tcprt: 95, at: '2026-11-27', own: true});
  server.quoteChecks['QV2-0001'] = {
    code: 'KA127HSCA', months: [], asOf: '2026-12-02', cost: true,
    client: {fresh: true, lab: 'TL GUNTUR ANDHRA PRADESH'},
    tests: {
      'bc004|vitamin d (25-hydroxy)': {n: 1, had: true,
        rep: {price: 220, on: '2026-09-02', days: 92, moAgo: 3, cmt: 50, ref: 'QN-1042', still: true, sinceN: 3, avgSince: 60, ach: 120}},
      'hm001|cbc': {n: 0, had: false, rep: null},
    },
    lines: [
      {k: 'bc004|vitamin d (25-hydroxy)', base: null, route: {r: 'OH', at: 'begumpet', where: 'Outhouse · sent to Begumpet'}, tc: row(150)},
      {k: 'hm001|cbc', base: null, route: {r: 'OS', at: 'begumpet', where: 'Outsource · via Begumpet'}, tc: row(200)},
    ],
  };
  mockRoute = {name: 'Quote', params: {id: 'QV2-0001'}};
  const {tree, text} = await mount(<QuoteScreen />);
  await settle(200);

  expect(text()).toContain('TRUCOST TARGET');
  // Vitamin D: asked 200 over a 150 target
  expect(text()).toContain('▲ margin 25%');
  expect(text()).toContain('₹50 over target per test');
  expect(text()).toContain('OUTHOUSE');
  // CBC: asked 180 under a 200 target
  expect(text()).toContain('▼ margin −11%');
  expect(text()).toContain('−11% · −₹20 / test');
  expect(text()).toContain('Asked ₹180 is ₹20 below target');
  expect(text()).toContain('OUTSOURCE');
  // the card: 75 + 100 tests a month; cost 150×75 + 200×100 = 31,250 against 15,000 + 18,000 = 33,000
  expect(text()).toContain('TruCost · cost to the company');
  expect(text()).toContain("Client's lab GUNTUR ANDHRA PRADESH");
  expect(text()).toContain('₹31,250 → ₹33,000');
  expect(text()).toContain('5% · ₹1,750 / month');
  // the repeat suggestion weighs it: 50 + 30 − 5 + 10 = 85
  expect(text()).toContain('Approve 85%');
  expect(text()).toContain('at or above the TruCost target');
  await ReactTestRenderer.act(async () => tree.unmount());

  // Without `cost` (a salesperson or an approver who is not CMD) nothing of TruCost shows.
  server.quoteChecks['QV2-0001'] = {...server.quoteChecks['QV2-0001'], cost: false};
  const plain = await mount(<QuoteScreen />);
  await settle(200);
  expect(plain.text()).not.toContain('TRUCOST');
  expect(plain.text()).not.toContain('TruCost · cost to the company');
  await ReactTestRenderer.act(async () => plain.tree.unmount());
});

test('a step the server refuses shows its reason and changes nothing', async () => {
  server.quotes = [quote({role: 'approver'})];
  server.overrides['POST /quotes/QV2-0001/actions'] = [409, {success: false, message: 'Below your base price of ₹250. Counter at or above it, or reject.', code: 'below_floor'}];
  mockRoute = {name: 'Quote', params: {id: 'QV2-0001'}};
  const {store, tree, text} = await mount(<QuoteScreen />);

  await press(tree, 'Approve');
  await settle(200);
  expect(text()).toContain('Below your base price of ₹250. Counter at or above it, or reject.');
  expect(quotesApi.endpoints.quote.select({id: 'QV2-0001'})(store.getState()).data!.items[0].st).toBe('Pending');
  await ReactTestRenderer.act(async () => tree.unmount());
});

test('as on the website: deciding as, the line trail, eDOS picks, CYO and Save draft', async () => {
  const requested = {at: '2026-11-28 10:00', by: 'Someone', tier: 'TGM', r: 'S', a: 'requested', p: 200, cn: 75, per: 'month', term: 12};
  server.quotes = [
    quote({
      role: 'approver',
      deciding: 'AGM · up to 30% off L2L',
      items: [
        {...quote().items[0], hx: [requested]},
        // Beyond this approver's limit: the line says who it needs instead of showing the buttons.
        {...quote().items[0], id: 2, t: 'Vitamin B12', code: 'BC450', lp: 220, rp: 100, can_decide: false,
          needs_text: 'Needs CEO or above · 54.5% off L2L'},
      ],
    }),
  ];
  mockRoute = {name: 'Quote', params: {id: 'QV2-0001'}};
  const {tree, text} = await mount(<QuoteScreen />);

  // Each line shows its negotiation trail; opening it lists every step.
  expect(text()).toContain('Negotiation trail · 1 event');
  await press(tree, 'Negotiation trail');
  expect(text()).toContain('Requested  ₹200');
  expect(text()).toContain('Someone · TGM');

  // As the website: no position to pick, the approver's own position and limit are shown; a line
  // beyond the limit says who it needs, and "Approve all" counts only the lines this person can decide.
  expect(text()).toContain('Deciding as AGM · up to 30% off L2L');
  expect(text()).toContain('Needs CEO or above · 54.5% off L2L');
  expect(text()).toContain('Approve all you can (1)');
  // One line's buttons only (the line within the limit).
  expect(text().split('["Approve"]').length - 1).toBe(1);
  await ReactTestRenderer.act(async () => tree.unmount());

  // A draft: while eDOS answers, a test must be picked from its list; CYO is offered; Save draft marks the trail.
  server.quotes = [quote({st: 'Draft', note: '', basis: 'test', items: [], val: 0, role: 'raiser'})];
  const draft = await mount(<QuoteScreen />);
  await type(draft.tree, 'Test · search', 'Typed by hand');
  await type(draft.tree, 'Listed', '500');
  await type(draft.tree, 'Requested', '400');
  await type(draft.tree, 'Tests *', '5');
  await press(draft.tree, '+ Add line');
  expect(draft.text()).toContain('Pick it from the eDOS list so its code and L2L price are known.');
  // Create-your-own package: two or more tests ticked from the list; listed = the sum of their L2L prices.
  await press(draft.tree, 'CYO');
  expect(draft.text()).toContain('Pick two or more tests. The listed price is the sum of their L2L prices.');
  await type(draft.tree, 'Tests to include', 'vitamin');
  await settle(800);
  await settle(50);
  await press(draft.tree, 'Vitamin D (25-Hydroxy)');
  await type(draft.tree, 'Requested', '400');
  await type(draft.tree, 'Tests *', '5');
  await press(draft.tree, '+ Add line');
  expect(draft.text()).toContain('Tick at least two tests for the package.');
  await press(draft.tree, 'Vitamin B12');
  expect(draft.text()).toContain('2 tests · L2L total ₹520');
  await press(draft.tree, '+ Add line');
  expect(draft.text()).toContain('CYO: Vitamin D (25-Hydroxy) + Vitamin B12');
  await press(draft.tree, 'Save draft');
  await settle(200);
  const saved = calls('PUT', /^\/quotes\/QV2-0001$/).pop()!.body;
  expect(saved.save).toBe(true);
  expect(saved.items[0]).toMatchObject({
    kind: 'CYO',
    t: 'CYO: Vitamin D (25-Hydroxy) + Vitamin B12',
    lp: 520,
    tests: [
      {c: 'BC004', n: 'Vitamin D (25-Hydroxy)', lp: 300},
      {c: 'BC450', n: 'Vitamin B12', lp: 220},
    ],
  });
  expect(saved.items[0].code).toBeUndefined();
  await ReactTestRenderer.act(async () => draft.tree.unmount());
});

test("the customer's special prices, month by month", async () => {
  server.quotes = [quote({role: 'raiser'})];
  mockRoute = {name: 'Quote', params: {id: 'QV2-0001'}};
  const {tree, text} = await mount(<QuoteScreen />);
  await press(tree, 'Special prices given to this customer');
  await settle(200);
  expect(calls('GET', /^\/quotes\/history$/)[0].query).toMatchObject({code: 'LEAD-2357', name: 'SEV CLINIC'});
  // Approved prices first: the rejected old line is left out until "Every decision".
  expect(text()).toContain('Vitamin B12');
  expect(text()).toContain('Kept · 95%');
  expect(text()).not.toContain('HbA1c');
  await press(tree, 'Every decision');
  expect(text()).toContain('HbA1c');
  expect(text()).toContain('1 from the old application');
  await ReactTestRenderer.act(async () => tree.unmount());
});
