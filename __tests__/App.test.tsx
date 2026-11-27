/**
 * Mounts the whole app (providers, navigation, tabs) and checks the Home tab
 * is showing.
 */
import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import App from '../src/App';

test('the app starts on the Home tab', async () => {
  let tree: ReactTestRenderer.ReactTestRenderer | undefined;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(<App />);
  });
  // Let navigation finish its first asynchronous updates.
  await ReactTestRenderer.act(async () => {
    await new Promise<void>(resolve => setTimeout(() => resolve(), 300));
  });

  const output = JSON.stringify(tree!.toJSON());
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
