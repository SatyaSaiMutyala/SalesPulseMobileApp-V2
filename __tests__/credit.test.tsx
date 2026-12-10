/** Credit limit: the card on a postpaid customer, the increase request, and the approver's decision. */
import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {Provider} from 'react-redux';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {ToastHost} from '../src/components/ui';
import {createAppStore} from '../src/store';
import {AppStoreProvider} from '../src/store/AppStore';
import {FakeServer, installFakeServer} from './helpers/fakeServer';
import {SIGNED_IN} from './helpers/session';
import {screenText} from './helpers/text';

let mockRoute: any = {name: 'CreditLimit', params: {id: 'CLR-1001'}};
const mockNavigation = {navigate: jest.fn(), goBack: jest.fn(), addListener: jest.fn(() => jest.fn())};
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => mockNavigation,
  useRoute: () => mockRoute,
}));

const {CreditLimitCard} = require('../src/screens/pipeline/record/CreditLimitCard');
const CreditLimitScreen = require('../src/screens/credit/CreditLimitScreen').default;

let server: FakeServer;
const policy = {id: '', d: '2026-04-10', from: 0, to: 25000, by: 'System', ap: 'Policy', st: 'Approved',
  why: 'Starting limit given with client code TS301HSPP'};
const card = (over: any = {}) => ({
  lead: 'LEAD-1', cust: 'SRI CHAKRA HOSPITAL', code: 'TS301HSPP', postpaid: true, limit: 25000, start: 25000,
  out: 20000, od: 5000, used: 80, avg: 40000, dtp: 21, pending: null, history: [policy], can_request: true,
  reasons: ['Monthly billing has crossed the limit', 'Other'], ...over,
});
const pending = {id: 'CLR-1001', lead: 'LEAD-1', cust: 'SRI CHAKRA HOSPITAL', code: 'TS301HSPP', d: '2026-12-05', from: 25000, to: 60000,
  rs: 'Other', nt: 'Busy', why: 'Other — Busy', by: 'K Balaji', ap: 'Area Manager', st: 'Pending approval', dd: null, dby: null, an: null};

beforeEach(() => {
  server = installFakeServer();
  server.overrides['GET /leads/LEAD-1/credit'] = [200, {success: true, message: 'Loaded.', data: card()}];
});

const settle = (ms = 80) =>
  ReactTestRenderer.act(async () => {
    await new Promise<void>(resolve => setTimeout(() => resolve(), ms));
  });

async function mount(node: React.ReactElement) {
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(
      <Provider store={createAppStore(SIGNED_IN)}>
        <SafeAreaProvider>
          <AppStoreProvider>
            {node}
            <ToastHost />
          </AppStoreProvider>
        </SafeAreaProvider>
      </Provider>,
    );
  });
  await settle();
  await settle();
  return {tree, text: () => screenText(tree)};
}
const textOf = (node: ReactTestRenderer.ReactTestInstance | string): string =>
  typeof node === 'string' ? node : node.children.map(textOf).join('');
const press = async (tree: ReactTestRenderer.ReactTestRenderer, label: string) => {
  const found = tree.root.findAll(n => typeof n.props.onPress === 'function' && textOf(n).includes(label));
  if (!found.length) {
    throw new Error(`Nothing to press with "${label}"`);
  }
  await ReactTestRenderer.act(async () => found[found.length - 1].props.onPress());
  await settle();
};
const input = (tree: ReactTestRenderer.ReactTestRenderer, label: string) =>
  tree.root.find(n => (n.type as any) === 'TextInput' && String(n.props.accessibilityLabel || '').startsWith(label));

test('a postpaid customer shows the limit, its use, the policy and the history', async () => {
  const {tree, text} = await mount(<CreditLimitCard lead={{id: 'LEAD-1'}} />);
  const t = text();
  expect(t).toContain('₹25,000');
  expect(t).toContain('₹20,000 outstanding (80% used)');
  expect(t).toContain('₹5,000 overdue');
  expect(t).toContain('Every client code starts with ₹25,000');
  expect(t).toContain('Starting limit given with client code TS301HSPP');
  expect(t).toContain('↑ Request limit increase');
  await ReactTestRenderer.act(async () => tree.unmount());
});

test('requesting an increase checks the amount and the reason, then sends it', async () => {
  server.overrides['POST /leads/LEAD-1/credit'] = [201, {success: true, message: 'Request CLR-1001 sent to the Area Manager.',
    data: {request: pending, card: card({pending, can_request: false})}}];
  const {tree, text} = await mount(<CreditLimitCard lead={{id: 'LEAD-1'}} />);
  await press(tree, '↑ Request limit increase');
  await ReactTestRenderer.act(async () => input(tree, 'New limit').props.onChangeText('20000'));
  await press(tree, 'Send for approval');
  expect(text()).toContain('The new limit must be more than the current limit of ₹25,000.');

  await ReactTestRenderer.act(async () => input(tree, 'New limit').props.onChangeText('60000'));
  expect(text()).toContain('₹35,000 added · goes to the Area Manager');
  await press(tree, 'Send for approval');
  expect(text()).toContain('Select a reason.');
  expect(server.calls.filter(c => c.method === 'POST')).toHaveLength(0);
  await ReactTestRenderer.act(async () => input(tree, 'New limit').props.onChangeText('80000'));
  expect(text()).toContain('₹55,000 added · goes to the Regional Manager');
  await ReactTestRenderer.act(async () => input(tree, 'New limit').props.onChangeText('60000'));
  // pick the reason through the select's onChange
  const select = tree.root.findAll(n => n.props.label === 'Why *' && typeof n.props.onChange === 'function')[0];
  await ReactTestRenderer.act(async () => select.props.onChange('Monthly billing has crossed the limit'));
  await press(tree, 'Send for approval');
  await settle(200);
  const sent = server.calls.find(c => c.method === 'POST' && c.path === '/leads/LEAD-1/credit')!;
  expect(sent.body).toEqual({to: 60000, rs: 'Monthly billing has crossed the limit'});
  expect(text()).toContain('Request CLR-1001 sent to the Area Manager.');
  await ReactTestRenderer.act(async () => tree.unmount());
});

test('the approver opens the request and approves it with a note', async () => {
  mockRoute = {name: 'CreditLimit', params: {id: 'CLR-1001'}};
  server.overrides['GET /credit-limits/CLR-1001'] = [200, {success: true, message: 'Loaded.',
    data: {request: {...pending, can: {decide: true}}, card: card({pending})}}];
  server.overrides['POST /credit-limits/CLR-1001/decision'] = [200, {success: true, message: 'Approved. The new limit is ₹60,000.',
    data: {request: {...pending, st: 'Approved', dby: 'Asha Area', an: 'Pays on time', can: {decide: false}}, card: card({limit: 60000})}}];
  const {tree, text} = await mount(<CreditLimitScreen />);
  expect(text()).toContain('₹25,000 → ₹60,000');
  expect(text()).toContain('₹35,000 added · with the Area Manager');
  expect(text()).toContain('Why: Other — Busy');
  await ReactTestRenderer.act(async () => input(tree, 'Approver note').props.onChangeText('Pays on time'));
  await press(tree, 'Approve');
  await settle(200);
  expect(server.calls.find(c => c.method === 'POST')!.body).toEqual({st: 'Approved', an: 'Pays on time'});
  expect(text()).toContain('Approved. The new limit is ₹60,000.');
  await ReactTestRenderer.act(async () => tree.unmount());
});

test('Requests → Credit Limit Increase lists my requests and raises a new one for a picked client', async () => {
  const CreditRequestsScreen = require('../src/screens/credit/CreditRequestsScreen').default;
  const meta = (total: number) => ({page: 1, per_page: 20, total, last_page: 1, has_more: false});
  server.overrides['GET /credit-limits'] = [200, {success: true, message: 'Loaded.', data: [pending], meta: meta(1),
    counts: {all: 1, 'Pending approval': 1, Approved: 0, Declined: 0}}];
  server.overrides['GET /credit-limits/accounts'] = [200, {success: true, message: 'Loaded.', meta: meta(1),
    data: [{lead: 'LEAD-1', cust: 'SRI CHAKRA HOSPITAL', code: 'TS301HSPP', city: 'Hyderabad', limit: 25000, pending: null}]}];
  server.overrides['POST /leads/LEAD-1/credit'] = [201, {success: true, message: 'Request CLR-1002 sent to the Area Manager.',
    data: {request: {...pending, id: 'CLR-1002'}, card: card({pending, can_request: false})}}];
  mockNavigation.navigate.mockClear();

  const {tree, text} = await mount(<CreditRequestsScreen />);
  expect(text()).toContain('1 pending · 1 raised');
  expect(text()).toContain('SRI CHAKRA HOSPITAL');
  expect(text()).toContain('₹25,000 → ₹60,000');
  expect(text()).toContain('With the Area Manager');
  await press(tree, '₹25,000 → ₹60,000');
  expect(mockNavigation.navigate).toHaveBeenCalledWith('CreditLimit', {id: 'CLR-1001'});

  // New request: choose the client first, then the same form as on the client's card.
  await press(tree, 'New request');
  await press(tree, 'Send for approval');
  expect(text()).toContain('Choose the client.');
  // The client dropdown lists only this person's own postpaid clients (from the server).
  const clients = tree.root.findAll(n => n.props.label === 'Client *' && typeof n.props.onChange === 'function')[0];
  expect(clients.props.options).toEqual([
    {label: 'SRI CHAKRA HOSPITAL', value: 'LEAD-1', note: 'TS301HSPP · Hyderabad · limit ₹25,000'},
  ]);
  expect(server.calls.find(c => c.path === '/credit-limits/accounts')!.query.per_page).toBe('100');
  await ReactTestRenderer.act(async () => clients.props.onChange('LEAD-1'));
  await settle(150);
  expect(text()).toContain('SRI CHAKRA HOSPITAL · TS301HSPP · current limit ₹25,000');
  await ReactTestRenderer.act(async () => input(tree, 'New limit').props.onChangeText('60000'));
  const select = tree.root.findAll(n => n.props.label === 'Why *' && typeof n.props.onChange === 'function')[0];
  await ReactTestRenderer.act(async () => select.props.onChange('Other'));
  await press(tree, 'Send for approval');
  await settle(200);
  expect(server.calls.find(c => c.method === 'POST' && c.path === '/leads/LEAD-1/credit')!.body).toEqual({to: 60000, rs: 'Other'});
  expect(text()).toContain('Request CLR-1002 sent to the Area Manager.');
  await ReactTestRenderer.act(async () => tree.unmount());
  await settle(600); // let the search box's pause and the snackbar finish
});

test('an approver switches the same Credit Limit screen to "Waiting for me" and opens one to decide', async () => {
  const CreditRequestsScreen = require('../src/screens/credit/CreditRequestsScreen').default;
  const meta = (total: number) => ({page: 1, per_page: 20, total, last_page: 1, has_more: false});
  const mine = [200, {success: true, message: 'Loaded.', data: [], meta: meta(0),
    counts: {all: 0, 'Pending approval': 0, Approved: 0, Declined: 0, todo: 1, can_decide: 1}}];
  const todo = [200, {success: true, message: 'Loaded.', data: [{...pending, can: {decide: true}}], meta: meta(1),
    counts: {all: 1, 'Pending approval': 1, Approved: 0, Declined: 0, todo: 1, can_decide: 1}}];
  server.overrides['GET /credit-limits'] = mine as any;
  mockNavigation.navigate.mockClear();
  mockRoute = {name: 'CreditRequests', params: {}};

  const {tree, text} = await mount(<CreditRequestsScreen />);
  expect(text()).toContain('Raised by me');
  expect(text()).toContain('Waiting for me (1)');
  server.overrides['GET /credit-limits'] = todo as any;
  await press(tree, 'Waiting for me');
  await settle(150);
  const asked = server.calls.filter(c => c.path === '/credit-limits').pop()!;
  expect(asked.query['filter[view]']).toBe('todo');
  expect(asked.query['filter[status]']).toBe('Pending approval');
  expect(text()).toContain('1 waiting for you');
  expect(text()).toContain('raised by K Balaji');
  await press(tree, '₹25,000 → ₹60,000');
  expect(mockNavigation.navigate).toHaveBeenCalledWith('CreditLimit', {id: 'CLR-1001'});
  await ReactTestRenderer.act(async () => tree.unmount());
  await settle(600);
});

test('a sales person sees no "Waiting for me"', async () => {
  const CreditRequestsScreen = require('../src/screens/credit/CreditRequestsScreen').default;
  server.overrides['GET /credit-limits'] = [200, {success: true, message: 'Loaded.', data: [],
    meta: {page: 1, per_page: 20, total: 0, last_page: 1, has_more: false},
    counts: {all: 0, 'Pending approval': 0, Approved: 0, Declined: 0, todo: 0, can_decide: 0}}];
  mockRoute = {name: 'CreditRequests', params: {}};
  const {tree, text} = await mount(<CreditRequestsScreen />);
  expect(text()).not.toContain('Waiting for me');
  expect(text()).toContain('No credit limit requests yet.');
  await ReactTestRenderer.act(async () => tree.unmount());
  await settle(600);
});
