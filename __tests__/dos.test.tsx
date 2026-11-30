/** DOS against a stand-in server: the eDOS list, search and tabs on the server, and a lab's own and outhouse tests. */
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
  useRoute: () => ({name: 'Dos'}),
}));

const DosScreen = require('../src/screens/dos/DosScreen').default;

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
            <DosScreen />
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
const dosCalls = () => server.calls.filter(call => call.path === '/dos');
const unmount = (tree: Tree) => ReactTestRenderer.act(async () => tree.unmount());

test('the DOS comes from the server, with the counts on the tiles', async () => {
  const {tree, text} = await mount();
  expect(dosCalls()[0].query).toMatchObject({page: '1', per_page: '30'});
  expect(text()).toContain('Glucose, Fasting');
  expect(text()).toContain('BC105');
  expect(text()).toContain('Hexokinase');
  expect(text()).toContain('Showing 5 of 5');
  expect(text()).toContain('Live from eDOS');
  expect(text()).not.toContain('Sample list.');

  // TAT in days, the MRP and the L2L price; a missing price is a dash.
  expect(text()).toContain('"accessibilityLabel":"TAT Same day"');
  expect(text()).toContain('"accessibilityLabel":"TAT 3 days"');
  expect(text()).toContain('"accessibilityLabel":"MRP ₹4,500"');
  expect(text()).toContain('"accessibilityLabel":"L2L PRICE —"');

  // Tapping a card shows the department and the TAT as eDOS writes it.
  expect(text()).not.toContain('Molecular Diagnostics');
  await press(tree, 'HBV DNA, Quantitative');
  expect(text()).toContain('Molecular Diagnostics');
  expect(text()).toContain('Day 4, by 9 PM');
  await unmount(tree);
});

test('search and the type tabs are applied by the server', async () => {
  const {tree, text} = await mount();
  await type(tree, 'Search number, name, method or sample', 'plasma');
  await settle(700);
  await settle(200);
  expect(dosCalls().pop()!.query.search).toBe('plasma');
  expect(text()).toContain('Showing 2 of 2 matching (5 in the DOS)');
  expect(text()).not.toContain('Lipid Profile');

  await type(tree, 'Search number, name, method or sample', '');
  await settle(700);
  await settle(200);
  await press(tree, 'Package');
  await settle();
  expect(dosCalls().pop()!.query['filter[type]']).toBe('Package');
  expect(text()).toContain('TrustCare Basic');
  expect(text()).not.toContain('HbA1c');

  await type(tree, 'Search number, name, method or sample', 'zzz');
  await settle(700);
  await settle(200);
  expect(text()).toContain('Nothing in the DOS matches');
  await unmount(tree);
});

test('a lab shows its LP DOS first and then its outhouse tests', async () => {
  const {tree, text} = await mount();
  expect(text()).toContain('Full DOS · no location');
  expect(text()).not.toContain('OUTHOUSE TESTS');

  await pressLabel(tree, 'Lab location');
  await pressLabel(tree, 'Location Bengaluru Lab');
  await settle();
  expect(dosCalls().pop()!.query['filter[lab]']).toBe('Bangalore');
  expect(text()).toContain('Showing 5 of 5 · 2 LP DOS, 3 outhouse');
  expect(text()).toContain('Processed at Bengaluru Lab');
  expect(text()).toContain('Sent from Bengaluru Lab to another TrustLab lab');
  expect(text()).toContain('Outhouse → Hyderabad NRL (Begumpet)');
  // eDOS names no lab for the package.
  expect(text()).toContain('Outhouse → another TrustLab lab');
  // HBV DNA: 3 days, and one more because Bengaluru sends it out.
  expect(text()).toContain('"accessibilityLabel":"TAT 4 days"');
  expect(text()).toContain('incl. +1 day outhouse');

  await press(tree, 'Outhouse  3');
  await settle();
  expect(dosCalls().pop()!.query).toMatchObject({'filter[lab]': 'Bangalore', 'filter[place]': 'outhouse'});
  expect(text()).not.toContain('Glucose, Fasting');
  await unmount(tree);
});

test('a person with a lab location of their own sees its name and its DOS, with no other to choose', async () => {
  server.dosOwnLab = 'Bangalore';
  const {tree, text} = await mount();
  // The app asks for no lab: the server knows whose DOS this is.
  expect(dosCalls()[0].query['filter[lab]']).toBeUndefined();
  expect(text()).toContain('Bengaluru Lab');
  expect(text()).toContain('Your DOS is fixed to your lab location.');
  expect(text()).not.toContain('Full DOS · no location');
  expect(tree.root.findAll(node => node.props.accessibilityLabel === 'Lab location')).toHaveLength(0);
  expect(text()).toContain('Showing 5 of 5 · 2 LP DOS, 3 outhouse');
  expect(text()).toContain('Processed at Bengaluru Lab');

  // LP DOS and Outhouse still narrow the list.
  await press(tree, 'LP DOS  2');
  await settle();
  expect(dosCalls().pop()!.query['filter[place]']).toBe('lp');
  expect(text()).not.toContain('HBV DNA, Quantitative');
  await unmount(tree);
});

test('pulling down asks eDOS again', async () => {
  const {tree} = await mount();
  const before = dosCalls().length;
  const scroll = tree.root.find(node => !!node.props.refreshControl);
  await ReactTestRenderer.act(async () => scroll.props.refreshControl.props.onRefresh());
  await settle(200);
  expect(dosCalls().some(call => call.query.refresh === '1')).toBe(true);
  expect(dosCalls().length).toBeGreaterThan(before + 1);
  await unmount(tree);
});
