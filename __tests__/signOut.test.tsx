/** Sign out from the More screen: the app asks first, in its own pop-up. */
import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {Provider} from 'react-redux';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {ToastHost} from '../src/components/ui';
import {createAppStore} from '../src/store';
import {AppStoreProvider} from '../src/store/AppStore';
import {installFakeServer} from './helpers/fakeServer';
import {SIGNED_IN} from './helpers/session';
import {screenText} from './helpers/text';

const mockNavigation = {navigate: jest.fn(), goBack: jest.fn(), addListener: jest.fn(() => jest.fn())};
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => mockNavigation,
  useRoute: () => ({name: 'More'}),
}));

const {MoreScreen} = require('../src/screens/more/MoreScreen');

const settle = (ms = 80) =>
  ReactTestRenderer.act(async () => {
    await new Promise<void>(resolve => setTimeout(() => resolve(), ms));
  });

const textOf = (node: ReactTestRenderer.ReactTestInstance | string): string =>
  typeof node === 'string' ? node : node.children.map(textOf).join('');

async function mount() {
  installFakeServer();
  const store = createAppStore(SIGNED_IN);
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(
      <Provider store={store}>
        <SafeAreaProvider>
          <AppStoreProvider>
            <MoreScreen />
            <ToastHost />
          </AppStoreProvider>
        </SafeAreaProvider>
      </Provider>,
    );
  });
  await settle();
  /** Presses the control whose text is exactly `label` (the last one drawn: the pop-up is on top). */
  const press = (label: string) =>
    ReactTestRenderer.act(async () =>
      tree.root
        .findAll(node => typeof node.props.onPress === 'function' && !node.props.disabled && textOf(node).replace(/icon:[a-z-]+/g, '') === label)
        .pop()!
        .props.onPress(),
    );
  return {tree, store, press, text: () => screenText(tree)};
}

test('signing out asks first, and Cancel keeps the person signed in', async () => {
  const {tree, store, press, text} = await mount();
  expect(text()).not.toContain('Sign out?');

  await press('Sign out');
  expect(text()).toContain('Sign out?');
  expect(text()).toContain('You will be signed out of Sales Pulse 365 on this phone.');

  await press('Cancel');
  expect(text()).not.toContain('Sign out?');
  expect(store.getState().auth.status).toBe('signedIn');
  await ReactTestRenderer.act(async () => tree.unmount());
});

test('confirming signs the person out', async () => {
  const {tree, store, press, text} = await mount();
  await press('Sign out');
  expect(text()).toContain('Sign out?');
  // The pop-up's own button, drawn after the row of the same name.
  await press('Sign out');
  await settle(200);
  expect(store.getState().auth.status).not.toBe('signedIn');
  await ReactTestRenderer.act(async () => tree.unmount());
});

test('signing out of all devices has its own question', async () => {
  const {tree, press, text} = await mount();
  await ReactTestRenderer.act(async () =>
    tree.root.findAll(node => typeof node.props.onPress === 'function' && textOf(node).includes('Sign out of all devices')).pop()!.props.onPress(),
  );
  expect(text()).toContain('Sign out of all devices?');
  expect(text()).toContain('Every phone signed in with your account');
  await press('Cancel');
  expect(text()).not.toContain('Sign out of all devices?');
  await ReactTestRenderer.act(async () => tree.unmount());
});
