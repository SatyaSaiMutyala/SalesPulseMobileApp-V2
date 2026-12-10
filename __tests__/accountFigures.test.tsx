/** The Sales and Ledger tabs of an account against a stand-in server. */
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
  useRoute: () => ({name: 'Lead'}),
}));

const {SalesSection} = require('../src/screens/pipeline/record/SalesSection');
const {LedgerSection} = require('../src/screens/pipeline/record/LedgerSection');
const {CommitmentSection, useCommitmentView} = require('../src/screens/pipeline/record/CommitmentSection');

const {PricesSection, usePriceBook} = require('../src/screens/pipeline/record/PricesSection');
const {ApprovalsSection} = require('../src/screens/pipeline/record/ApprovalsSection');

/** The Prices tab, holding its own search and paging state as the record does. */
function Prices(props: any) {
  const book = usePriceBook();
  return <PricesSection {...props} book={book} />;
}

/** The Commitments tab, holding its own view state as the record does. */
function Commitments(props: any) {
  const view = useCommitmentView();
  return <CommitmentSection {...props} view={view} />;
}

let server: FakeServer;
beforeEach(() => {
  server = installFakeServer();
});

const settle = (ms = 80) =>
  ReactTestRenderer.act(async () => {
    await new Promise<void>(resolve => setTimeout(() => resolve(), ms));
  });

type Tree = ReactTestRenderer.ReactTestRenderer;
const LEAD = {id: 'LEAD-2357', n: 'SEV CLINIC', st: 'acc', pay: 'PP', cl: 100000};

/** One tab on its own, holding the chosen financial year as the record does. */
function Tab({Section}: {Section: any}) {
  const [fy, setFy] = React.useState(2026);
  return <Section lead={LEAD} record={null} update={() => {}} toast={() => {}} fy={fy} setFy={setFy} />;
}

async function mount(Section: any) {
  let tree!: Tree;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(
      <Provider store={createAppStore(SIGNED_IN)}>
        <SafeAreaProvider>
          <AppStoreProvider>
            <Tab Section={Section} />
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
const asked = (kind: string) => server.calls.filter(call => call.path === `/leads/LEAD-2357/${kind}`);
const unmount = (tree: Tree) => ReactTestRenderer.act(async () => tree.unmount());

test('Sales shows the server\'s billing for the year, with no sample figures', async () => {
  const {tree, text} = await mount(SalesSection);
  expect(asked('sales')[0].query.fy).toBe('2026');
  expect(text()).toContain('₹1,00,000');
  expect(text().toLowerCase()).toContain('this month so far');
  expect(text()).toContain('2 of 12');
  expect(text()).toContain('CBC');
  expect(text()).toContain('70% · 160 samples');
  expect(text()).not.toContain('SAMPLE FIGURES');
  await unmount(tree);
});

test('choosing another financial year asks the server for it', async () => {
  const {tree, text} = await mount(SalesSection);
  await press(tree, 'FY 2025-26');
  await settle(200);
  expect(asked('sales').pop()!.query.fy).toBe('2025');
  expect(text()).toContain('No billing in this financial year.');
  expect(text()).toContain('0 of 12');
  await unmount(tree);
});

test('Ledger shows the totals, the ageing and the entries, newest first', async () => {
  const {tree, text} = await mount(LedgerSection);
  expect(asked('ledger')[0].query).toMatchObject({fy: '2026', per_page: '50'});
  expect(text().toLowerCase()).toContain('outstanding now');
  expect(text()).toContain('₹20,000');
  expect(text().toLowerCase()).toContain('20% of limit');
  expect(text().toLowerCase()).toContain('3 in fy 2026-27');
  expect(text().indexOf('Invoice INV-002')).toBeLessThan(text().indexOf('Invoice INV-001'));
  expect(text()).toContain('UNPAID');
  expect(text()).toContain('25 Apr 2026');
  expect(text()).not.toContain('SAMPLE FIGURES');
  await unmount(tree);
});

test('a long ledger loads more entries when asked', async () => {
  for (let i = 0; i < 60; i++) {
    server.ledger.push(['20 Nov 2026', 'Invoice BULK-' + i, 100, 0, false]);
  }
  const {tree, text} = await mount(LedgerSection);
  expect(text().toLowerCase()).toContain('63 in fy 2026-27');
  expect(text()).not.toContain('Invoice INV-001');
  await press(tree, 'Show more');
  await settle(200);
  expect(asked('ledger').pop()!.query.per_page).toBe('100');
  expect(text()).toContain('Invoice INV-001');
  await unmount(tree);
});

test('an account with nothing from the feed says so', async () => {
  server.ledger = [];
  const {tree, text} = await mount(LedgerSection);
  expect(text()).toContain('No ledger entries have been received for this customer yet.');
  expect(text()).toContain('No ledger entries in this financial year.');
  await unmount(tree);
});

test('a failed load says so and can be tried again', async () => {
  server.offline = true;
  const {tree, text} = await mount(SalesSection);
  await settle(300);
  expect(text()).toContain('The sales figures could not be loaded.');
  server.offline = false;
  await press(tree, 'Try again');
  await settle(300);
  expect(text()).toContain('₹1,00,000');
  await unmount(tree);
});

test('Commitments shows the server\'s quotes and verdicts, with no demo or sample labels', async () => {
  const {tree, text} = await mount(Commitments);
  expect(asked('commitments')).toHaveLength(1);
  expect(text()).toContain('QN-0001');
  expect(text()).toContain('In progress · on track');
  expect(text()).toContain('Broken');
  expect(text()).toContain('₹60,000 / month');
  expect(text()).toContain('2026-10 → 2027-09');
  // Tiles: 2 quotes, none kept, 1 broken, 1 in progress, 1 of 2 concluded lines kept.
  expect(text()).toContain('1 of 2');
  expect(text()).not.toContain('DEMO COMMITMENTS');
  expect(text()).not.toContain('SAMPLE ACTUALS');
  await unmount(tree);
});

test('a quote opens to its months, and the period chips use the real financial year', async () => {
  const {tree, text} = await mount(Commitments);
  await press(tree, 'QN-0001');
  expect(text()).toContain('Oct 26');
  expect(text()).toContain('₹66,000 of ₹60,000');
  expect(text()).toContain('projected ');
  expect(text()).toContain('₹9,000');
  expect(text()).toContain('Upcoming');

  // Only the quote approved in FY 2026-27 is left; the one from July 2025 is outside it.
  await press(tree, 'FY 2026-27');
  expect(text()).toContain('QN-0001');
  expect(text()).not.toContain('QN-0002');
  expect(text().toLowerCase()).toContain('1 approved in this period of 2');
  await unmount(tree);
});

test('an account with no approved special price says so', async () => {
  server.commitments = [];
  const {tree, text} = await mount(Commitments);
  expect(text()).toContain('No special price on file');
  await unmount(tree);
});

test('Prices shows the DOS master and this customer\'s special prices from the server', async () => {
  const {tree, text} = await mount(Prices);
  expect(asked('prices')[0].query).toMatchObject({page: '1', per_page: '20'});
  expect(text()).toContain('1,468');
  expect(text()).toContain('Special · QN-0011 v2');
  expect(text()).toContain('20%');
  // The special price, its discount, and a test the master has no price for.
  expect(text()).toContain('₹240');
  expect(text()).toContain('20% off');
  expect(text()).toContain('L2L —');
  expect(text()).not.toContain('SAMPLE DOS MASTER');
  expect(text()).not.toContain('DEMO PRICES');

  // Opening a test shows how its price moved.
  await press(tree, 'CBC');
  expect(text()).toContain('3 price changes on record');
  expect(text()).toContain('Special price approved · QN-0011 v2');
  expect(text()).toContain('₹260 → ₹240');
  await unmount(tree);
});

test('the price book is searched and filtered on the server', async () => {
  const {tree, text} = await mount(Prices);
  const last = () => asked('prices').pop()!.query;

  await press(tree, 'Special price');
  await settle(200);
  expect(last()['filter[show]']).toBe('sp');
  expect(text()).not.toContain('Vitamin D');
  expect(text()).toContain('1–1 of 1 tests');

  await press(tree, 'All tests');
  await ReactTestRenderer.act(async () =>
    tree.root.find(node => (node.type as any) === 'TextInput' && node.props.accessibilityLabel === 'Search test number, name or method').props.onChangeText('vitamin'),
  );
  await settle(800);
  await settle(300);
  expect(last().search).toBe('vitamin');
  expect(last()['filter[show]']).toBeUndefined();
  expect(text()).toContain('Vitamin D');
  expect(text()).not.toContain('TLHA001');
  await unmount(tree);
});

test('the parked price on the Approvals tab comes with the lead', async () => {
  let tree!: Tree;
  const lead = {...LEAD, pp: 'quote', park: {id: 'QN-0011', v: 2, avg: '20%'}};
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(
      <Provider store={createAppStore(SIGNED_IN)}>
        <SafeAreaProvider>
          <AppStoreProvider>
            <ApprovalsSection lead={lead} update={() => {}} toast={() => {}} />
          </AppStoreProvider>
        </SafeAreaProvider>
      </Provider>,
    );
  });
  expect(screenText(tree)).toContain('Special prices QN-0011 v2 approved · 20% avg. discount');
  await unmount(tree);

  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(
      <Provider store={createAppStore(SIGNED_IN)}>
        <SafeAreaProvider>
          <AppStoreProvider>
            <ApprovalsSection lead={{...lead, park: null}} update={() => {}} toast={() => {}} />
          </AppStoreProvider>
        </SafeAreaProvider>
      </Provider>,
    );
  });
  expect(screenText(tree)).toContain('No special-price approval on file');
  await unmount(tree);
});
