/** The Home screen against a stand-in server: today in the field, waiting for you, the pipeline card and coming up. */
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
  useRoute: () => ({name: 'Home'}),
  useIsFocused: () => true,
}));

const {HomeScreen} = require('../src/screens/home/HomeScreen');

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
            <HomeScreen />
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

const unmount = (tree: Tree) => ReactTestRenderer.act(async () => tree.unmount());

const low = (text: string) => text.toLowerCase();

test('today in the field comes from the server', async () => {
  const {tree, text} = await mount();
  expect(text()).toContain('Today in the field');
  expect(text()).toContain('0 of 2 visits done');
  expect(text()).toContain('Next: SEV CLINIC');
  await unmount(tree);
});

test('waiting for you counts what the server says is waiting', async () => {
  const {tree, text} = await mount();
  expect(text()).toContain('Waiting for you');
  expect(text()).toContain('Approvals waiting for you');
  expect(text()).toContain('2 price · 1 camp · 1 lead');
  expect(text()).toContain('Stalled in the pipeline');
  expect(text()).toContain('Unread notifications');
  await unmount(tree);
});

test('the pipeline card shows the stage counts and the value of the open stages', async () => {
  server.leads = [
    {id: 'LEAD-1', st: 'leads', n: 'A', t: 'Clinic', c: '', val: 0},
    {id: 'LEAD-2', st: 'opp', n: 'B', t: 'Clinic', c: '', val: 150000},
    {id: 'LEAD-3', st: 'neg', n: 'C', t: 'Clinic', c: '', val: 100000},
    {id: 'LEAD-4', st: 'acc', n: 'D', t: 'Clinic', c: '', val: 900000},
  ] as any;
  const {tree, text} = await mount();
  const asked = server.calls.filter(call => call.path === '/leads').pop()!;
  expect(asked.query['filter[stage]']).toBe('opp,neg,con');
  expect(low(text())).toContain('open pipeline');
  // Only the open stages are valued: 1,50,000 + 1,00,000. The account's 9,00,000 is not.
  expect(text()).toContain('2,50,000');
  expect(text()).toContain('2 opportunities with a value');
  await unmount(tree);
});

test('coming up lists what is booked ahead, soonest first, three at most', async () => {
  server.upcoming = [
    {id: 'P:4', date: '2026-12-03', time: '11:00', client: 'LATER LAB', src: 'followup', st: 'planned', purpose: 'Price follow-up'},
    {id: 'T:9:5', date: '2026-11-30', time: null, client: 'SOON CLINIC', src: 'plan', st: 'planned'},
    {id: 'T:9:6', date: '2026-12-01', time: null, client: 'NEXT HOSPITAL', src: 'plan', st: 'planned'},
    {id: 'T:9:7', date: '2026-12-09', time: null, client: 'FAR AWAY', src: 'plan', st: 'planned'},
  ];
  const {tree, text} = await mount();
  expect(text()).toContain('Coming up');
  expect(text().indexOf('SOON CLINIC')).toBeLessThan(text().indexOf('NEXT HOSPITAL'));
  expect(text().indexOf('NEXT HOSPITAL')).toBeLessThan(text().indexOf('LATER LAB'));
  expect(text()).toContain('Follow-up');
  expect(text()).not.toContain('FAR AWAY');
  await unmount(tree);
});

test('a part with no data is not shown at all', async () => {
  server.dayVisits = [];
  server.upcoming = [];
  server.leads = [];
  server.notifications = [];
  server.camps = [];
  server.overrides['/approvals'] = [200, {success: true, message: 'Loaded.', data: [], meta: {page: 1, per_page: 1, total: 0, last_page: 1, has_more: false}, counts: {all: 0, decide: 0, answer: 0, quote: 0, camp: 0, lead: 0}}];
  server.overrides['/leads/attention'] = [200, {success: true, message: 'Loaded.', data: {stalled: 0, next_action_overdue: 0, first_sample_overdue: 0, review_due: 0, quiet: 0, dormant_days: 45}}];
  const {tree, text} = await mount();
  expect(text()).not.toContain('Today in the field');
  expect(text()).not.toContain('Waiting for you');
  expect(text()).not.toContain('Coming up');
  expect(low(text())).not.toContain('open pipeline');
  // The parts that do not load anything stay.
  expect(text()).toContain('Quick actions');
  await unmount(tree);
});

test('each part shows its own shimmer while it loads', async () => {
  // The answers never come: every part stays on its placeholder.
  (globalThis as any).fetch = jest.fn(() => new Promise(() => {}));
  let tree!: Tree;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(
      <Provider store={createAppStore(SIGNED_IN)}>
        <SafeAreaProvider>
          <AppStoreProvider>
            <HomeScreen />
          </AppStoreProvider>
        </SafeAreaProvider>
      </Provider>,
    );
  });
  const shown = screenText(tree);
  // The headings are there, the content is not.
  expect(shown).toContain('Today in the field');
  expect(shown).toContain('Waiting for you');
  expect(shown).toContain('Pipeline');
  expect(shown).toContain('Coming up');
  expect(shown).not.toContain('visits done');
  expect(shown).not.toContain('Approvals waiting for you');
  expect(low(shown)).not.toContain('open pipeline');
  await unmount(tree);
});

test('the pace card and the welcome sheet show the server figures, not sample data', async () => {
  const {tree, text} = await mount();
  const t = text();
  expect(t).not.toContain('SAMPLE DATA');
  // Pace card and sheet: 2.2L of 12L = 18.3%.
  expect(t).toContain('18.3%');
  expect(t).toContain('₹2,20,000');
  expect(t).toContain('₹12,00,000');
  // Welcome sheet: the month from the server, landing and average daily sales.
  expect(t).toContain('December');
  expect(t).toContain('₹6,82,000');
  expect(t).toContain('₹22,000');
  expect(t).toContain('Need ₹46,667 a day for the last 21 days.');
  expect(t).toContain('Anita Rao');
  expect(t).toContain('Suresh Babu');
  await unmount(tree);
});

test('a broadcast not yet acknowledged pops up first and only "Got it" closes it; then Welcome', async () => {
  server.broadcastPopups = true;
  server.broadcastInbox.push({
    ...server.broadcastInbox[0], id: 8, thread: 81, subject: 'Camp week', body: 'Camps all week.', prio: 'Normal', needs_ack: false,
    acked: false, can: {reply: true, ack: false},
  });
  const {tree, text} = await mount();
  const {Modal, ScrollView} = require('react-native');
  const visibleModals = () => tree.root.findAllByType(Modal).filter(m => m.props.visible);
  const gotIt = () => tree.root.findAll(n => n.props.title === 'Got it' && typeof n.props.onPress === 'function')[0];
  const tick = () => tree.root.findAll(n => n.props.accessibilityRole === 'checkbox' && typeof n.props.onPress === 'function')[0];
  // The body fits on screen, so there is nothing to scroll: it counts as read.
  const fits = () =>
    ReactTestRenderer.act(async () => {
      const scroller = tree.root.findAll(n => n.type === ScrollView && typeof n.props.onContentSizeChange === 'function')[0];
      scroller.props.onLayout({nativeEvent: {layout: {height: 300}}});
      scroller.props.onContentSizeChange(320, 120);
    });
  const press = (node: any) => ReactTestRenderer.act(async () => node.props.onPress());

  // The oldest first; Welcome waits. No close button, and Back does nothing.
  expect(visibleModals()).toHaveLength(1);
  expect(text()).toContain('URGENT BROADCAST · 1 OF 2');
  expect(text()).toContain('Price list from 1 Dec');
  expect(text()).toContain('Rajesh Kumar · Director');
  expect(text()).not.toContain('Need ₹46,667 a day');
  expect(tree.root.findAll(n => n.props.accessibilityLabel === 'Close')).toHaveLength(0);
  visibleModals()[0].props.onRequestClose();
  await settle();
  expect(text()).toContain('Price list from 1 Dec');

  // "Got it" only after reading it and ticking the box.
  expect(text()).toContain('Scroll down to read the whole broadcast first');
  expect(gotIt().props.disabled).toBe(true);
  await fits();
  expect(text()).toContain('I have read this broadcast.');
  await press(tick());
  expect(gotIt().props.disabled).toBe(false);
  await press(gotIt());
  await settle();
  expect(server.calls.some(call => call.method === 'POST' && call.path === '/broadcasts/7/ack')).toBe(true);

  // The next one, unticked again.
  expect(text()).toContain('NEW BROADCAST · 2 OF 2');
  expect(text()).toContain('Camp week');
  expect(gotIt().props.disabled).toBe(true);
  await fits();
  await press(tick());
  await press(gotIt());
  await settle(600);
  expect(server.calls.some(call => call.method === 'POST' && call.path === '/broadcasts/8/ack')).toBe(true);

  // All acknowledged: Welcome opens.
  expect(text()).not.toContain('Camp week');
  expect(text()).toContain('Need ₹46,667 a day');
  await unmount(tree);
});
