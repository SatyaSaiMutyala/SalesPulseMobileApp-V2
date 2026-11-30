/** Tour plan against a stand-in server: the list and its filters, saving a plan, and publishing. */
import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {Provider} from 'react-redux';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {ToastHost} from '../src/components/ui';
import {createAppStore} from '../src/store';
import {AppStoreProvider} from '../src/store/AppStore';
import {todayISO} from '../src/utils/dates';
import {FakeServer, installFakeServer} from './helpers/fakeServer';
import {SIGNED_IN} from './helpers/session';
import {screenText} from './helpers/text';

const mockNavigation = {navigate: jest.fn(), goBack: jest.fn(), addListener: jest.fn(() => jest.fn())};
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => mockNavigation,
  useRoute: () => ({name: 'Tour'}),
}));

const TourScreen = require('../src/screens/tour/TourScreen').default;

let server: FakeServer;
beforeEach(() => {
  server = installFakeServer();
});

const settle = (ms = 80) =>
  ReactTestRenderer.act(async () => {
    await new Promise<void>(resolve => setTimeout(() => resolve(), ms));
  });

async function mount() {
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(
      <Provider store={createAppStore(SIGNED_IN)}>
        <SafeAreaProvider>
          <AppStoreProvider>
            <TourScreen />
            <ToastHost />
          </AppStoreProvider>
        </SafeAreaProvider>
      </Provider>,
    );
  });
  await settle();
  return {tree, text: () => screenText(tree)};
}

type Tree = ReactTestRenderer.ReactTestRenderer;
const textOf = (node: ReactTestRenderer.ReactTestInstance | string): string =>
  typeof node === 'string' ? node : node.children.map(textOf).join('');
const press = async (tree: Tree, label: string) => {
  const found = tree.root.findAll(node => typeof node.props.onPress === 'function' && textOf(node).includes(label));
  if (!found.length) {
    throw new Error(`Nothing to press with "${label}"`);
  }
  await ReactTestRenderer.act(async () => found[found.length - 1].props.onPress());
};
const pressLabel = (tree: Tree, label: string) =>
  ReactTestRenderer.act(async () =>
    tree.root
      .findAll(node => typeof node.props.onPress === 'function' && node.props.accessibilityLabel === label)
      .pop()!
      .props.onPress(),
  );
const input = (tree: Tree, label: string) =>
  tree.root.find(node => (node.type as any) === 'TextInput' && node.props.accessibilityLabel === label);
const type = (tree: Tree, label: string, value: string) =>
  ReactTestRenderer.act(async () => input(tree, label).props.onChangeText(value));
const lists = () => server.calls.filter(call => call.path === '/tour-plans' && call.method === 'GET');
const lastList = () => lists()[lists().length - 1];
const unmount = (tree: Tree) => ReactTestRenderer.act(async () => tree.unmount());

test('the plans and the tiles come from the server', async () => {
  const {tree, text} = await mount();

  expect(lastList().query).toEqual({page: '1', per_page: '20'});
  expect(text()).toContain('HEAD OFFICE');
  expect(text()).toContain('TL CHANDIGARH');
  expect(text()).toContain('2 calls not named');
  expect(text()).toContain('2 not yet published');
  expect(text()).toContain('3 of 3 plans');
  expect(text()).not.toContain('SAMPLE DATA');

  // The grid shows the same plans.
  await pressLabel(tree, 'Grid view');
  expect(text()).toContain('01-12-2026');
  await unmount(tree);
});

test('search, the quick range and the attention tile are sent to the server', async () => {
  const {tree, text} = await mount();
  const before = lists().length;

  const box = tree.root.find(node => (node.type as any) === 'TextInput' && /Employee or call/.test(node.props.placeholder || ''));
  for (const typed of ['c', 'cha', 'chandigarh']) {
    await ReactTestRenderer.act(async () => box.props.onChangeText(typed));
  }
  expect(lists().length).toBe(before);
  await settle(600);
  expect(lastList().query).toMatchObject({page: '1', search: 'chandigarh'});
  await settle(200);
  expect(text()).toContain('1 of 1 plans');

  // Reset lives in the Filters sheet and clears everything, the search too.
  await press(tree, 'Filters');
  await press(tree, 'Reset');
  await press(tree, 'Apply');
  await settle(600);
  expect(text()).toContain('3 of 3 plans');   // the whole list again (shown from the cache)
  await press(tree, 'Today');
  await settle();
  const today = todayISO();
  expect(lastList().query).toMatchObject({'filter[from]': today, 'filter[to]': today});

  await press(tree, 'Today');   // tapping the chip again clears it
  await settle();
  await pressLabel(tree, 'Needs attention');
  await settle();
  expect(lastList().query['filter[attention]']).toBe('1');
  expect(text()).toContain('1 of 1 plans');
  await unmount(tree);
});

test('a new plan is checked on the phone and saved on the server with its customer link', async () => {
  const {tree, text} = await mount();
  await press(tree, 'Create tour plan');

  // Nothing is sent while the plan has no call.
  await press(tree, 'Save plan');
  expect(text()).toContain('Add at least one call.');
  expect(server.calls.some(call => call.method === 'POST')).toBe(false);

  // Typing asks the server for matching businesses; picking one keeps its id.
  await type(tree, 'Call 1', 'apo');
  await settle(600);
  expect(server.calls.some(call => call.path === '/tour-plans/customers' && call.query.search === 'apo')).toBe(true);
  await settle(200);
  await press(tree, 'APOLLO CLINIC');
  expect(text()).toContain('Linked to the pipeline');

  await press(tree, '+ Add call');
  await type(tree, 'Call 2', '  Kukatpally market ');
  await type(tree, 'Travel allowance (₹)', '150');
  await press(tree, 'Save plan');
  await settle(200);

  const saved = server.calls.find(call => call.method === 'POST')!;
  expect(saved.path).toBe('/tour-plans');
  expect(saved.body).toEqual({
    date: todayISO(),
    ta: 150,
    calls: [
      {name: 'APOLLO CLINIC', accountId: 501},
      {name: 'Kukatpally market', accountId: null},
    ],
    code: 'TLE0001',
    emp: 'Venkata Suman Cherukuri',
  });
  expect(text()).toContain('Plan created.');
  expect(text()).toContain('Kukatpally market');
  await unmount(tree);
});

test('the server\'s refusal is shown in the form', async () => {
  server.overrides['POST /tour-plans'] = [409, {success: false, message: 'Venkata already has a plan on 28 Nov 2026. Edit that one instead.', code: 'plan_exists'}];
  const {tree, text} = await mount();
  await press(tree, 'Create tour plan');
  await type(tree, 'Call 1', 'Market');
  await press(tree, 'Save plan');
  await settle(200);
  expect(text()).toContain('already has a plan on 28 Nov 2026');
  expect(text()).toContain('Save plan');   // the form stays open
  await unmount(tree);
});

test('a plan is edited and deleted through the server', async () => {
  const {tree, text} = await mount();
  await press(tree, 'TL CHANDIGARH');
  expect(text()).toContain('Edit tour plan');

  await type(tree, 'Call 1', 'TL MOHALI');
  await press(tree, 'Save plan');
  await settle(200);
  const put = server.calls.find(call => call.method === 'PUT')!;
  expect(put.path).toBe('/tour-plans/2');
  expect(put.body).toMatchObject({date: '2026-12-01', ta: 250, calls: [{name: 'TL MOHALI', accountId: null}]});
  expect(text()).toContain('Plan updated.');

  // Delete asks twice.
  await press(tree, 'TL MOHALI');
  await press(tree, 'Delete');
  expect(server.calls.some(call => call.method === 'DELETE')).toBe(false);
  await press(tree, 'Tap again to delete');
  await settle(200);
  expect(server.calls.find(call => call.method === 'DELETE')!.path).toBe('/tour-plans/2');
  expect(text()).not.toContain('TL MOHALI');
  await unmount(tree);
});

test('a plan the server has locked says why instead of opening', async () => {
  server.tourPlans[2].can = {edit: false, delete: false, publish: false, reopen: false};
  const {tree, text} = await mount();
  await press(tree, 'RAHI CARE');
  expect(text()).not.toContain('Edit tour plan');
  expect(text()).toContain('This plan is published. Ask management to reopen it');
  await unmount(tree);
});

test('publish sends the view being looked at', async () => {
  const {tree, text} = await mount();
  await press(tree, 'Publish to DCR');
  expect(text()).toContain('2 unpublished plans in the current view');
  expect(text()).toContain('1 of them has calls that are not named');

  await press(tree, 'Publish');
  await settle(200);
  const sent = server.calls.find(call => call.path === '/tour-plans/publish')!;
  expect(sent.method).toBe('POST');
  expect(text()).toContain('2 plans published to DCR.');
  expect(text()).toContain('0 not yet published');

  await press(tree, 'Publish to DCR');
  expect(text()).toContain('Nothing to publish in this view');
  await unmount(tree);
});
