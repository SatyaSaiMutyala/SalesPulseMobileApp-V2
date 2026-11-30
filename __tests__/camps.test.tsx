/** Camp requests against a stand-in server: the list, deciding, the material steps and raising a request. */
import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {Provider} from 'react-redux';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {ToastHost} from '../src/components/ui';
import {createAppStore} from '../src/store';
import {AppStoreProvider} from '../src/store/AppStore';
import {FakeServer, installFakeServer} from './helpers/fakeServer';
import {SIGNED_IN, USER} from './helpers/session';
import {screenText} from './helpers/text';

const mockNavigation = {navigate: jest.fn(), goBack: jest.fn(), replace: jest.fn(), addListener: jest.fn(() => jest.fn())};
let mockParams: any = {};
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => mockNavigation,
  useRoute: () => ({name: 'Camp', params: mockParams}),
}));

const {CampsScreen} = require('../src/screens/camps/CampsScreen');
const {CampScreen} = require('../src/screens/camps/CampScreen');
const {CampNewScreen} = require('../src/screens/camps/CampNewScreen');

let server: FakeServer;
beforeEach(() => {
  server = installFakeServer();
  mockParams = {};
  jest.clearAllMocks();
});

const settle = (ms = 80) =>
  ReactTestRenderer.act(async () => {
    await new Promise<void>(resolve => setTimeout(() => resolve(), ms));
  });

type Tree = ReactTestRenderer.ReactTestRenderer;
async function mount(element: React.ReactElement) {
  let tree!: Tree;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(
      <Provider store={createAppStore(SIGNED_IN)}>
        <SafeAreaProvider>
          <AppStoreProvider>
            {element}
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
const actions = () => server.calls.filter(call => /\/camps\/CR-0002\/actions/.test(call.path)).map(call => call.body);
const unmount = (tree: Tree) => ReactTestRenderer.act(async () => tree.unmount());

test('the list, its tiles and its tabs come from the server', async () => {
  const {tree, text} = await mount(<CampsScreen />);
  expect(server.calls.find(call => call.path === '/camps')!.query).toEqual({page: '1', per_page: '20'});
  expect(text()).toContain('Thyroid screening');
  expect(text()).toContain('CR-0002 · Green Meadows RWA');
  expect(text()).toContain('with CMD');
  expect(text()).toContain('₹58,000');      // camp revenue 40,000 + follow-up 18,000
  expect(text()).not.toContain('SAMPLE DATA');
  expect(text()).not.toContain('Salesperson');   // no demo role switch

  await pressLabel(tree, 'Rejected tab');
  await settle(200);
  expect(server.calls.filter(call => call.path === '/camps').pop()!.query['filter[status]']).toBe('Rejected');
  expect(text()).toContain('No camp requests match.');
  await unmount(tree);
});

test('an approver decides through the server, with a note where one is needed', async () => {
  mockParams = {id: 'CR-0002'};
  const {tree, text} = await mount(<CampScreen />);
  expect(text()).toContain('Waiting for your decision');
  expect(text()).toContain('Deciding as CMD.');
  // Approvers see their base price next to the camp price.
  expect(text()).toContain('₹300');

  await press(tree, 'Ask for changes');
  await press(tree, 'Send back');
  expect(text()).toContain('Say what to change.');
  expect(actions()).toHaveLength(0);
  await type(tree, 'What should the salesperson change?', 'Use a smaller team.');
  await press(tree, 'Send back');
  await settle(200);
  expect(actions()[0]).toEqual({action: 'ask_changes', note: 'Use a smaller team.'});
  expect(text()).toContain('Sent back to the salesperson.');
  expect(text()).toContain('Changes requested');
  expect(text()).not.toContain('Waiting for your decision');
  await unmount(tree);
});

test('after approval the material steps are carried out and sent with their ticks', async () => {
  mockParams = {id: 'CR-0002'};
  const {tree, text} = await mount(<CampScreen />);
  await press(tree, 'Approve');
  await settle(200);
  expect(actions()[0]).toEqual({action: 'approve'});
  expect(text()).toContain('CR-0002 approved.');
  expect(text()).toContain('Auditor: your step');

  // Nothing marked yet: said on the phone, not sent.
  await press(tree, 'Availability checked');
  expect(text()).toContain('Mark every material first.');
  expect(actions().filter(sent => sent.action === 'audit_done')).toHaveLength(0);

  await pressLabel(tree, 'Available: Gloves (box)');
  await pressLabel(tree, 'Available: Alcohol swabs');
  await press(tree, 'Availability checked');
  await settle(200);
  const done = actions().find(sent => sent.action === 'audit_done')!;
  expect(done.mats.map((material: any) => [material.n, material.av])).toEqual([['Gloves (box)', 'yes'], ['Alcohol swabs', 'yes']]);
  expect(text()).toContain('Material Management: your step');
  await unmount(tree);
});

test('a new request is filled in with the server\'s choices and sent to the server', async () => {
  const {tree, text} = await mount(<CampNewScreen />);
  expect(server.calls.some(call => call.path === '/camps/options')).toBe(true);
  expect(text()).toContain('Sponsored by organiser');
  expect(text()).toContain('Brand building');      // from the server's list

  // The phone checks each step before moving on.
  await press(tree, 'Next');
  expect(text()).toContain('Choose the type of camp.');
  expect(server.calls.some(call => call.path === '/camps' && call.method === 'POST')).toBe(false);
  await unmount(tree);
});

test('someone else\'s request cannot be decided by its raiser: the buttons are the server\'s', async () => {
  server.camps[0].by = USER.name;      // the signed-in person raised it
  mockParams = {id: 'CR-0002'};
  const {tree, text} = await mount(<CampScreen />);
  expect(text()).not.toContain('Waiting for your decision');
  expect(text()).not.toContain('Approve with conditions');
  // The salesperson does not see base prices.
  expect(text()).not.toContain('Your base price');
  await unmount(tree);
});
