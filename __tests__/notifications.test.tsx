/** Notifications against a stand-in server: the bell's list, reading, deleting, the in-app banner and push registration. */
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
  useRoute: () => ({name: 'Notifications'}),
}));

const {NotificationsScreen} = require('../src/screens/notifications/NotificationsScreen');
const {NotificationWatcher} = require('../src/features/notifications/NotificationWatcher');
const navigationRef = require('../src/navigation/navigationRef');
const push = require('../src/services/push');

let server: FakeServer;
beforeEach(() => {
  server = installFakeServer();
  jest.restoreAllMocks();
  jest.spyOn(navigationRef, 'openScreen').mockReturnValue(true);
});

const settle = (ms = 80) =>
  ReactTestRenderer.act(async () => {
    await new Promise<void>(resolve => setTimeout(() => resolve(), ms));
  });

type Tree = ReactTestRenderer.ReactTestRenderer;
let lastStore: any;
const createdStore = () => lastStore;
async function mount(Screen: any = NotificationsScreen) {
  let tree!: Tree;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(
      <Provider store={(lastStore = createAppStore(SIGNED_IN))}>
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
const sent = (method: string, path: RegExp) => server.calls.filter(call => call.method === method && path.test(call.path));
const unmount = (tree: Tree) => ReactTestRenderer.act(async () => tree.unmount());

test('the bell lists what the server has, today and earlier, with the unread count', async () => {
  const {tree, text} = await mount();
  expect(text()).toContain('2 unread');
  expect(text()).toContain('Special pricing request QV2-0006');
  expect(text()).toContain('SEV CLINIC — QV2-0006 approved');
  expect(text().toLowerCase()).toContain('today');
  expect(text().toLowerCase()).toContain('earlier');
  expect(text()).toContain('20 Nov, 09:30');
  expect(text()).not.toContain('SAMPLE DATA');
  await unmount(tree);
});

test('a tap marks it read on the server and opens the screen it is about', async () => {
  const {tree, text} = await mount();
  await press(tree, 'Special pricing request QV2-0006');
  await settle(200);
  expect(sent('POST', /\/notifications\/3\/read$/)).toHaveLength(1);
  expect(navigationRef.openScreen).toHaveBeenCalledWith('Pricing');
  expect(text()).toContain('1 unread');
  await unmount(tree);
});

test('mark all read is done on the server', async () => {
  const {tree, text} = await mount();
  await press(tree, 'Mark all read');
  await settle(300);
  expect(sent('POST', /\/notifications\/read-all$/)).toHaveLength(1);
  expect(text()).toContain('0 unread');
  await unmount(tree);
});

test('one notification is deleted with its bin', async () => {
  const {tree, text} = await mount();
  await pressLabel(tree, 'Delete Test request TPR-AB2CD');
  await settle(300);
  expect(sent('DELETE', /\/notifications\/1$/)).toHaveLength(1);
  expect(text()).toContain('Notification deleted.');
  expect(text()).not.toContain('Test request TPR-AB2CD');
  await unmount(tree);
});

test('several are chosen and deleted together, after asking', async () => {
  const {tree, text} = await mount();
  await pressLabel(tree, 'Select notifications');
  expect(text()).toContain('0 selected');
  // In select mode a tap ticks the row; nothing is opened or marked read.
  await press(tree, 'Special pricing request QV2-0006');
  await press(tree, 'Test request TPR-AB2CD');
  expect(text()).toContain('2 selected');
  expect(sent('POST', /\/read$/)).toHaveLength(0);

  await press(tree, 'Delete 2');
  expect(text()).toContain('Delete 2 notifications?');
  expect(sent('POST', /\/notifications\/delete$/)).toHaveLength(0);
  await ReactTestRenderer.act(async () =>
    tree.root.findAll(node => typeof node.props.onPress === 'function' && textOf(node) === 'Delete' && node.props.accessibilityRole === 'button').pop()!.props.onPress(),
  );
  await settle(300);
  expect(sent('POST', /\/notifications\/delete$/)[0].body).toEqual({ids: [3, 1]});
  expect(text()).toContain('2 notifications deleted.');
  expect(text()).toContain('Camp request from Gururaja P Devadiga');
  expect(text()).not.toContain('Special pricing request QV2-0006');
  await unmount(tree);
});

test('select all deletes every notification, not only the ones loaded', async () => {
  const {tree, text} = await mount();
  await pressLabel(tree, 'Select notifications');
  await pressLabel(tree, 'Select all');
  expect(text()).toContain('3 selected');
  await press(tree, 'Delete 3');
  expect(text()).toContain('Delete all notifications?');
  await ReactTestRenderer.act(async () =>
    tree.root.findAll(node => typeof node.props.onPress === 'function' && textOf(node) === 'Delete' && node.props.accessibilityRole === 'button').pop()!.props.onPress(),
  );
  await settle(300);
  expect(sent('POST', /\/notifications\/delete$/)[0].body).toEqual({all: true});
  expect(text()).toContain('No notifications');
  await unmount(tree);
});

test('a new notification shows as a banner in the app, but old ones are not announced at sign-in', async () => {
  jest.spyOn(push, 'getPushToken').mockResolvedValue(null);
  const {tree, text} = await mount(NotificationWatcher);
  await settle(200);
  // The two unread ones were there before: no banner.
  expect(text()).not.toContain('Special pricing request QV2-0006');

  server.notifications.unshift({id: 9, kind: 'camp', title: 'Camp request CR-0010', body: 'Thyroid camp — CR-0010 approved', route: 'Camps', ref: 'CR-0010', from: 'Trapti Chauhan', read: false, at: new Date().toISOString()});
  // A push that arrives while the app is open makes the bell ask again at once.
  await ReactTestRenderer.act(async () => {
    createdStore().dispatch(require('../src/features/notifications/notificationsApi').notificationsApi.util.invalidateTags(['Notifications']));
  });
  await settle(300);
  expect(text()).toContain('Camp request CR-0010');
  expect(text()).toContain('Thyroid camp — CR-0010 approved');
  await unmount(tree);
});

test('this phone is registered for pushes when the person allows them', async () => {
  jest.spyOn(push, 'getPushToken').mockResolvedValue('fcm-token-abc');
  const {tree} = await mount(NotificationWatcher);
  await settle(300);
  expect(sent('POST', /^\/devices$/)[0].body).toEqual({token: 'fcm-token-abc', platform: 'ios'});
  await unmount(tree);
});
