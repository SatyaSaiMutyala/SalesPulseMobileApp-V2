/** The brochure library against a stand-in server: the list, opening a PDF, uploading, removing, email and upload access. */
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
  useRoute: () => ({name: 'Brochures'}),
}));

const BrochuresScreen = require('../src/screens/brochures/BrochuresScreen').default;
const {Linking} = require('react-native');
const picker = require('@react-native-documents/picker');

let server: FakeServer;
beforeEach(() => {
  server = installFakeServer();
  jest.spyOn(Linking, 'openURL').mockResolvedValue(true as any);
  picker.pick.mockReset();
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
            <BrochuresScreen />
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
const sent = (method: string, path: RegExp) => server.calls.filter(call => call.method === method && path.test(call.path));
const unmount = (tree: Tree) => ReactTestRenderer.act(async () => tree.unmount());

test('the library, its tabs and what I may do come from the server', async () => {
  const {tree, text} = await mount();
  expect(text()).toContain('3 brochures');
  expect(text()).toContain('Lab Franchise Brochure');
  expect(text()).toContain('869 KB');
  // A tab only for a category that holds a brochure.
  expect(text()).toContain('Corporate');
  expect(text()).not.toContain('Partnership');
  // An old row without a file has nothing to open.
  expect(text()).toContain('No file was attached to this brochure.');
  expect(text()).toContain('Upload brochure');
  expect(text()).not.toContain('VIEWING AS');
  await unmount(tree);
});

test('search, category and sort are sent to the server', async () => {
  const {tree, text} = await mount();
  const last = () => server.calls.filter(call => call.path === '/brochures' && call.method === 'GET').pop()!.query;

  await press(tree, 'Corporate');
  await settle(200);
  expect(last()['filter[category]']).toBe('Corporate');
  expect(text()).not.toContain('Lab Franchise Brochure');

  await press(tree, 'A to Z');
  await settle(200);
  expect(last().sort).toBe('az');

  await type(tree, 'Search brochures…', 'overview');
  await settle(700);
  await settle(200);
  expect(last().search).toBe('overview');
  await unmount(tree);
});

test('opening a brochure asks the server for a link and hands it to the phone', async () => {
  const {tree} = await mount();
  await press(tree, 'Open PDF');
  await settle(200);
  expect(sent('GET', /\/brochures\/27\/link$/)).toHaveLength(1);
  expect(Linking.openURL).toHaveBeenCalledWith('https://files.example.test/brochure-files/27?signature=abc');
  await unmount(tree);
});

test('a brochure is uploaded with a real PDF chosen on the phone', async () => {
  const {tree, text} = await mount();
  await press(tree, 'Upload brochure');
  await type(tree, 'Title', 'Camp Offer Brochure');
  await press(tree, 'Upload');
  expect(text()).toContain('Please choose a PDF file.');
  expect(sent('POST', /^\/brochures$/)).toHaveLength(0);

  picker.pick.mockResolvedValue([{uri: 'file:///tmp/camp-offer.pdf', name: 'camp-offer.pdf', type: 'application/pdf', size: 122880}]);
  await press(tree, 'Choose a PDF');
  await settle(100);
  expect(text()).toContain('camp-offer.pdf');
  expect(text()).toContain('120 KB');

  await press(tree, 'Upload');
  await settle(300);
  const made = sent('POST', /^\/brochures$/)[0].body;
  expect(made.hasFile).toBe(true);
  expect(made.fields).toMatchObject({title: 'Camp Offer Brochure', cat: 'Franchise'});
  expect(text()).toContain('Brochure uploaded');
  expect(text()).toContain('Camp Offer Brochure');
  await unmount(tree);
});

test('a file that is not a PDF is refused before anything is sent', async () => {
  const {tree, text} = await mount();
  await press(tree, 'Upload brochure');
  picker.pick.mockResolvedValue([{uri: 'file:///tmp/photo.png', name: 'photo.png', type: 'image/png', size: 2000}]);
  await press(tree, 'Choose a PDF');
  await settle(100);
  expect(text()).toContain('Only PDF files can be uploaded.');
  await unmount(tree);
});

test('removing asks first, then removes on the server', async () => {
  const {tree, text} = await mount();
  await pressLabel(tree, 'Remove Lab Franchise Brochure');
  expect(text()).toContain('Remove this brochure?');
  expect(sent('DELETE', /\/brochures\/27$/)).toHaveLength(0);
  await ReactTestRenderer.act(async () =>
    tree.root.findAll(node => typeof node.props.onPress === 'function' && textOf(node) === 'Remove' && node.props.accessibilityRole === 'button').pop()!.props.onPress(),
  );
  await settle(300);
  expect(sent('DELETE', /\/brochures\/27$/)).toHaveLength(1);
  expect(text()).toContain('Brochure removed');
  expect(text()).toContain('2 brochures');
  await unmount(tree);
});

test('email is checked, then sent by the server; a refusal is shown as it is', async () => {
  const {tree, text} = await mount();
  await press(tree, 'Email');
  await press(tree, 'Send email');
  expect(text()).toContain('Add at least one email address in To.');
  await type(tree, 'To', 'client@company.test, not-an-email');
  await press(tree, 'Send email');
  expect(text()).toContain('is not a valid email address.');
  expect(sent('POST', /\/email$/)).toHaveLength(0);

  await type(tree, 'To', 'client@company.test');
  await press(tree, 'Send email');
  await settle(300);
  expect(sent('POST', /\/brochures\/27\/email$/)[0].body).toMatchObject({to: ['client@company.test'], cc: [], subject: 'TrustLab – Lab Franchise Brochure', copy_me: true});
  expect(text()).toContain('sent to 1 address');

  server.overrides['POST /brochures/27/email'] = [503, {success: false, message: 'Email is not set up on this server yet, so nothing was sent.', code: 'mail_not_set_up'}];
  await press(tree, 'Email');
  await type(tree, 'To', 'client@company.test');
  await press(tree, 'Send email');
  await settle(300);
  expect(text()).toContain('Email is not set up on this server yet, so nothing was sent.');
  await unmount(tree);
});

test('management ticks who may upload, on the server', async () => {
  const {tree, text} = await mount();
  await press(tree, 'Upload access');
  await settle(200);
  expect(text()).toContain('Trapti Chauhan');
  await pressLabel(tree, 'Upload access for Gururaja P Devadiga');
  await settle(300);
  expect(sent('PUT', /\/brochures\/uploaders\/TLE0001$/)[0].body).toEqual({allowed: true});
  expect(text()).toContain('Gururaja P Devadiga can now upload brochures');
  expect(server.brochureUploaders).toEqual(['TLE0001']);
  await unmount(tree);
});
