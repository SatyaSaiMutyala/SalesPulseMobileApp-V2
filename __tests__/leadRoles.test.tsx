/**
 * What a normal user and an admin see on a lead in the stages where the next step is
 * management's: checking the contract, the client's signature, TDPL approval and client setup.
 */
import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {Provider} from 'react-redux';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {createAppStore} from '../src/store';
import {AppStoreProvider} from '../src/store/AppStore';
import {FakeServer, installFakeServer} from './helpers/fakeServer';
import {SIGNED_IN} from './helpers/session';
import {screenText} from './helpers/text';

let mockRoute: {name: string; params?: any} = {name: 'Lead'};
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({navigate: jest.fn(), goBack: jest.fn(), addListener: jest.fn(() => jest.fn())}),
  useRoute: () => mockRoute,
}));
const {LeadScreen} = require('../src/screens/pipeline/LeadScreen');

// What the server says each may do. The e-signature steps depend on the stage, so `admin(stage)` fills them in.
const USER = {
  verify: false, record_client_signature: false, tdpl_sign: false, setup: false, change_owner: false, is_owner: true,
  edit: false, send_contract: false, resend_contract: false, send_tdpl_link: false, demo_sign: false,
};
const admin = (stage: string, more: object = {}) => ({
  verify: true, record_client_signature: true, tdpl_sign: true, setup: true, change_owner: true, is_owner: false,
  edit: true, send_contract: stage === 'ver', resend_contract: stage === 'cli', send_tdpl_link: stage === 'pen', demo_sign: false,
  ...more,
});
const ADMIN = admin('');
const CHECKS = {nm: 1, gp: 1, pr: 1, py: 1, dc: 1, sa: 1, tm: 1};

let server: FakeServer;
beforeEach(() => {
  server = installFakeServer();
});

/** Opens a lead put in `stage`, seen by someone with these permissions. */
async function open(stage: string, can: object, more: object = {}) {
  const lead = server.leads[0];
  Object.assign(lead, {st: stage, pay: 'CA', can, ...more});
  mockRoute = {name: 'Lead', params: {id: lead.id}};
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(
      <Provider store={createAppStore(SIGNED_IN)}>
        <SafeAreaProvider>
          <AppStoreProvider>
            <LeadScreen />
          </AppStoreProvider>
        </SafeAreaProvider>
      </Provider>,
    );
  });
  await ReactTestRenderer.act(async () => {
    await new Promise<void>(resolve => setTimeout(() => resolve(), 120));
  });
  const text = screenText(tree);
  await ReactTestRenderer.act(async () => tree.unmount());
  return text;
}

test('contract verification: only the checker can answer, sign off and send to the client', async () => {
  const user = await open('ver', USER, {vc: CHECKS, vs: 1, vby: 'Venkata Suman', vat: '2026-11-28'});
  expect(user).toContain('Verified. Management emails the contract to the client for signature.');
  expect(user).not.toContain('Send to client for signature →');
  expect(user).not.toContain('Withdraw sign-off');

  const manager = await open('ver', admin('ver'), {vc: CHECKS, vs: 1, vby: 'Venkata Suman', vat: '2026-11-28'});
  expect(manager).toContain('Send to client for signature →');
  expect(manager).toContain('Withdraw sign-off');

  // Not signed off yet: the admin signs off, the user is told HQ is checking.
  expect(await open('ver', ADMIN, {vc: CHECKS, vs: 0})).toContain('Sign off');
  const waiting = await open('ver', USER, {vc: {}, vs: 0});
  // A sales person is told HQ is checking, and gets no sign-off.
  expect(waiting).toContain('HQ is checking this contract. You will see the result here.');
  expect(waiting).not.toContain('"Sign off"');
  // The checker is picked in "Verified by", and each issue asks for a remark.
  const checking = await open('ver', ADMIN, {vc: {...CHECKS, gp: 2}, vs: 0});
  expect(checking).toContain('Verified by');
  expect(checking).toContain('Remark: GST and PAN details match the certificates');
  expect(checking).toContain('Return to sales');
});

test('client approval: the client signs from the emailed link; management can only send it again', async () => {
  const mail = {es: {to: 'client@example.test', at: '2026-11-27 16:20', st: 'pending', signed: null}, sent: '2026-11-27'};
  const user = await open('cli', USER, mail);
  expect(user).toContain('Signing link emailed to client@example.test on 2026-11-27 16:20.');
  expect(user).toContain('moves to TDPL Approval by itself');
  expect(user).not.toContain('Resend signing link');
  expect(user).not.toContain('client has signed');

  const manager = await open('cli', admin('cli'), mail);
  expect(manager).toContain('Resend signing link');
  // Signing in place of the client is not offered on a production server.
  expect(manager).not.toContain('Demo only');
  expect(await open('cli', admin('cli', {demo_sign: true}), mail)).toContain('Demo only: client has signed');

  // No mail on record: it says so, and the button sends the first one.
  const none = await open('cli', admin('cli'), {es: null});
  expect(none).toContain('No signing email has been sent to the client yet.');
  expect(none).toContain('Email signing link');
});

test('TDPL approval: TDPL signs from their own emailed link', async () => {
  const user = await open('pen', USER, {ck: {}, es1: null});
  expect(user).toContain('Pending TDPL approval.');
  expect(user).not.toContain('TDPL signing link"');
  expect(user).not.toContain('Move to Client Setup →');

  const manager = await open('pen', admin('pen'), {ck: {}, es1: null});
  expect(manager).toContain('No signing link has been emailed to TDPL’s authorised signatory yet.');
  expect(manager).toContain('Email TDPL signing link');
  expect(manager).not.toContain('Demo only');
  const sentAlready = await open('pen', admin('pen'), {ck: {}, es1: {name: 'Venkata Suman', to: 'cmd@example.test', at: '2026-11-28 12:00', st: 'pending', signed: null}});
  expect(sentAlready).toContain('Signing link emailed to Venkata Suman (cmd@example.test) on 2026-11-28 12:00.');
  expect(sentAlready).toContain('Resend TDPL signing link');
  expect(await open('pen', admin('pen', {demo_sign: true}), {ck: {}})).toContain('Demo only: sign as TDPL authorised signatory');

  expect(await open('pen', admin('pen'), {ck: {ts: 1, em: 1}, code: 'KA133CLCA'})).toContain('Move to Client Setup →');
  expect(await open('pen', USER, {ck: {ts: 1, em: 1}, code: 'KA133CLCA'})).not.toContain('Move to Client Setup →');
});

test('sending for signature is done by the server: the lead moves only when the mail went out', async () => {
  const lead = server.leads[0];
  Object.assign(lead, {st: 'ver', pay: 'CA', em: '', vc: CHECKS, vs: 1, vby: 'Venkata Suman', vat: '2026-11-28', can: admin('ver')});
  mockRoute = {name: 'Lead', params: {id: lead.id}};
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(
      <Provider store={createAppStore(SIGNED_IN)}>
        <SafeAreaProvider>
          <AppStoreProvider>
            <LeadScreen />
          </AppStoreProvider>
        </SafeAreaProvider>
      </Provider>,
    );
  });
  const settle = (ms = 150) =>
    ReactTestRenderer.act(async () => {
      await new Promise<void>(resolve => setTimeout(() => resolve(), ms));
    });
  const textOf = (node: any): string => (typeof node === 'string' ? node : node.children.map(textOf).join(''));
  const press = (label: string) =>
    ReactTestRenderer.act(async () =>
      tree.root
        .findAll(node => typeof node.props.onPress === 'function' && !node.props.disabled && textOf(node).includes(label))
        .sort((a, b) => textOf(a).length - textOf(b).length)[0]
        .props.onPress(),
    );
  const sends = () => server.calls.filter(call => call.method === 'POST' && /\/contract\/send$/.test(call.path));
  await settle();

  // No client email: the screen warns before, and the server's reason is shown under the button.
  expect(screenText(tree)).toContain('This lead has no email.');
  await press('Send to client for signature →');
  await settle();
  expect(sends()).toHaveLength(1);
  expect(screenText(tree)).toContain('This lead has no email address. Add it with Edit lead, then send again.');
  expect(lead.st).toBe('ver');
  // Nothing was changed by a plain save.
  expect(server.calls.filter(call => call.method === 'PATCH')).toHaveLength(0);

  lead.em = 'client@example.test';
  await press('Send to client for signature →');
  await settle();
  expect(sends()).toHaveLength(2);
  expect(lead.st).toBe('cli');
  expect(screenText(tree)).toContain('Signing link emailed to client@example.test on 2026-11-28 10:00.');
  expect(screenText(tree)).toContain('Resend signing link');
  await ReactTestRenderer.act(async () => tree.unmount());
});

test('a sales person cannot edit the profile while management has the contract', async () => {
  const blocked = await open('ver', USER, {vc: {}, vs: 0});
  expect(blocked).not.toContain('"Edit"');
  expect(blocked).toContain('Log activity');
  // Before the contract goes to management the profile is theirs to edit.
  expect(await open('opp', {...USER, edit: true})).toContain('"Edit"');
});

test('client setup: a normal user sees the items but cannot tick them or move on', async () => {
  const user = await open('set', USER, {ck: {ts: 1, em: 1}, code: 'KA133CLCA'});
  expect(user).toContain('The back office sets the account up:');
  expect(user).toContain('Pending with management.');
  expect(user).not.toContain('Move to First Sample →');

  const admin = await open('set', ADMIN, {ck: {ts: 1, em: 1, rl: 1, bp: 1}, code: 'KA133CLCA'});
  expect(admin).toContain('Complete these first:');
  expect(admin).toContain('Move to First Sample →');
});

test('the stages before the contract check are the sales person’s own', async () => {
  const user = await open('opp', USER, {wp: 60, val: 150000});
  expect(user).toContain('Move to In Negotiation →');
  expect(user).not.toContain('Pending');
});

test('a lead in the pipeline can be moved one step back or marked lost, when the server allows it', async () => {
  const mine = await open('con', {...admin('con'), move_back: true, mark_lost: true}, {previous_stage: 'neg'});
  expect(mine).toContain('Move back to In Negotiation');
  expect(mine).toContain('Mark lost');
  // A client with no GST registration has an answer in the documents list.
  expect(mine).toContain('No GST Certificate');
  expect(mine).toContain('Certificate or “No GST” required · up to 5 MB');
  expect(mine).toContain('Required · up to 2 MB');

  // In the contract stages a sales person only reads the lead.
  const theirs = await open('ver', USER, {vc: {}, vs: 0, previous_stage: 'con'});
  expect(theirs).not.toContain('Move back to');
  expect(theirs).not.toContain('Mark lost');
});

test('“No GST Certificate” stands in for the GST certificate, and a company’s first document is its incorporation', async () => {
  const docs = {ce: {mark: 1}, pan: {mark: 1}, id: {mark: 1}};
  const asked = await open('con', admin('con'), {sa: 'sd', docs, nogst: 0, t: 'Clinic'});
  expect(asked).toContain('Certificate or “No GST” required');
  expect(asked).not.toContain('Client has no GST certificate');
  const waived = await open('con', admin('con'), {sa: 'sd', docs, nogst: 1, t: 'Corporate'});
  expect(waived).toContain('Client has no GST certificate');
  expect(waived).toContain('✓ No GST Certificate');
  expect(waived).toContain('Certificate of Incorporation / Business Registration');
  expect(waived).toContain('Move to Contract Verification →');
});
