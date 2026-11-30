/** Contacts against a stand-in server: what the list asks for, and saving a contact. */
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
  useRoute: () => ({name: 'Contacts'}),
}));

const ContactsScreen = require('../src/screens/contacts/ContactsScreen').default;

let server: FakeServer;
beforeEach(() => {
  server = installFakeServer();
});

const settle = (ms = 80) =>
  ReactTestRenderer.act(async () => {
    await new Promise<void>(resolve => setTimeout(() => resolve(), ms));
  });

async function mount(element: React.ReactElement) {
  let tree!: ReactTestRenderer.ReactTestRenderer;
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
  return {tree, text: () => screenText(tree)};
}

const textOf = (node: ReactTestRenderer.ReactTestInstance | string): string =>
  typeof node === 'string' ? node : node.children.map(textOf).join('');
const press = async (tree: ReactTestRenderer.ReactTestRenderer, label: string) => {
  const found = tree.root.findAll(node => typeof node.props.onPress === 'function' && textOf(node).includes(label));
  if (!found.length) {
    throw new Error(`Nothing to press with "${label}"`);
  }
  await ReactTestRenderer.act(async () => found[found.length - 1].props.onPress());
};
const input = (tree: ReactTestRenderer.ReactTestRenderer, label: string) =>
  tree.root.find(node => (node.type as any) === 'TextInput' && node.props.accessibilityLabel === label);
const listCalls = () => server.calls.filter(call => call.path === '/contacts' && call.method === 'GET');
const lastList = () => listCalls()[listCalls().length - 1];

test('the list, its tiles and its tabs come from the server', async () => {
  const {tree, text} = await mount(<ContactsScreen />);

  expect(lastList().query).toEqual({page: '1', per_page: '20', sort: 'business', 'filter[segment]': 'customer'});
  expect(text()).toContain(server.contacts[0].name);
  expect(text()).toContain(`${server.contacts.length} contacts`);

  // A tab asks the server for that slice; the tiles keep showing the whole picture.
  await press(tree, 'Missing phone');
  await settle();
  expect(lastList().query['filter[missing]']).toBe('phone');
  const withoutPhone = server.contacts.filter(contact => !contact.ph);
  expect(text()).toContain(withoutPhone[0].name);
  expect(text()).toContain(`${server.contacts.length} contacts`);

  await ReactTestRenderer.act(async () => tree.unmount());
});

test('corporate contacts ask for the corporate list', async () => {
  const {tree} = await mount(<ContactsScreen corp />);
  expect(lastList().query['filter[segment]']).toBe('corporate');
  await ReactTestRenderer.act(async () => tree.unmount());
});

test('search waits for typing to stop and is sent to the server', async () => {
  const {tree} = await mount(<ContactsScreen />);
  const before = listCalls().length;
  const box = tree.root.find(node => (node.type as any) === 'TextInput' && /Search/.test(node.props.placeholder || ''));
  for (const typed of ['b', 'bi', 'bipin']) {
    await ReactTestRenderer.act(async () => box.props.onChangeText(typed));
  }
  expect(listCalls().length).toBe(before);
  await settle(600);
  expect(listCalls().length).toBe(before + 1);
  expect(lastList().query).toMatchObject({page: '1', search: 'bipin'});
  await ReactTestRenderer.act(async () => tree.unmount());
});

test('a new contact is checked on the phone, saved on the server, and the list refreshes', async () => {
  const {tree, text} = await mount(<ContactsScreen />);
  await press(tree, 'New');

  // Nothing is sent while the form has problems.
  await press(tree, 'Save contact');
  expect(text()).toContain('Name is required.');
  expect(text()).toContain('Business is required.');
  expect(server.calls.some(call => call.method === 'POST')).toBe(false);

  await ReactTestRenderer.act(async () => input(tree, 'Name *').props.onChangeText('Nurse Joy'));
  await ReactTestRenderer.act(async () => input(tree, 'Business *').props.onChangeText('city hospital'));
  await ReactTestRenderer.act(async () => input(tree, 'Phone').props.onChangeText('98765'));
  await press(tree, 'Save contact');
  expect(text()).toContain('Enter a 10-digit mobile number.');

  await ReactTestRenderer.act(async () => input(tree, 'Phone').props.onChangeText('9876543210'));
  const lists = listCalls().length;
  await press(tree, 'Save contact');
  await settle(200);

  const saved = server.calls.find(call => call.method === 'POST')!;
  expect(saved.path).toBe('/contacts');
  expect(saved.body).toMatchObject({name: 'Nurse Joy', biz: 'city hospital', ph: '9876543210', segment: 'customer'});
  expect(text()).toContain('Contact saved.');
  // The list was fetched again and shows the new contact.
  expect(listCalls().length).toBeGreaterThan(lists);
  expect(text()).toContain('Nurse Joy');

  await ReactTestRenderer.act(async () => tree.unmount());
});

test('editing keeps the business fixed and sends only the editable fields', async () => {
  const {tree} = await mount(<ContactsScreen />);
  // A contact whose saved details pass the form's own checks.
  const first = server.contacts.find(contact => !contact.ph)!;
  await press(tree, first.name);

  expect(input(tree, 'Business').props.editable).toBe(false);
  await ReactTestRenderer.act(async () => input(tree, 'Designation').props.onChangeText('Lab head'));
  await press(tree, 'Save contact');
  await settle(200);

  const saved = server.calls.find(call => call.method === 'PUT')!;
  expect(saved.path).toBe(`/contacts/${first.id}`);
  expect(saved.body).toMatchObject({name: first.name, des: 'Lab head'});
  expect(saved.body.biz).toBeUndefined();

  await ReactTestRenderer.act(async () => tree.unmount());
});

test('a problem the server finds is shown under the field and in the snackbar', async () => {
  server.overrides['POST /contacts'] = [422, {
    success: false, message: 'Enter a 10-digit mobile number.', code: 'validation_failed', errors: {ph: ['Enter a 10-digit mobile number.']},
  }];
  const {tree, text} = await mount(<ContactsScreen />);
  await press(tree, 'New');
  await ReactTestRenderer.act(async () => input(tree, 'Name *').props.onChangeText('Nurse Joy'));
  await ReactTestRenderer.act(async () => input(tree, 'Business *').props.onChangeText('City Hospital'));
  await press(tree, 'Save contact');
  await settle(200);

  expect(text().split('Enter a 10-digit mobile number.').length - 1).toBeGreaterThanOrEqual(2);
  // The form stays open with what was typed.
  expect(input(tree, 'Name *').props.value).toBe('Nurse Joy');
  await ReactTestRenderer.act(async () => tree.unmount());
});
