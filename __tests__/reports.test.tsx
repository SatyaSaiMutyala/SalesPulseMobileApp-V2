/** My Trust Reports against a stand-in server: the figures are the server's, and the period chips ask for that period. */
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

const mockNavigation = {
  navigate: jest.fn(),
  goBack: jest.fn(),
  addListener: jest.fn(() => jest.fn()),
};
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => mockNavigation,
  useRoute: () => ({name: 'Reports'}),
}));

const ReportsScreen = require('../src/screens/reports/ReportsScreen').default;
const ReportHubScreen =
  require('../src/screens/reports/ReportHubScreen').default;
const {Linking} = require('react-native');

let server: FakeServer;
beforeEach(() => {
  server = installFakeServer();
});

const settle = (ms = 80) =>
  ReactTestRenderer.act(async () => {
    await new Promise<void>(resolve => setTimeout(() => resolve(), ms));
  });

async function mount(Component: React.ComponentType = ReportsScreen) {
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(
      <Provider store={createAppStore(SIGNED_IN)}>
        <SafeAreaProvider>
          <AppStoreProvider>
            <Component />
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

test('the vitals, the basket, the period and the coverage come from the server', async () => {
  const {tree, text} = await mount();
  const t = text();
  expect(t).toContain('₹2.2 L');
  expect(t).toContain('31.8%');
  expect(t).toContain('₹612');
  expect(t).toContain('DECEMBER 2026 TO DATE');
  expect(t).toContain('2,98,579 billed lines');
  expect(t).not.toContain('SAMPLE DATA');
  expect(t).not.toContain('Demo:');
  expect(
    server.calls.some(
      c =>
        c.path === '/reports' &&
        c.query.period === 'month' &&
        c.query.camps === 'in',
    ),
  ).toBe(true);
  await ReactTestRenderer.act(async () => tree.unmount());
});

test('picking a period asks the server for it', async () => {
  const {tree} = await mount();
  const textOf = (node: ReactTestRenderer.ReactTestInstance | string): string =>
    typeof node === 'string' ? node : node.children.map(textOf).join('');
  const chip = tree.root
    .findAll(
      node =>
        typeof node.props.onPress === 'function' &&
        textOf(node) === 'THIS QUARTER',
    )
    .pop();
  expect(chip).toBeTruthy();
  await ReactTestRenderer.act(async () => chip!.props.onPress());
  await settle();
  expect(
    server.calls.some(
      c => c.path === '/reports' && c.query.period === 'quarter',
    ),
  ).toBe(true);
  await ReactTestRenderer.act(async () => tree.unmount());
});

const textOf = (node: ReactTestRenderer.ReactTestInstance | string): string =>
  typeof node === 'string' ? node : node.children.map(textOf).join('');
const pressText = async (
  tree: ReactTestRenderer.ReactTestRenderer,
  label: string,
) => {
  const target = tree.root
    .findAll(
      node =>
        typeof node.props.onPress === 'function' &&
        textOf(node).includes(label),
    )
    .sort((a, b) => textOf(a).length - textOf(b).length)[0];
  if (!target) {
    throw new Error(`Nothing to press with "${label}"`);
  }
  await ReactTestRenderer.act(async () => target.props.onPress());
  await settle();
};

test('export records and print open a signed link in the browser', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true as never);
  const {tree} = await mount();
  await pressText(tree, 'Export records');
  expect(open).toHaveBeenLastCalledWith(
    expect.stringContaining('/reports/records.csv'),
  );
  await pressText(tree, 'Print');
  expect(open).toHaveBeenLastCalledWith(
    expect.stringContaining('/reports/print'),
  );
  expect(
    server.calls.filter(
      c => c.path === '/reports/links' && c.method === 'POST',
    ),
  ).toHaveLength(2);
  open.mockRestore();
  await ReactTestRenderer.act(async () => tree.unmount());
});

test('custom range sends the dates, and a lens asks for its list and narrows the report', async () => {
  const {tree, text} = await mount();
  await pressText(tree, 'CUSTOM RANGE');
  expect(text()).toContain('From');
  const custom = server.calls
    .filter(c => c.path === '/reports' && c.query.period === 'custom')
    .pop();
  expect(custom?.query.from).toMatch(/^\d{4}-\d{2}-01$/);
  expect(custom?.query.to).toMatch(/^\d{4}-\d{2}-\d{2}$/);

  await pressText(tree, 'Lab Wise');
  expect(server.calls.some(c => c.path === '/reports/filters')).toBe(true);
  expect(
    server.calls.some(c => c.path === '/reports' && c.query.tab === 'lab'),
  ).toBe(true);
  expect(text()).toContain('Choose a value to narrow the report');
  await ReactTestRenderer.act(async () => tree.unmount());
});

test('the reports cards open the dashboards in the app', async () => {
  mockNavigation.navigate.mockClear();
  const {tree} = await mount();
  await pressText(tree, 'Accounts Analysis');
  expect(mockNavigation.navigate).toHaveBeenCalledWith('ReportHub', {
    key: 'accounts',
    title: 'Accounts Analysis',
  });
  await ReactTestRenderer.act(async () => tree.unmount());
});

test('a dashboard shows the website figures', async () => {
  const {tree, text} = await mount(ReportHubScreen);
  const t = text();
  expect(t).toContain('Jan 2026 – Dec 2026');
  expect(t).toContain('PIPELINE BY STAGE');
  expect(t).toContain('₹8,50,000');
  expect(t).toContain('Telangana');
  expect(
    server.calls.some(
      c => c.path === '/reports/hub/accounts' && c.query.period === 'month',
    ),
  ).toBe(true);
  await pressText(tree, 'Quarterly');
  expect(
    server.calls.some(
      c => c.path === '/reports/hub/accounts' && c.query.period === 'quarter',
    ),
  ).toBe(true);
  await ReactTestRenderer.act(async () => tree.unmount());
});
