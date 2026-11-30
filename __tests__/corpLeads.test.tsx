/** Corporate leads against a stand-in server: the list, the form's choices, saving and converting. */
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
  useRoute: () => ({name: 'CorpLeads'}),
}));

const CorpLeadsScreen = require('../src/screens/corporate/CorpLeadsScreen').default;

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
            <CorpLeadsScreen />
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

test('leads, tabs and tiles come from the server', async () => {
  const {tree, text} = await mount();
  expect(text()).toContain('2 open leads');
  expect(text()).toContain('Acme Motors Ltd');
  expect(text()).toContain('Anita Rao');
  expect(text()).toContain('5.8K');
  // The source tabs are the server's list, not a built-in one.
  expect(text()).toContain('Tender');
  expect(text()).not.toContain('Outbound');
  await unmount(tree);
});

test('with no leads the screen says so: nothing is made up', async () => {
  server.corpLeads = [];
  const {tree, text} = await mount();
  expect(text()).toContain('0 open leads');
  expect(text()).toContain('No corporate leads yet.');
  await unmount(tree);
});

test('source, sort and search are sent to the server', async () => {
  const {tree, text} = await mount();
  const last = () => server.calls.filter(call => call.path === '/corp-leads').pop()!.query;
  expect(last().sort).toBe('-score');

  await press(tree, 'Broker');
  await settle(200);
  expect(last()['filter[source]']).toBe('Broker');
  expect(text()).not.toContain('Acme Motors Ltd');

  await press(tree, 'Sort: Name');
  await settle(200);
  expect(last().sort).toBe('name');

  await type(tree, 'Search employer or contact', 'zen');
  await settle(700);
  expect(last().search).toBe('zen');
  await unmount(tree);
});

test('a new lead is checked, saved on the server and uses its choices', async () => {
  const {tree, text} = await mount();
  await pressLabel(tree, 'Add lead');
  await press(tree, 'Next →');
  expect(text()).toContain('Employer name is required');
  expect(sent('POST', /^\/corp-leads$/)).toHaveLength(0);

  await type(tree, 'Employer name *', 'Bright Retail');
  for (let i = 0; i < 4; i++) {
    await press(tree, 'Next →');
  }
  await press(tree, 'Save lead');
  await settle(200);
  const made = sent('POST', /^\/corp-leads$/)[0].body;
  expect(made).toMatchObject({name: 'Bright Retail', src: 'Referral', ind: 'Manufacturing', mgr: 'Unassigned', st: 'New'});
  expect(made.id).toBeUndefined();
  expect(text()).toContain('Lead created');
  expect(text()).toContain('Bright Retail');
  await unmount(tree);
});

test('a refused save shows the server\'s reason on the right step', async () => {
  server.overrides['POST /corp-leads'] = [422, {success: false, message: 'GSTIN must be 15 letters and digits.', code: 'validation_failed', errors: {gst: ['GSTIN must be 15 letters and digits.']}}];
  const {tree, text} = await mount();
  await pressLabel(tree, 'Add lead');
  await type(tree, 'Employer name *', 'Bright Retail');
  for (let i = 0; i < 4; i++) {
    await press(tree, 'Next →');
  }
  await press(tree, 'Save lead');
  await settle(200);
  expect(text()).toContain('GSTIN must be 15 letters and digits.');
  expect(text()).toContain('1/5 Company');
  await unmount(tree);
});

test('a qualified lead is converted on the server and leaves the list', async () => {
  const {tree, text} = await mount();
  await press(tree, 'Convert →');
  await settle(300);
  expect(sent('POST', /\/corp-leads\/1\/convert$/)).toHaveLength(1);
  expect(text()).toContain('Acme Motors Ltd moved to Opportunities');
  expect(text()).toContain('1 open leads');
  await unmount(tree);
});
