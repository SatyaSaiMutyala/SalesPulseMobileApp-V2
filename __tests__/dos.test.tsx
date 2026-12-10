/** DOS against a stand-in server: the eDOS list, search and tabs on the server, and a lab's own and outhouse tests. */
import React from 'react';
import {Linking} from 'react-native';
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
async function mount(session: typeof SIGNED_IN = SIGNED_IN) {
  let tree!: Tree;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(
      <Provider store={createAppStore(session)}>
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
const pressable = (tree: Tree, label: string) => {
  const found = tree.root.findAll(node => typeof node.props.onPress === 'function' && !node.props.disabled && textOf(node).includes(label));
  if (!found.length) {
    throw new Error(`Nothing to press with "${label}"`);
  }
  return found[0];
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

  // TAT in eDOS's words (as on the website), the MRP and the L2L price; a missing price is a dash.
  // The full eDOS text, as written.
  expect(text()).toContain('"accessibilityLabel":"TAT Same day, by 9 PM"');
  expect(text()).toContain('"accessibilityLabel":"TAT Day 4, by 9 PM"');
  expect(text()).not.toContain('"accessibilityLabel":"TAT 3 days"');
  expect(text()).toContain('"accessibilityLabel":"MRP ₹4,500"');
  expect(text()).toContain('"accessibilityLabel":"L2L PRICE —"');

  // Tapping a card shows the department.
  expect(text()).not.toContain('Molecular Diagnostics');
  await press(tree, 'HBV DNA, Quantitative');
  expect(text()).toContain('Molecular Diagnostics');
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
  // HBV DNA: Day 4 as eDOS says, with the extra day noted because Bengaluru sends it out.
  expect(text()).toContain('"accessibilityLabel":"TAT Day 4, by 9 PM"');
  expect(text()).toContain('+1 day outhouse');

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

/** A sales person (not management) signed in. */
const SALES = {auth: {...SIGNED_IN.auth, user: {...SIGNED_IN.auth.user!, role: 'sales' as const, is_management: false}}};

test('download: a person with a lab location downloads that lab’s DOS only', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  server.dosOwnLab = 'Bangalore';
  server.dosManagement = false;
  const {tree, text} = await mount(SALES);
  expect(text()).toContain('Download Bengaluru Lab DOS');
  await press(tree, 'Download Bengaluru Lab DOS');
  await settle();
  // The app asks for no lab: the server seals the person's own lab in the link.
  const asked = server.calls.filter(call => call.path === '/dos/download');
  expect(asked).toHaveLength(1);
  expect(asked[0].body || {}).toEqual({});
  expect(open).toHaveBeenCalledWith(expect.stringContaining('/dos/export.pdf?lab=Bangalore'));
  open.mockRestore();
  await unmount(tree);
});

test('download: a sales person with no lab location chooses one first; management may take the whole DOS', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  server.dosManagement = false;
  const sales = await mount(SALES);
  expect(sales.text()).toContain('Choose a lab location first. The DOS is downloaded for one lab.');
  expect(() => pressable(sales.tree, 'Download DOS')).toThrow();
  await pressLabel(sales.tree, 'Lab location');
  await pressLabel(sales.tree, 'Location Bengaluru Lab');
  await settle();
  await press(sales.tree, 'Download Bengaluru Lab DOS');
  await settle();
  expect(server.calls.filter(call => call.path === '/dos/download').pop()!.body).toEqual({lab: 'Bangalore'});
  expect(open).toHaveBeenLastCalledWith(expect.stringContaining('lab=Bangalore'));
  await unmount(sales.tree);

  server.dosManagement = true;
  const boss = await mount();
  await press(boss.tree, 'Download full DOS');
  await settle();
  expect(open).toHaveBeenLastCalledWith(expect.stringContaining('lab=all'));
  open.mockRestore();
  await unmount(boss.tree);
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
