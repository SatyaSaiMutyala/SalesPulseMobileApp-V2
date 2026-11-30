/** Contract documents on a lead: attaching a real file, opening it and removing it. */
import React from 'react';
import {Alert, Linking} from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import {Provider} from 'react-redux';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {ToastHost} from '../src/components/ui';
import {useLeadQuery} from '../src/features/leads/leadsApi';
import {LeadDocuments} from '../src/screens/pipeline/LeadDocuments';
import {pickDocument} from '../src/services/filePicker';
import {createAppStore} from '../src/store';
import {FakeServer, installFakeServer} from './helpers/fakeServer';
import {SIGNED_IN} from './helpers/session';
import {screenText} from './helpers/text';

jest.mock('../src/services/filePicker', () => ({pickDocument: jest.fn()}));
const picker = pickDocument as jest.Mock;

let server: FakeServer;
let leadId: string;
beforeEach(() => {
  server = installFakeServer();
  const lead = server.leads.find(item => item.st === 'con')!;
  Object.assign(lead, {pay: 'CA', docs: {}});
  leadId = lead.id;
  picker.mockReset();
  jest.spyOn(Linking, 'openURL').mockResolvedValue(true as any);
});
afterEach(() => jest.restoreAllMocks());

type Tree = ReactTestRenderer.ReactTestRenderer;
const settle = (ms = 120) =>
  ReactTestRenderer.act(async () => {
    await new Promise<void>(resolve => setTimeout(() => resolve(), ms));
  });

/** The documents list fed by the lead from the server, as on the lead screen. */
function Harness({canChange}: {canChange: boolean}) {
  const {data: lead} = useLeadQuery(leadId);
  return lead ? <LeadDocuments lead={lead} canChange={canChange} /> : null;
}

async function mount(canChange = true) {
  let tree!: Tree;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(
      <Provider store={createAppStore(SIGNED_IN)}>
        <SafeAreaProvider>
          <Harness canChange={canChange} />
          <ToastHost />
        </SafeAreaProvider>
      </Provider>,
    );
  });
  await settle();
  return {tree, text: () => screenText(tree)};
}

const button = (tree: Tree, label: string) =>
  tree.root.findAll(node => typeof node.props.onPress === 'function' && node.props.accessibilityLabel === label).pop();
const press = async (tree: Tree, label: string) => {
  const found = button(tree, label);
  if (!found) {
    throw new Error(`No button "${label}"`);
  }
  await ReactTestRenderer.act(async () => found.props.onPress());
  await settle();
};
const PAN = 'Business PAN Card';

test('attaching uploads the chosen file and shows it with View, Replace and Remove', async () => {
  picker.mockResolvedValue({uri: 'file:///tmp/pan-card.pdf', name: 'pan-card.pdf', type: 'application/pdf', size: 122880});
  const {tree, text} = await mount();

  expect(text()).toContain('Required');
  expect(button(tree, 'View ' + PAN)).toBeUndefined();
  expect(button(tree, 'Remove ' + PAN)).toBeUndefined();

  await press(tree, 'Attach ' + PAN);
  expect(picker).toHaveBeenCalledWith({title: PAN});
  const upload = server.calls.find(call => call.method === 'POST' && call.path === `/leads/${leadId}/documents`)!;
  expect(upload.body).toMatchObject({form: true, key: 'pan', hasFile: true});

  expect(text()).toContain('Business PAN Card attached.');
  expect(text()).toContain('pan-card.pdf');
  expect(text()).toContain('120 KB');
  expect(button(tree, 'View ' + PAN)).toBeDefined();
  expect(button(tree, 'Replace ' + PAN)).toBeDefined();
  expect(button(tree, 'Remove ' + PAN)).toBeDefined();
  await ReactTestRenderer.act(async () => tree.unmount());
});

test('cancelling the picker sends nothing, and a refused file shows why', async () => {
  picker.mockResolvedValueOnce(null);
  const {tree, text} = await mount();
  await press(tree, 'Attach ' + PAN);
  expect(server.calls.some(call => call.method === 'POST')).toBe(false);

  picker.mockRejectedValueOnce(new Error('The file is too large. The limit is 10 MB.'));
  await press(tree, 'Attach ' + PAN);
  expect(text()).toContain('The file is too large. The limit is 10 MB.');
  expect(server.calls.some(call => call.method === 'POST')).toBe(false);
  await ReactTestRenderer.act(async () => tree.unmount());
});

test('View asks for a fresh link and opens it; Remove asks first', async () => {
  server.leads.find(item => item.id === leadId).docs = {pan: {name: 'pan-card.pdf', size: 122880, ref: 7, mark: 1}};
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  const {tree, text} = await mount();

  await press(tree, 'View ' + PAN);
  expect(server.calls.some(call => call.path === `/leads/${leadId}/documents/pan/link`)).toBe(true);
  expect(Linking.openURL).toHaveBeenCalledWith('http://server.test/files/lead-documents/7?signature=abc');

  await press(tree, 'Remove ' + PAN);
  expect(server.calls.some(call => call.method === 'DELETE')).toBe(false);     // not before the person agrees
  const buttons = alert.mock.calls[0][2] as any[];
  await ReactTestRenderer.act(async () => buttons.find(b => b.text === 'Remove').onPress());
  await settle();
  expect(server.calls.find(call => call.method === 'DELETE')!.path).toBe(`/leads/${leadId}/documents/pan`);
  expect(text()).toContain('Business PAN Card removed.');
  expect(text()).not.toContain('pan-card.pdf');
  await ReactTestRenderer.act(async () => tree.unmount());
});

test('a checker sees and opens the files but cannot change them', async () => {
  server.leads.find(item => item.id === leadId).docs = {pan: {name: 'pan-card.pdf', size: 122880, ref: 7, mark: 1}};
  const {tree} = await mount(false);
  expect(button(tree, 'View ' + PAN)).toBeDefined();
  expect(button(tree, 'Replace ' + PAN)).toBeUndefined();
  expect(button(tree, 'Remove ' + PAN)).toBeUndefined();
  expect(button(tree, 'Attach GST Certificate')).toBeUndefined();
  await ReactTestRenderer.act(async () => tree.unmount());
});
