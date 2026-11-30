/**
 * The new-lead form: its dropdowns take their choices from the server, the address is a
 * chain, a PIN code fills the chain, and what is chosen is what gets sent.
 */
import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {Provider} from 'react-redux';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {ToastHost} from '../src/components/ui';
import {NewLeadSheet} from '../src/screens/pipeline/NewLeadSheet';
import {createAppStore} from '../src/store';
import {AppStoreProvider} from '../src/store/AppStore';
import {FakeServer, installFakeServer} from './helpers/fakeServer';
import {SIGNED_IN} from './helpers/session';
import {screenText} from './helpers/text';

let server: FakeServer;
beforeEach(() => {
  server = installFakeServer();
});

const settle = (ms = 80) =>
  ReactTestRenderer.act(async () => {
    await new Promise<void>(resolve => setTimeout(() => resolve(), ms));
  });

async function mount(onDone = jest.fn()) {
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(
      <Provider store={createAppStore(SIGNED_IN)}>
        <SafeAreaProvider>
          <AppStoreProvider>
            <NewLeadSheet visible onClose={jest.fn()} onDone={onDone} />
            <ToastHost />
          </AppStoreProvider>
        </SafeAreaProvider>
      </Provider>,
    );
  });
  await settle();
  return {tree, onDone, text: () => screenText(tree)};
}

type Tree = ReactTestRenderer.ReactTestRenderer;
const textOf = (node: ReactTestRenderer.ReactTestInstance | string): string =>
  typeof node === 'string' ? node : node.children.map(textOf).join('');
const input = (tree: Tree, label: string) =>
  tree.root.find(node => (node.type as any) === 'TextInput' && node.props.accessibilityLabel === label);
const type = (tree: Tree, label: string, value: string) =>
  ReactTestRenderer.act(async () => input(tree, label).props.onChangeText(value));
/** The dropdown's own button (it carries the field label for screen readers). */
const dropdown = (tree: Tree, label: string) =>
  tree.root.find(
    node => (node.type as any) === 'View' && node.props.accessibilityRole === 'button' && node.props.accessibilityLabel === label,
  );
const shownIn = (tree: Tree, label: string): string => dropdown(tree, label).props.accessibilityValue.text;
const press = async (tree: Tree, label: string) => {
  const found = tree.root.findAll(node => typeof node.props.onPress === 'function' && textOf(node).trim() === label);
  if (!found.length) {
    throw new Error(`Nothing to press with "${label}"`);
  }
  await ReactTestRenderer.act(async () => found[found.length - 1].props.onPress());
};
/** Opens a dropdown and picks one of its choices. */
const choose = async (tree: Tree, label: string, option: string) => {
  const field = tree.root.findAll(
    node => typeof node.props.onPress === 'function' && node.props.accessibilityLabel === label && node.props.accessibilityRole === 'button',
  );
  await ReactTestRenderer.act(async () => field[field.length - 1].props.onPress());
  const choices = tree.root.findAll(
    node => typeof node.props.onPress === 'function' && node.props.accessibilityState?.selected !== undefined && textOf(node).startsWith(option),
  );
  if (!choices.length) {
    throw new Error(`"${label}" has no choice "${option}"`);
  }
  await ReactTestRenderer.act(async () => choices[choices.length - 1].props.onPress());
  await settle();
};

test('the dropdowns offer the server lists, and a PIN code fills the whole address', async () => {
  const {tree, onDone, text} = await mount();

  // Step 1: business. The lists are the ones the server sent.
  await type(tree, 'Business name *', 'Sunrise clinic');
  await press(tree, 'Next');
  expect(text()).toContain('Please select a business type.');
  await choose(tree, 'Business type *', 'Hospital');
  await choose(tree, 'Legal business type', 'Private Limited');
  await choose(tree, 'Lead source', 'Referral');
  expect(shownIn(tree, 'Business type *')).toBe('Hospital');
  await press(tree, 'Next');

  // Step 2: address. Lower levels wait for the level above.
  expect(dropdown(tree, 'State *').props.accessibilityState.disabled).toBe(true);
  await type(tree, 'PIN code *', '500034');
  await settle(200);
  expect(text()).toContain('Filled from the Geo Master');
  expect(shownIn(tree, 'Zone')).toBe('South');
  expect(shownIn(tree, 'State *')).toBe('Telangana');
  expect(shownIn(tree, 'Region')).toBe('Hyderabad');
  expect(shownIn(tree, 'Sales territory')).toBe('Banjara Hills');
  expect(shownIn(tree, 'Locality')).toBe('Banjara Hills');
  await press(tree, 'Next');

  // Step 3: contact.
  await choose(tree, 'Salutation', 'Dr.');
  await type(tree, 'Contact person *', 'Asha Rao');
  await choose(tree, 'Department', 'Clinical');
  await choose(tree, 'Authority', 'Decision Maker');
  await type(tree, 'Phone *', '9876543210');
  await press(tree, 'Next');

  // Step 4: values, then save.
  await type(tree, 'Expected sale per month (₹) *', '150000');
  await press(tree, 'Create lead');
  await settle(200);

  const saved = server.calls.find(call => call.method === 'POST' && call.path === '/leads')!;
  expect(saved.body).toMatchObject({
    n: 'Sunrise clinic', t: 'Hospital', lt: 'Private Limited', src: 'Referral',
    pin: '500034', zone: 'South', s: 'Telangana', rg: 'Hyderabad', ar: 'Hyderabad Central',
    tr: 'Banjara Hills', trc: 'TG-HYD-A01-T02', loc: 'Banjara Hills',
    sal: 'Dr.', c: 'Asha Rao', dept: 'Clinical', auth: 'Decision Maker', ph: '9876543210', val: 150000,
  });
  expect(onDone).toHaveBeenCalledWith('LEAD-9001');

  await ReactTestRenderer.act(async () => tree.unmount());
});

test('the address can be chosen level by level, and a locality sets the PIN code', async () => {
  const {tree} = await mount();
  await type(tree, 'Business name *', 'Sunrise clinic');
  await choose(tree, 'Business type *', 'Clinic');
  await press(tree, 'Next');

  await choose(tree, 'Zone', 'South');
  expect(server.calls.some(call => call.path === '/masters/geo/states' && call.query['filter[zone]'] === 'South')).toBe(true);
  await choose(tree, 'State *', 'Telangana');
  expect(server.calls.some(call => call.path === '/masters/geo/regions' && call.query['filter[state]'] === 'TG')).toBe(true);
  await choose(tree, 'Region', 'Hyderabad');
  await choose(tree, 'Sales territory', 'Banjara Hills');
  expect(server.calls.some(call => call.path === '/masters/geo/pins' && call.query['filter[territory]'] === 'TG-HYD-A01-T02')).toBe(true);
  await choose(tree, 'Locality', 'Banjara Hills');

  expect(input(tree, 'PIN code *').props.value).toBe('500034');

  // Changing a higher level clears what was chosen below it.
  await choose(tree, 'Zone', 'North');
  expect(shownIn(tree, 'State *')).toBe('Select state');
  expect(shownIn(tree, 'Sales territory')).toBe('Choose a region first');

  await ReactTestRenderer.act(async () => tree.unmount());
});

test('a PIN code only India Post knows fills the locality, state and zone', async () => {
  const {tree, text} = await mount();
  await type(tree, 'Business name *', 'Sunrise clinic');
  await choose(tree, 'Business type *', 'Clinic');
  await press(tree, 'Next');

  await type(tree, 'PIN code *', '500099');
  await settle(200);
  expect(server.calls.some(call => call.path === '/masters/geo/pin/500099')).toBe(true);
  expect(text()).toContain('This PIN is not in the Geo Master yet. Locality, state and zone come from India Post');
  expect(shownIn(tree, 'Zone')).toBe('South');
  expect(shownIn(tree, 'State *')).toBe('Telangana');
  expect(shownIn(tree, 'Locality')).toBe('Chintal');
  // The region and territory are not known for it: they are chosen from the Geo Master.
  expect(shownIn(tree, 'Region')).toBe('Select region');

  // India Post lists two post offices for this PIN.
  await choose(tree, 'Locality', 'Jeedimetla');
  expect(shownIn(tree, 'Locality')).toBe('Jeedimetla');
  await press(tree, 'Next');
  expect(text()).toContain('Contact person *');

  await ReactTestRenderer.act(async () => tree.unmount());
});

test('a PIN code that nobody knows is not accepted', async () => {
  const {tree, text} = await mount();
  await type(tree, 'Business name *', 'Sunrise clinic');
  await choose(tree, 'Business type *', 'Clinic');
  await press(tree, 'Next');

  await type(tree, 'PIN code *', '999999');
  await settle(200);
  expect(text()).toContain('PIN code not recognised. Check the 6 digits.');
  // Even with a state chosen by hand, the form does not go on.
  await choose(tree, 'Zone', 'South');
  await choose(tree, 'State *', 'Telangana');
  await press(tree, 'Next');
  expect(text()).toContain('PIN code not recognised. Check the 6 digits.');
  expect(text()).not.toContain('Contact person *');

  await ReactTestRenderer.act(async () => tree.unmount());
});

test('a PIN code outside the person’s locations is refused, and the pickers ask only for their own places', async () => {
  const {tree, text} = await mount();
  await type(tree, 'Business name *', 'Sunrise clinic');
  await choose(tree, 'Business type *', 'Clinic');
  await press(tree, 'Next');

  // Every place list is asked for with "mine": the server then sends only this person's locations.
  const zones = server.calls.find(call => call.path === '/masters/geo/zones')!;
  expect(zones.query['filter[mine]']).toBe('1');

  await type(tree, 'PIN code *', '560011');
  await settle(200);
  expect(text()).toContain('This PIN code is outside your locations.');
  // The address is not filled from it, and the form does not go on.
  expect(text()).not.toContain('Filled from the Geo Master');
  await press(tree, 'Next');
  expect(text()).toContain('This PIN code is outside your locations.');
  expect(text()).not.toContain('Contact person *');

  await ReactTestRenderer.act(async () => tree.unmount());
});
