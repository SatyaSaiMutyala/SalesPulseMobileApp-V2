/** Partnering requests against a stand-in server: the list, the approval queue, deciding and raising a draft. */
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
  useRoute: () => ({name: 'Partner'}),
}));

const PartnerScreen = require('../src/screens/partnering/PartnerScreen').default;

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
            <PartnerScreen />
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

test('the list and its counts come from the server, with no demo role switch', async () => {
  const {tree, text} = await mount();
  expect(sent('GET', /^\/partner-requests\/options$/)).toHaveLength(1);
  expect(text()).toContain('Kompally Shop-in-Shop');
  expect(text()).toContain('4 of 4 requests');
  expect(text()).not.toContain('VIEW AS');
  expect(text()).not.toContain('sample requests');
  await unmount(tree);
});

test('status, format and search are sent to the server', async () => {
  const {tree, text} = await mount();
  await press(tree, 'Sanctioned');
  await settle(200);
  expect(server.calls.filter(call => call.path === '/partner-requests').pop()!.query['filter[status]']).toBe('Sanctioned');
  expect(text()).toContain('1 of 1 requests');
  expect(text()).not.toContain('Kompally Shop-in-Shop');

  await type(tree, 'Search request, location or city', 'vizag');
  await settle(700);
  expect(server.calls.filter(call => call.path === '/partner-requests').pop()!.query.search).toBe('vizag');
  await unmount(tree);
});

test('an approver decides for the desk: a return needs a note, and goes to the server', async () => {
  const {tree, text} = await mount();
  await press(tree, 'Approval queue');
  await settle(200);
  expect(text().toLowerCase()).toContain('awaiting your decision · 2');
  await press(tree, 'Kompally Shop-in-Shop');
  expect(text()).toContain('This is with the CGO. You can decide for them');

  await press(tree, 'Return for rework');
  expect(text()).toContain('A note is required for this decision');
  expect(sent('POST', /actions$/)).toHaveLength(0);

  await type(tree, 'Decision note', 'Rent is not confirmed by the landlord.');
  await press(tree, 'Return for rework');
  await settle(200);
  expect(sent('POST', /\/partner-requests\/50\/actions$/)[0].body).toEqual({action: 'return', note: 'Rent is not confirmed by the landlord.'});
  expect(text()).toContain('Returned');
  expect(text()).not.toContain('Return for rework');
  await unmount(tree);
});

test('a new request is stored only when saved, and then carries the server\'s number', async () => {
  const {tree, text} = await mount();
  await pressLabel(tree, 'New partnering request');
  expect(text()).toContain('Not saved yet');
  expect(sent('POST', /^\/partner-requests$/)).toHaveLength(0);

  await type(tree, 'Proposal title', 'Karimnagar Collection Centre');
  await press(tree, 'Save draft');
  await settle(200);
  const made = sent('POST', /^\/partner-requests$/)[0].body;
  expect(made).toMatchObject({f: 'CC', title: 'Karimnagar Collection Centre'});
  expect(made.id).toBeUndefined();
  expect(made.ev).toBeUndefined();
  expect(text()).toContain('SP365/CAPEX/CC/2026/0051');

  // The next save changes that request, it does not make another.
  await type(tree, 'Proposal title', 'Karimnagar CC');
  await press(tree, 'Save draft');
  await settle(200);
  expect(sent('POST', /^\/partner-requests$/)).toHaveLength(1);
  expect(sent('PUT', /\/partner-requests\/51$/)[0].body.title).toBe('Karimnagar CC');
  await unmount(tree);
});

test('a refused save keeps the form open and says why', async () => {
  server.overrides['POST /partner-requests'] = [422, {success: false, message: 'Enter a number of zero or more.', code: 'validation_failed'}];
  const {tree, text} = await mount();
  await pressLabel(tree, 'New partnering request');
  await press(tree, 'Save draft');
  await settle(200);
  expect(text()).toContain('Enter a number of zero or more.');
  expect(text()).toContain('Not saved yet');
  await unmount(tree);
});
