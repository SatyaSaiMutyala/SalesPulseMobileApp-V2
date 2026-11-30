/** Approvals against a stand-in server: one inbox across the modules, opening the item's own screen. */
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
  useRoute: () => ({name: 'Approvals'}),
}));

const {ApprovalsScreen} = require('../src/screens/approvals/ApprovalsScreen');

let server: FakeServer;
beforeEach(() => {
  server = installFakeServer();
  jest.clearAllMocks();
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
            <ApprovalsScreen />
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
  const found = tree.root.findAll(node => typeof node.props.onPress === 'function' && textOf(node).includes(label));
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
const lists = () => server.calls.filter(call => call.path === '/approvals');
const unmount = (tree: Tree) => ReactTestRenderer.act(async () => tree.unmount());

test('everything waiting comes from the server, with what is needed for each', async () => {
  const {tree, text} = await mount();
  expect(lists()[0].query).toEqual({page: '1', per_page: '20'});
  expect(text()).toContain('4 waiting for you');
  expect(text()).toContain('Thyroid screening');
  expect(text()).toContain('Decide the camp request');
  expect(text()).toContain('Verify the contract');
  expect(text()).toContain('Answer the counter-offer');
  expect(text()).toContain('₹13,600 cost');
  expect(text()).not.toContain('SAMPLE DATA');
  await unmount(tree);
});

test('a tab and the search are sent to the server', async () => {
  const {tree, text} = await mount();
  await pressLabel(tree, 'Camp requests tab');
  await settle(200);
  expect(lists().pop()!.query['filter[kind]']).toBe('camp');
  expect(text()).not.toContain('SEV CLINIC');

  const box = tree.root.find(node => (node.type as any) === 'TextInput' && /Search number/.test(node.props.placeholder || ''));
  await pressLabel(tree, 'All tab');
  await ReactTestRenderer.act(async () => box.props.onChangeText('sev'));
  await settle(600);
  await settle(100);
  expect(lists().pop()!.query).toMatchObject({search: 'sev'});
  expect(text()).toContain('1 waiting for you');
  await unmount(tree);
});

test('tapping an item opens its own screen, where the decision is made', async () => {
  const {tree} = await mount();
  await press(tree, 'Thyroid screening');
  expect(mockNavigation.navigate).toHaveBeenLastCalledWith('Camp', {id: 'CR-0002'});
  await press(tree, 'SEV CLINIC');
  expect(mockNavigation.navigate).toHaveBeenLastCalledWith('Lead', {id: 'LEAD-1'});
  await press(tree, 'CITY HOSPITAL');
  expect(mockNavigation.navigate).toHaveBeenLastCalledWith('Quote', {id: 'QV2-0001'});
  await unmount(tree);
});
