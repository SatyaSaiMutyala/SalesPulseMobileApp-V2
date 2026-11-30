/** Expenses against a stand-in server: the month, a person's days, and holding a payment. */
import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {Provider} from 'react-redux';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {ToastHost} from '../src/components/ui';
import {createAppStore} from '../src/store';
import {AppStoreProvider} from '../src/store/AppStore';
import {FakeServer, installFakeServer} from './helpers/fakeServer';
import {SIGNED_IN, USER} from './helpers/session';
import {screenText} from './helpers/text';

const mockNavigation = {navigate: jest.fn(), goBack: jest.fn(), addListener: jest.fn(() => jest.fn())};
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => mockNavigation,
  useRoute: () => ({name: 'Expenses'}),
}));

const ExpensesScreen = require('../src/screens/expenses/ExpensesScreen').default;

let server: FakeServer;
beforeEach(() => {
  server = installFakeServer();
});

const settle = (ms = 80) =>
  ReactTestRenderer.act(async () => {
    await new Promise<void>(resolve => setTimeout(() => resolve(), ms));
  });

type Tree = ReactTestRenderer.ReactTestRenderer;
async function mount(state: any = SIGNED_IN) {
  let tree!: Tree;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(
      <Provider store={createAppStore(state)}>
        <SafeAreaProvider>
          <AppStoreProvider>
            <ExpensesScreen />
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

const pressLabel = (tree: Tree, label: string) =>
  ReactTestRenderer.act(async () =>
    tree.root.findAll(node => typeof node.props.onPress === 'function' && node.props.accessibilityLabel === label).pop()!.props.onPress(),
  );
const switchOf = (tree: Tree, label: string) =>
  tree.root.findAll(node => typeof node.props.onValueChange === 'function' && node.props.accessibilityLabel === label).pop()!;
const unmount = (tree: Tree) => ReactTestRenderer.act(async () => tree.unmount());

test('the month, its totals and the policy come from the server', async () => {
  const {tree, text} = await mount();
  expect(server.calls.find(call => call.path === '/expenses')!.query).toEqual({per_page: '100'});
  expect(text()).toContain('Employee summary — November 2026');
  expect(text()).toContain('Gururaja P Devadiga');
  expect(text()).toContain('₹437.50');
  expect(text()).toContain('As per policy TDPL/HR/POL-026');
  expect(text()).toContain('75% of daily rate');
  expect(text()).toContain('TOTAL — 2 EMPLOYEES');
  expect(text()).not.toContain('SAMPLE DATA');
  await unmount(tree);
});

test("opening a person shows the month's days, then each call of the day", async () => {
  const {tree, text} = await mount();
  await pressLabel(tree, 'Open Gururaja P Devadiga');
  await settle(200);
  await settle(100);
  expect(server.calls.find(call => call.path === '/expenses/person')!.query).toEqual({month: '2026-11', employee: 'TLE0388'});
  expect(text()).toContain('Friday, 20 Nov 2026');
  expect(text()).toContain('Headquarters day');
  expect(text()).toContain('CLINIC 1');
  expect(text()).toContain('Dr. Rao');
  expect(text()).toContain('Checked in 09:05 AM (+5 min)');

  // Another filed day of the month.
  await pressLabel(tree, '21 November, 6 calls');
  expect(text()).toContain('Saturday, 21 Nov 2026');
  expect(text()).toContain('Ex-HQ day');
  await unmount(tree);
});

test('management holds and releases a payment through the server', async () => {
  const {tree, text} = await mount();
  await ReactTestRenderer.act(async () => switchOf(tree, 'Hold Gururaja P Devadiga').props.onValueChange(true));
  await settle(200);
  await settle(100);
  const sent = server.calls.find(call => call.path === '/expenses/hold')!;
  expect([sent.method, sent.body]).toEqual(['PUT', {month: '2026-11', employee: 'TLE0388', hold: true}]);
  expect(text()).toContain('Gururaja P Devadiga held');
  expect(text()).toContain('ON HOLD');
  expect(text()).toContain('₹437.50 on hold');

  await ReactTestRenderer.act(async () => switchOf(tree, 'Hold all employees').props.onValueChange(true));
  await settle(200);
  expect(server.calls.filter(call => call.path === '/expenses/hold').pop()!.body).toEqual({month: '2026-11', all: true, hold: true});
  await unmount(tree);
});

test('someone who is not management sees the amounts but cannot hold', async () => {
  const sales = {...USER, role: 'sales', is_management: false};
  (USER as any).role = 'sales';
  try {
    const {tree, text} = await mount({auth: {...SIGNED_IN.auth, user: sales}});
    expect(text()).toContain('₹437.50');
    expect(switchOf(tree, 'Hold Gururaja P Devadiga').props.disabled).toBe(true);
    expect(tree.root.findAll(node => node.props.accessibilityLabel === 'Hold all employees')).toHaveLength(0);
    await unmount(tree);
  } finally {
    (USER as any).role = 'mgmt';
  }
});
