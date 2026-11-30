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
  items: [{id: 1, code: 'BC004', kind: 'Test', t: 'Vitamin D (25-Hydroxy)', lp: 300, rp: 200, ck: 'vol', cn: 75, per: 'month', term: 12, note: '', st: 'Pending', rd: 1, cp: '', ccn: '', cper: '', cterm: '', cm: '', rnote: ''}],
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

test('a new quote is started on the server for one of the person’s own customers', async () => {
  mockRoute = {name: 'NewQuote'};       // opens the list with the sheet up
  const {tree, text} = await mount(<PricingScreen />);

  expect(calls('GET', /^\/quotes\/customers$/).length).toBeGreaterThan(0);
  await press(tree, 'Start quote');
  expect(text()).toContain('Choose the customer or lead.');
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
  await type(tree, 'Test · search', 'v');
  await settle(450);
  expect(calls('GET', /^\/catalogue\/items$/)).toHaveLength(0);
  await type(tree, 'Test · search', 'vitamin');
  await settle(800);
  await settle(50); // one more turn for the results to be drawn
  expect(calls('GET', /^\/catalogue\/items$/)[0].query).toMatchObject({search: 'vitamin', 'filter[kind]': 'Test'});
  expect(text()).toContain('Vitamin B12');

  // Picking fills the name and the L2L price from the catalogue.
  await press(tree, 'Vitamin D (25-Hydroxy)');
  expect(input(tree, 'Listed').props.value).toBe('300');
  // The picked item is remembered by its eDOS code.
  expect(text()).toContain('From the test list (');
  expect(text()).toContain('"BC004"');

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

test('an approver decides a line through the server; a reader can do nothing', async () => {
  server.quotes = [quote({role: 'approver'})];
  mockRoute = {name: 'Quote', params: {id: 'QV2-0001'}};
  const {store, tree, text} = await mount(<QuoteScreen />);

  expect(text()).toContain('You are deciding this quote as CMD');
  expect(text()).not.toContain('Submit for approval');
  await press(tree, 'Approve');     // the line's own button
  await settle(200);
  expect(calls('POST', /\/actions$/)[0].body).toEqual({action: 'approve', line: 1});
  expect(text()).toContain('Approved.');
  expect(quotesApi.endpoints.quote.select('QV2-0001')(store.getState()).data!.st).toBe('Approved');
  await ReactTestRenderer.act(async () => tree.unmount());

  server.quotes = [quote({role: 'viewer'})];
  const reader = await mount(<QuoteScreen />);
  expect(reader.text()).toContain('You can read this quote');
  expect(reader.tree.root.findAll(node => typeof node.props.onPress === 'function' && textOf(node) === 'Approve')).toHaveLength(0);
  await ReactTestRenderer.act(async () => reader.tree.unmount());
});

test('a step the server refuses shows its reason and changes nothing', async () => {
  server.quotes = [quote({role: 'approver'})];
  server.overrides['POST /quotes/QV2-0001/actions'] = [409, {success: false, message: 'Below your base price of ₹250. Counter at or above it, or reject.', code: 'below_floor'}];
  mockRoute = {name: 'Quote', params: {id: 'QV2-0001'}};
  const {store, tree, text} = await mount(<QuoteScreen />);

  await press(tree, 'Approve');
  await settle(200);
  expect(text()).toContain('Below your base price of ₹250. Counter at or above it, or reject.');
  expect(quotesApi.endpoints.quote.select('QV2-0001')(store.getState()).data!.items[0].st).toBe('Pending');
  await ReactTestRenderer.act(async () => tree.unmount());
});
