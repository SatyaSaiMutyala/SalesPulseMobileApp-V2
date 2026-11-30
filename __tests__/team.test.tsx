/** My Team against a stand-in server: the directory, its flags and filters, and the reporting tree. */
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
  useRoute: () => ({name: 'Team'}),
}));

const TeamScreen = require('../src/screens/team/TeamScreen').default;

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
            <TeamScreen />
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
const lists = () => server.calls.filter(call => call.path === '/team');
const unmount = (tree: Tree) => ReactTestRenderer.act(async () => tree.unmount());

test('the directory and its tiles come from the server', async () => {
  const {tree, text} = await mount();
  expect(lists()[0].query).toEqual({page: '1', per_page: '30'});
  expect(text()).toContain('4 of 4 in your team');
  expect(text()).toContain('Gururaja P Devadiga');
  expect(text()).toContain('TLE0388 · duplicate · Territory Growth Manager');
  expect(text()).toContain('Location not set');
  expect(text()).toContain('Showing 4 of 4 members');
  expect(text()).not.toContain('Sample data');
  await unmount(tree);
});

test('search, the flag tiles and the designation filter are sent to the server', async () => {
  const {tree, text} = await mount();
  const box = tree.root.find(node => (node.type as any) === 'TextInput' && /Name, ID/.test(node.props.placeholder || ''));
  await ReactTestRenderer.act(async () => box.props.onChangeText('udupi'));
  await settle(600);
  await settle(100);
  expect(lists().pop()!.query).toMatchObject({search: 'udupi'});
  expect(text()).toContain('1 of 4 in your team');

  await press(tree, 'Reset');
  await settle(600);
  await press(tree, 'MISSING DETAILS');
  await settle(200);
  expect(lists().pop()!.query['filter[flag]']).toBe('miss');
  expect(text()).toContain('Showing only members with missing details');

  // The designations offered are the server's.
  await press(tree, 'MISSING DETAILS');
  await press(tree, 'Filters');
  await press(tree, 'Area Growth Manager');
  await press(tree, 'Apply');
  await settle(200);
  expect(lists().pop()!.query['filter[role]']).toBe('Area Growth Manager');
  await unmount(tree);
});

test('the hierarchy and a member\'s reporting lines come from the tree', async () => {
  const {tree, text} = await mount();
  expect(server.calls.some(call => call.path === '/team/tree')).toBe(true);
  await press(tree, 'My Hierarchy');
  // Everything is open to start with: the whole chain shows.
  expect(text()).toContain('Venkata Suman');
  expect(text()).toContain('Mohd Yasser');
  expect(text()).not.toContain('my assumption');

  await press(tree, 'Gururaja P Devadiga');
  expect(text()).toContain('REPORTS TO');
  expect(text()).toContain('This ID (TLE0388) is also used by Mohd Yasser. IDs should be unique.');
  expect(text()).toContain('DIRECT REPORTS');
  await unmount(tree);
});
