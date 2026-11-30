/** Add Test Request against a stand-in server: the desk, reviewing, the register and raising a draft. */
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

const mockNavigation = {navigate: jest.fn(), goBack: jest.fn(), addListener: jest.fn(() => jest.fn())};
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => mockNavigation,
  useRoute: () => ({name: 'TestReq'}),
}));

const TestRequestsScreen = require('../src/screens/testRequests/TestRequestsScreen').default;

let server: FakeServer;
beforeEach(() => {
  server = installFakeServer();
});

const settle = (ms = 80) =>
  ReactTestRenderer.act(async () => {
    await new Promise<void>(resolve => setTimeout(() => resolve(), ms));
  });

type Tree = ReactTestRenderer.ReactTestRenderer;
async function mount() {
  let tree!: Tree;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(
      <Provider store={createAppStore(SIGNED_IN)}>
        <SafeAreaProvider>
          <AppStoreProvider>
            <TestRequestsScreen />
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
const press = async (tree: Tree, label: string) => {
  const found = tree.root.findAll(node => typeof node.props.onPress === 'function' && !node.props.disabled && textOf(node).includes(label));
  if (!found.length) {
    throw new Error(`Nothing to press with "${label}"`);
  }
  const pick = [...found].sort((a, b) => textOf(a).length - textOf(b).length)[0];
  await ReactTestRenderer.act(async () => pick.props.onPress());
};
const pressLabel = (tree: Tree, label: string) =>
  ReactTestRenderer.act(async () =>
    tree.root.findAll(node => typeof node.props.onPress === 'function' && node.props.accessibilityLabel === label).pop()!.props.onPress(),
  );
const type = (tree: Tree, label: string, value: string) =>
  ReactTestRenderer.act(async () =>
    tree.root.find(node => (node.type as any) === 'TextInput' && node.props.accessibilityLabel === label).props.onChangeText(value),
  );
const sent = (method: string, path: RegExp) => server.calls.filter(call => call.method === method && path.test(call.path));
const unmount = (tree: Tree) => ReactTestRenderer.act(async () => tree.unmount());

test('my desk comes from the server: what I can review, with no demo desk switch', async () => {
  const {tree, text} = await mount();
  const first = server.calls.find(call => call.path === '/test-requests')!;
  expect(first.query).toMatchObject({include: 'full', 'filter[status]': 'live'});
  expect(text()).toContain('Reviewer (all desks)');
  expect(text().toLowerCase()).toContain('needs you now');
  expect(text()).toContain('Anti-TPO Panel');
  expect(text()).not.toContain('R. Krishnan');
  expect(text()).not.toContain('SAMPLE DATA');
  await unmount(tree);
});

test('a review needs a note to send back, and is sent to the server', async () => {
  const {tree, text} = await mount();
  await press(tree, 'Review');
  expect(text()).toContain('Your decision');
  expect(text()).toContain('recorded as a CMD decision');

  await press(tree, 'Send back to requestor');
  expect(text()).toContain('Add a short note so the requestor knows why.');
  expect(sent('POST', /actions$/)).toHaveLength(0);

  await type(tree, 'Note', 'Reagent rental quote is missing.');
  await press(tree, 'Send back to requestor');
  await settle(200);
  expect(sent('POST', /TPR-AB2CD\/actions$/)[0].body).toEqual({action: 'back', note: 'Reagent rental quote is missing.'});
  expect(text()).toContain('Sent back to the requestor');
  await unmount(tree);
});

test('the register is searched and filtered on the server', async () => {
  const {tree, text} = await mount();
  await press(tree, 'Register');
  await settle(200);
  const register = server.calls.filter(call => call.path === '/test-requests').pop()!;
  expect(register.query['filter[status]']).toBeUndefined();
  expect(text()).toContain('1 of 1 requests');

  await press(tree, 'Rejected');
  await settle(200);
  expect(server.calls.filter(call => call.path === '/test-requests').pop()!.query['filter[status]']).toBe('rejected');
  expect(text()).toContain('Nothing matches');
  await unmount(tree);
});

test('raising a request saves a draft on the server with the form\'s fields only', async () => {
  const {tree, text} = await mount();
  await pressLabel(tree, 'Raise a request');
  expect(text()).toContain('Raise a request');
  // The choices are the server's (a short list stays as chips, a long one is a dropdown).
  expect(text()).toContain('Outhoused to an external referral lab');

  await type(tree, 'Test / parameter / panel name *', 'Vitamin B12 Active');
  await press(tree, 'Save and close');
  await settle(200);
  const made = sent('POST', /^\/test-requests$/)[0].body;
  expect(made.name).toBe('Vitamin B12 Active');
  expect(Object.keys(made)).not.toContain('id');       // the server numbers it
  expect(Object.keys(made)).not.toContain('stage');
  expect(text()).toContain('Draft saved');
  await unmount(tree);
});

test('the form\'s dropdowns are the server\'s lists, and its pickers search the server', async () => {
  const {tree, text} = await mount();
  await pressLabel(tree, 'Raise a request');
  // Discipline, method and branch are dropdown lists filled from the Dropdown Master.
  const select = (label: string) => tree.root.findAll(node => node.props.label === label && Array.isArray(node.props.options))[0];
  expect(select('Discipline').props.options).toEqual(['Biochemistry', 'Immunology']);
  expect(select('Test method').props.options).toEqual(['Not specified — lab decides', 'CLIA', 'Other']);
  expect(select('Branch / territory').props.options).toEqual(['WARANGAL', 'NOIDA']);

  // An existing test is found in eDOS and fills the code and the name.
  await press(tree, 'Already in eDOS');
  await press(tree, 'Find it in eDOS');
  await type(tree, 'Search test name or code', 'cbc');
  await settle(800);
  const lookup = server.calls.filter(call => call.path === '/catalogue/items').pop()!;
  expect(lookup.query.search).toBe('cbc');
  await settle(300);
  await press(tree, 'CBC Profile');
  expect(text()).toContain('PR099');
  await unmount(tree);
});
