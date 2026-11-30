/**
 * Mounts the whole app (providers, navigation, tabs) for a signed-in person and
 * checks the Home tab is showing. Sign-in itself is covered in auth.test.tsx.
 */
import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import App from '../src/App';
import {createAppStore} from '../src/store';
import {SIGNED_IN, USER} from './helpers/session';
import {screenText} from './helpers/text';

test('the app starts on the Home tab', async () => {
  // The start-up profile refresh has no server to talk to here; that is fine.
  (globalThis as any).fetch = jest.fn(async () => {
    throw new TypeError('Network request failed');
  });
  const Keychain = require('react-native-keychain');
  await Keychain.setGenericPassword(
    'session',
    JSON.stringify({token: SIGNED_IN.auth.token, expiresAt: null, user: USER}),
  );

  let tree: ReactTestRenderer.ReactTestRenderer | undefined;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(<App store={createAppStore()} />);
  });
  // Let navigation finish its first asynchronous updates.
  await ReactTestRenderer.act(async () => {
    await new Promise<void>(resolve => setTimeout(() => resolve(), 300));
  });

  const output = screenText(tree!);
  expect(output).toContain('Hello, ');
  expect(output).toContain('SALES PULSE 365');
  // All five tabs are in the tab bar.
  for (const label of ['Home', 'Pipeline', 'Field', 'Requests', 'More']) {
    expect(output).toContain(`"${label}"`);
  }

  await ReactTestRenderer.act(async () => {
    tree!.unmount();
  });
});
