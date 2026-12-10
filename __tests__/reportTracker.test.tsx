/** Report Tracker screen: the website's counts from the server's rows, by client, a count's visits, a client's tabs. */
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
let mockRoute: any = {name: 'ReportTracker'};
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => mockNavigation,
  useRoute: () => mockRoute,
  useIsFocused: () => false,
}));
const ReportTrackerScreen = require('../src/screens/reportTracker/ReportTrackerScreen').default;
const ReportTrackerListScreen = require('../src/screens/reportTracker/ReportTrackerListScreen').default;
const ReportTrackerClientScreen = require('../src/screens/reportTracker/ReportTrackerClientScreen').default;
const ReportTrackerVisitScreen = require('../src/screens/reportTracker/ReportTrackerVisitScreen').default;

const row = (over: any) => ({
  id: 'X', cl: 'TS301HSPP', pt: 'A Patient', age: 40, t: 'Test', dp: 'Biochemistry', rt: 'LP', tat: 0, reg: '2026-12-05',
  rcv: '2026-12-05 09:00:00', sch: '2026-12-05 18:00:00', rel: null, stage: 'In lab', ls: '', hr: '', hs: null, hm: 0, hn: 0,
  lf: null, lt: null, lr: '', ll: false, ...over,
});
const DATA = {
  now: '2026-12-05 11:00:00', synced: '2026-12-05 10:55:00', sales: [['TLE1', 'Ravi Kumar'], ['TLE2', 'Other Person']],
  clients: [
    {id: 'TS301HSPP', n: 'Sri Chakra Hospital', ty: 'Hospital', ter: 'Hyderabad', o: 'TLE1'},
    {id: 'TS302DCCA', n: 'Other Lab', ty: 'Diagnostic Centre', ter: 'Warangal', o: 'TLE2'},
  ],
  reports: [
    row({id: 'V1', t: 'HbA1c', pt: 'Ramesh'}),
    row({id: 'V2', t: 'CBC', pt: 'Sita', reg: '2026-12-04', rcv: '2026-12-04 09:00:00', sch: '2026-12-04 18:00:00'}),
    row({id: 'V4', cl: 'TS302DCCA', t: 'FBS', pt: 'Gopal', sch: '2026-12-05 12:00:00', hr: 'Fasting sample needed', hs: '2026-12-05 10:00:00'}),
  ],
};

let server: FakeServer;
beforeEach(() => {
  server = installFakeServer();
  server.overrides['GET /report-tracker'] = [200, {success: true, message: 'Loaded.', data: DATA}];
});
const settle = (ms = 80) => ReactTestRenderer.act(async () => {
  await new Promise<void>(resolve => setTimeout(() => resolve(), ms));
});
const textOf = (node: ReactTestRenderer.ReactTestInstance | string): string =>
  typeof node === 'string' ? node : node.children.map(textOf).join('');
const press = async (tree: ReactTestRenderer.ReactTestRenderer, label: string) => {
  const found = tree.root.findAll(n => typeof n.props.onPress === 'function' && textOf(n).includes(label));
  if (!found.length) {
    throw new Error(`Nothing to press with "${label}"`);
  }
  await ReactTestRenderer.act(async () => found[found.length - 1].props.onPress());
  await settle();
};

const mount = async (Screen: any) => {
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(
      <Provider store={createAppStore(SIGNED_IN)}>
        <SafeAreaProvider>
          <AppStoreProvider>
            <Screen />
            <ToastHost />
          </AppStoreProvider>
        </SafeAreaProvider>
      </Provider>,
    );
  });
  await settle();
  await settle();
  return tree;
};

test('today: the counts, today’s visits, the clients; a count, a client or a visit opens its own screen', async () => {
  mockNavigation.navigate.mockClear();
  mockRoute = {name: 'ReportTracker'};
  const tree = await mount(ReportTrackerScreen);
  const text = () => screenText(tree);

  // Tiles: 2 registered today, 2 due today, nothing released, 1 on hold, 1 overdue since yesterday.
  expect(text()).toContain('Today · Registered');
  expect(text()).toContain('0 of 2 due today');
  expect(text()).toContain('1 patient / client');
  expect(text()).toContain('oldest 17 h past schedule');
  expect(text()).toContain('LIS read 10:55');
  expect(text()).toContain('From');
  expect(text()).toContain('Last 7 days');

  // Today's visits first: Ramesh due today and Gopal on hold, as cards.
  expect(text()).toContain('2 visits registered today');
  expect(text()).toContain('Ramesh');
  expect(text()).toContain('Due 18:00 · in 7 h');
  expect(text()).toContain('Gopal');
  await press(tree, 'Order V1');
  expect(mockNavigation.navigate).toHaveBeenLastCalledWith('ReportTrackerVisit', {cl: 'TS301HSPP', id: 'V1'});

  // A count opens its visits on a new screen.
  await press(tree, 'Overdue · registered earlier');
  expect(mockNavigation.navigate).toHaveBeenLastCalledWith('ReportTrackerList', {who: '', key: 'od'});

  // By client, the most overdue first; a client opens its own screen.
  await press(tree, 'By client');
  expect(text()).toContain('1 OVERDUE');
  expect(text()).toContain('2 clients · most overdue first');
  await press(tree, 'Sri Chakra Hospital');
  expect(mockNavigation.navigate).toHaveBeenLastCalledWith('ReportTrackerClient', {id: 'TS301HSPP'});
  const search = tree.root.findAll(n => n.props.placeholder === 'Client name, code or sales person' && typeof n.props.onChangeText === 'function')[0];
  await ReactTestRenderer.act(async () => search.props.onChangeText('other'));
  expect(text()).toContain('1 client · most overdue first');
  await ReactTestRenderer.act(async () => tree.unmount());
});

test('a date range moves the counts and lists its visits', async () => {
  mockNavigation.navigate.mockClear();
  mockRoute = {name: 'ReportTracker'};
  const tree = await mount(ReportTrackerScreen);
  const text = () => screenText(tree);

  // Yesterday alone: Sita, registered yesterday and overdue.
  await press(tree, 'Yesterday');
  expect(text()).toContain('Registered · Yesterday');
  expect(text()).toContain('Overdue · Yesterday');
  expect(text()).toContain('1 visit registered on Yesterday');
  expect(text()).toContain('Sita');
  expect(text()).not.toContain('Ramesh');
  await press(tree, 'Overdue · Yesterday');
  expect(mockNavigation.navigate).toHaveBeenLastCalledWith('ReportTrackerList', {who: '', key: 'od', day: {from: -1, to: -1}});

  // The last 7 days: all three visits, with a tab per state.
  await press(tree, 'Last 7 days');
  expect(text()).toContain('Registered · 29 Nov – Today');
  expect(text()).toContain('3 visits registered on 29 Nov – Today');
  await press(tree, 'Overdue  1');
  expect(text()).toContain('Sita');
  expect(text()).not.toContain('Gopal');

  // From and To pickers set the range too.
  const from = tree.root.findAll(n => n.props.label === 'From' && typeof n.props.onChange === 'function')[0];
  await ReactTestRenderer.act(async () => from.props.onChange('2026-12-04'));
  const to = tree.root.findAll(n => n.props.label === 'To' && typeof n.props.onChange === 'function')[0];
  await ReactTestRenderer.act(async () => to.props.onChange('2026-12-04'));
  expect(text()).toContain('Registered · Yesterday');
  await ReactTestRenderer.act(async () => tree.unmount());
});

test('a visit in full: client, times and each test', async () => {
  mockNavigation.navigate.mockClear();
  mockRoute = {name: 'ReportTrackerVisit', params: {cl: 'TS302DCCA', id: 'V4'}};
  const tree = await mount(ReportTrackerVisitScreen);
  const text = () => screenText(tree);
  expect(text()).toContain('Gopal');
  expect(text()).toContain('Order V4');
  expect(text()).toContain('Other Lab');
  expect(text()).toContain('Sales person: Other Person');
  expect(text()).toContain('Sample received');
  expect(text()).toContain('TESTS · 1');
  expect(text()).toContain('FBS');
  expect(text()).toContain('Fasting sample needed');
  await press(tree, 'Other Lab');
  expect(mockNavigation.navigate).toHaveBeenLastCalledWith('ReportTrackerClient', {id: 'TS302DCCA'});
  await ReactTestRenderer.act(async () => tree.unmount());
});

test('a count’s screen lists its visits, with search and state tabs', async () => {
  mockRoute = {name: 'ReportTrackerList', params: {key: 'sched', who: ''}};
  const tree = await mount(ReportTrackerListScreen);
  const text = () => screenText(tree);
  expect(text()).toContain('Registered today');
  expect(text()).toContain('All clients');
  expect(text()).toContain('Ramesh');
  expect(text()).toContain('Gopal');
  expect(text()).toContain('2 visits · newest first');
  // Search narrows the visits.
  const search = tree.root.findAll(n => typeof n.props.onChangeText === 'function' && n.props.placeholder?.startsWith('Patient'))[0];
  await ReactTestRenderer.act(async () => search.props.onChangeText('gopal'));
  expect(text()).toContain('1 visit matches');
  expect(text()).not.toContain('Ramesh');
  await ReactTestRenderer.act(async () => tree.unmount());

  mockRoute = {name: 'ReportTrackerList', params: {key: 'od', who: ''}};
  const od = await mount(ReportTrackerListScreen);
  expect(screenText(od)).toContain('Sita');
  expect(screenText(od)).toContain('Overdue by 17 h');
  await ReactTestRenderer.act(async () => od.unmount());
});

test('a client’s screen: its counts and its visits by tab', async () => {
  mockNavigation.navigate.mockClear();
  mockRoute = {name: 'ReportTrackerClient', params: {id: 'TS301HSPP'}};
  const tree = await mount(ReportTrackerClientScreen);
  const text = () => screenText(tree);
  expect(text()).toContain('Sri Chakra Hospital');
  expect(text()).toContain('Hospital · Hyderabad · Ravi Kumar');
  expect(text()).toContain('Ramesh');
  expect(text()).toContain('Due 18:00 · in 7 h');
  await press(tree, 'Overdue');
  expect(text()).toContain('Sita');
  await press(tree, 'Today · Registered');
  expect(mockNavigation.navigate).toHaveBeenLastCalledWith('ReportTrackerList', {key: 'sched', client: 'TS301HSPP'});
  await ReactTestRenderer.act(async () => tree.unmount());
});
