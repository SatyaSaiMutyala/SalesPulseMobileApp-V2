/** DCR against a stand-in server: the day (check-in, check-out, notes), the history and attendance. */
import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {Provider} from 'react-redux';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {launchCamera} from 'react-native-image-picker';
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
  useRoute: () => ({name: 'Dcr'}),
}));

const DcrScreen = require('../src/screens/dcr/DcrScreen').default;
const AttendanceScreen = require('../src/screens/attendance/AttendanceScreen').default;

let server: FakeServer;
beforeEach(() => {
  server = installFakeServer();
  (launchCamera as jest.Mock).mockResolvedValue({assets: [{uri: 'file:///selfie.jpg', fileName: 'selfie.jpg', type: 'image/jpeg', fileSize: 1000}]});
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
  return {tree, text: () => screenText(tree)};
}

const textOf = (node: ReactTestRenderer.ReactTestInstance | string): string =>
  typeof node === 'string' ? node : node.children.map(textOf).join('');
const press = async (tree: Tree, label: string, which: 'first' | 'last' = 'last') => {
  const found = tree.root.findAll(node => typeof node.props.onPress === 'function' && !node.props.disabled && textOf(node).includes(label));
  if (!found.length) {
    throw new Error(`Nothing to press with "${label}"`);
  }
  // The innermost match: the one with the least text around the label.
  const pick = [...found].sort((a, b) => textOf(a).length - textOf(b).length);
  await ReactTestRenderer.act(async () => (which === 'first' ? pick[0] : pick[0]).props.onPress());
};
const pressLabel = (tree: Tree, label: string) =>
  ReactTestRenderer.act(async () =>
    tree.root.findAll(node => typeof node.props.onPress === 'function' && node.props.accessibilityLabel === label).pop()!.props.onPress(),
  );
const type = (tree: Tree, label: string, value: string) =>
  ReactTestRenderer.act(async () =>
    tree.root.find(node => (node.type as any) === 'TextInput' && node.props.accessibilityLabel === label).props.onChangeText(value),
  );
const calls = (path: string, method = 'GET') => server.calls.filter(call => call.path === path && call.method === method);
const unmount = (tree: Tree) => ReactTestRenderer.act(async () => tree.unmount());

test('the day comes from the server: the published plan, not sample visits', async () => {
  const {tree, text} = await mount(<DcrScreen />);
  expect(calls('/dcr/day').length).toBeGreaterThan(0);
  expect(text()).toContain('SEV CLINIC');
  expect(text()).toContain('UDUPI MARKET');
  expect(text()).toContain('0 of 2 visits done');
  expect(text()).not.toContain('SAMPLE');
  expect(text()).not.toContain('Demo control');
  await unmount(tree);
});

test('check-in: selfie first, then the Check In page with the location, HQ asked once, saved on the server', async () => {
  const {tree, text} = await mount(<DcrScreen />);
  await press(tree, 'Check in');
  // The previous app's first step.
  expect(text()).toContain('Capture Selfie');
  expect(text()).toContain('Please take a selfie to confirm your check-in.');

  await press(tree, 'Open Camera');
  await settle(200);
  await settle(100);
  expect(launchCamera).toHaveBeenCalledWith(expect.objectContaining({cameraType: 'front'}));

  // The Check In page: selfie, location and address (looked up by the server).
  expect(text()).toContain('Selfie Verification');
  expect(text()).toContain('Current Location');
  expect(text()).toContain('file:///selfie.jpg');
  expect(text()).toContain('17.443500, 78.461000');
  expect(calls('/dcr/address')[0].query).toEqual({la: '17.4435', lo: '78.461'});
  expect(text()).toContain('MG Road, Udupi, Karnataka');

  // HQ / Ex-HQ is asked before the first check-in of the day.
  await press(tree, 'Submit Check-In');
  expect(text()).toContain('Choose HQ or Ex-HQ for today.');
  expect(calls('/dcr/check-in', 'POST')).toHaveLength(0);
  await press(tree, 'HQ (headquarters town)');
  await press(tree, 'Submit Check-In');
  await settle(200);

  const sent = calls('/dcr/check-in', 'POST')[0];
  expect(sent.body.form).toBe(true);
  expect(text()).toContain('Checked in at SEV CLINIC');
  expect(text()).toContain('In meeting');
  expect(text()).toContain('Check out');

  // Only one meeting at a time.
  await press(tree, 'Check in');
  expect(text()).toContain('Check out of SEV CLINIC first.');
  await unmount(tree);
});

test('no selfie, no check-in; a location that cannot be read says so and can be retried', async () => {
  (launchCamera as jest.Mock).mockResolvedValue({didCancel: true});
  const Geolocation = require('@react-native-community/geolocation');
  Geolocation.getCurrentPosition.mockImplementation((_ok: any, fail: any) => fail({code: 2, message: 'no fix'}));

  const {tree, text} = await mount(<DcrScreen />);
  await press(tree, 'Check in');
  await press(tree, 'Open Camera');
  await settle(200);
  // The camera was closed: still on the first step, nothing sent.
  expect(text()).toContain('Please take a selfie to confirm your check-in.');
  expect(calls('/dcr/check-in', 'POST')).toHaveLength(0);

  (launchCamera as jest.Mock).mockResolvedValue({assets: [{uri: 'file:///selfie.jpg', fileName: 'selfie.jpg', type: 'image/jpeg'}]});
  await press(tree, 'Open Camera');
  await settle(200);
  expect(text()).toContain('Your location could not be read');
  await press(tree, 'Submit Check-In');
  expect(calls('/dcr/check-in', 'POST')).toHaveLength(0);

  Geolocation.getCurrentPosition.mockImplementation((ok: any) => ok({coords: {latitude: 17.4435, longitude: 78.461, accuracy: 18}, mocked: false, timestamp: Date.now()}));
  await press(tree, 'Try again');
  await settle(200);
  expect(text()).toContain('17.443500, 78.461000');
  await unmount(tree);
});

test('check-out is the form of the previous app and closes the visit', async () => {
  const {tree, text} = await mount(<DcrScreen />);
  await press(tree, 'Check in');
  await press(tree, 'Open Camera');
  await settle(200);
  await press(tree, 'HQ (headquarters town)');
  await press(tree, 'Submit Check-In');
  await settle(200);

  await press(tree, 'Check out');
  expect(text()).toContain('Meeting Completed');
  expect(text()).toContain('Next Follow-up Date');
  expect(text()).toContain('Do not follow up');
  expect(text()).toContain('No tasks yet. Tap + to add one.');
  // Nothing is sent until the form is submitted.
  expect(calls('/dcr/visits/501/check-out', 'POST')).toHaveLength(0);

  await pressLabel(tree, 'Meeting completed Yes');
  await press(tree, 'Add Task');
  await type(tree, 'Task 1', 'Send the price list');
  await pressLabel(tree, 'Task 1 done');
  await press(tree, 'Add Task');   // left empty: not sent
  await type(tree, 'Add Notes', 'Owner agreed to a trial.');
  await press(tree, 'Submit Check-Out');
  await settle(200);

  expect(calls('/dcr/visits/501/check-out', 'POST')[0].body).toEqual({
    meeting: true,
    followUp: null,
    tasks: [{text: 'Send the price list', done: true}],
    notes: 'Owner agreed to a trial.',
    la: 17.4435,
    lo: 78.461,
    acc: 18,
  });
  expect(text()).toContain('Check-out submitted successfully!');
  expect(text()).toContain('Meeting completed: Yes');
  expect(text()).toContain('1 of 2 visits done');
  await unmount(tree);
});

test('an unplanned stop is added and removed through the server', async () => {
  const {tree, text} = await mount(<DcrScreen />);
  await press(tree, 'Add unplanned visit');
  await type(tree, 'Client or place *', 'bus stand lab');
  await press(tree, 'Add to today');
  await settle(200);
  expect(calls('/dcr/planned', 'POST')[0].body).toEqual({client: 'bus stand lab'});
  expect(text()).toContain('BUS STAND LAB');
  expect(text()).toContain('Added to today.');

  await press(tree, 'Remove');
  await settle(200);
  expect(server.calls.some(call => call.method === 'DELETE' && call.path === '/dcr/planned/3')).toBe(true);
  expect(text()).not.toContain('BUS STAND LAB');
  await unmount(tree);
});

test('the history: tiles, the needs-a-look filter, the clients view and a report in full', async () => {
  const {tree, text} = await mount(<DcrScreen />);
  await pressLabel(tree, 'Reports');
  await settle(200);

  expect(calls('/dcr/reports').pop()!.query).toEqual({page: '1', per_page: '20'});
  expect(text()).toContain('Gururaja P Devadiga');
  expect(text()).toContain('NEEDS A LOOK · 2');
  expect(text()).toContain('Showing 2 of 2 reports.');
  expect(text()).not.toContain('New DCR');

  await press(tree, 'This month');
  await settle(200);
  expect(calls('/dcr/reports').pop()!.query['filter[from]']).toMatch(/^\d{4}-\d{2}-01$/);

  await press(tree, 'Clients');
  await settle(200);
  expect(calls('/dcr/clients').length).toBe(1);
  expect(text()).toContain('My Accounts');

  await press(tree, 'Reset');
  await press(tree, 'Cards');
  await settle(200);
  await press(tree, 'Syed Arafath');
  await settle(200);
  expect(calls('/dcr/reports/70').length).toBe(1);
  expect(text()).toContain('1 call slot has no location.');
  expect(text()).toContain('Completed');
  await unmount(tree);
});

test('attendance is the check-ins of the reports, with photos and server-side filters', async () => {
  const {tree, text} = await mount(<AttendanceScreen />);
  const first = calls('/dcr/reports')[0].query;
  expect(first).toMatchObject({include: 'visits', 'filter[checked_in]': '1', page: '1'});
  expect(calls('/dcr/days')[0].query.month).toMatch(/^\d{4}-\d{2}$/);
  expect(text()).toContain('Gururaja P Devadiga');
  expect(text()).toContain('3 check-ins');
  expect(text()).toContain('http://test.local/photo-1.jpg');
  expect(text()).toContain('Meeting: Yes');
  expect(text()).not.toContain('Demo data');

  await pressLabel(tree, 'Needs a look');
  await settle(200);
  expect(calls('/dcr/reports').pop()!.query['filter[duplicates]']).toBe('1');

  await pressLabel(tree, 'Check-in 1 at 09:01 AM');
  expect(text()).toContain('Open in Google Maps');
  expect(text()).toContain('Dr Rao');
  await unmount(tree);
});

/** A suggestion lookup: the typing pause, then the server's answer. */
const lookup = async () => {
  await settle(500);
  await settle(200);
};

test('Create DCR: basic information, call cards with their own details, saved on the server', async () => {
  const {tree, text} = await mount(<DcrScreen />);
  await pressLabel(tree, 'Create DCR');
  await settle(200);
  expect(text()).toContain('Create New DCR');
  expect(text()).toContain('Basic Information');
  expect(text()).toContain('Full-Day Joint Work');

  // Nothing is sent until a call names its business.
  await press(tree, 'Submit DCR');
  expect(text()).toContain('Please add at least one new call.');
  await type(tree, 'Doctor Name', 'Dr Rao');
  await press(tree, 'Submit DCR');
  expect(text()).toContain('Please select a hospital/business.');
  expect(calls('/dcr/calls', 'POST')).toHaveLength(0);

  // Business: typed, suggested by the server, picked with its id.
  await type(tree, 'Hospital / Business Name', 'apo');
  await lookup();
  await press(tree, 'APOLLO CLINIC');
  await settle(300);
  expect(text()).toContain('Linked to the pipeline');

  // From / To: picked places give the road distance and the travel time.
  await type(tree, 'From Location', 'udupi');
  await lookup();
  await press(tree, 'Udupi Bus Stand, Udupi, Karnataka');
  await type(tree, 'To Location', 'manipal');
  await lookup();
  await press(tree, 'Manipal, Udupi, Karnataka');
  await settle(300);
  expect(calls('/dcr/route').pop()!.query).toEqual({from: '13.34,74.74', to: '13.35,74.78'});
  expect(text()).toContain('4.6 km');
  expect(text()).toContain('Est. travel time: 1 hr 12 min');

  // Joint work shows the team member picker.
  expect(text()).not.toContain('Team Member');
  await pressLabel(tree, 'Joint work Yes');
  await settle(200);
  expect(text()).toContain('Team Member');

  // A second call starts where the first one ends.
  await press(tree, 'Add More Call Details');
  expect(text()).toContain('Call Details 2');
  const boxes = tree.root.findAll(node => (node.type as any) === 'TextInput' && node.props.accessibilityLabel === 'Hospital / Business Name');
  await ReactTestRenderer.act(async () => boxes[1].props.onChangeText('City Lab, Manipal'));

  await press(tree, 'Submit DCR');
  await settle(300);
  const sent = calls('/dcr/calls', 'POST')[0].body;
  expect(sent.joint).toBe(true);
  expect(sent.calls).toHaveLength(2);
  expect(sent.calls[0]).toMatchObject({client: 'APOLLO CLINIC', accountId: 501, doctor: 'Dr Rao', from: 'Udupi Bus Stand, Udupi, Karnataka', to: 'Manipal, Udupi, Karnataka', km: 4.62, mins: 72});
  expect(sent.calls[1]).toMatchObject({client: 'City Lab, Manipal', accountId: null, from: 'Manipal, Udupi, Karnataka'});
  expect(text()).toContain('DCR created successfully!');
  // The calls are in today's list, ready to check in to.
  expect(text()).toContain('City Lab, Manipal');
  expect(text()).toContain('DCR call');
  await unmount(tree);
});
