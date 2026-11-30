/**
 * Proposals against a stand-in server: templates, filling one in, who approves it, submitting,
 * an approver's review, and what the owner does once it is approved.
 */
import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {Provider} from 'react-redux';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {ToastHost} from '../src/components/ui';
import {setProposalsState} from '../src/screens/proposals/proposalsStore';
import {createAppStore} from '../src/store';
import {AppStoreProvider} from '../src/store/AppStore';
import {FakeServer, installFakeServer} from './helpers/fakeServer';
import {SIGNED_IN} from './helpers/session';
import {screenText} from './helpers/text';

const mockNavigation = {navigate: jest.fn(), goBack: jest.fn(), addListener: jest.fn(() => jest.fn())};
let mockRoute: {name: string; params?: any} = {name: 'PSetup'};
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => mockNavigation,
  useRoute: () => mockRoute,
}));

const {ProposalsSetup} = require('../src/screens/proposals/ProposalsSetup');
const {ProposalsSaved} = require('../src/screens/proposals/ProposalsSaved');

let server: FakeServer;
beforeEach(() => {
  server = installFakeServer();
  mockRoute = {name: 'PSetup'};
  setProposalsState({open: null});
});

const settle = (ms = 80) =>
  ReactTestRenderer.act(async () => {
    await new Promise<void>(resolve => setTimeout(() => resolve(), ms));
  });

type Tree = ReactTestRenderer.ReactTestRenderer;
async function mount(Screen: any = ProposalsSetup) {
  let tree!: Tree;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(
      <Provider store={createAppStore(SIGNED_IN)}>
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
const pressable = (tree: Tree, test: (text: string) => boolean) =>
  tree.root.findAll(node => typeof node.props.onPress === 'function' && !node.props.disabled && test(textOf(node)));
const press = async (tree: Tree, label: string) => {
  const found = pressable(tree, text => text.includes(label));
  if (!found.length) {
    throw new Error(`Nothing to press with "${label}"`);
  }
  const pick = [...found].sort((a, b) => textOf(a).length - textOf(b).length)[0];
  await ReactTestRenderer.act(async () => pick.props.onPress());
};
/** Presses the control whose text ends with `label` (a button's icon comes before its title). */
const pressExact = async (tree: Tree, label: string) => {
  const found = pressable(tree, text => text.endsWith(label));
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

describe('preparing a proposal', () => {
  test('templates come from the server, with no demo user switch', async () => {
    const {tree, text} = await mount();
    expect(text()).toContain('General Quotation');
    expect(text()).toContain('1 detail to fill');
    expect(text()).toContain('Health Check Packages');
    expect(text()).toContain('priced items');
    expect(text()).not.toContain('ACTING AS');

    await type(tree, 'Search templates', 'packages');
    await settle(700);
    expect(server.calls.filter(call => call.path === '/proposals/templates').pop()!.query.search).toBe('packages');
    await settle(300);
    expect(text()).not.toContain('1 detail to fill');
    await unmount(tree);
  });

  test('a draft is saved on the server, which gives the number', async () => {
    const {tree, text} = await mount();
    await press(tree, 'General Quotation');
    expect(text()).toContain('Not saved yet');
    expect(sent('POST', /^\/proposals$/)).toHaveLength(0);

    // The customer comes from the pipeline, searched on the server.
    await press(tree, 'Choose from your pipeline');
    await settle(200);
    await press(tree, 'SEV CLINIC');
    await type(tree, 'Scope of Service', 'All routine tests');
    await press(tree, 'Save draft');
    await settle(300);

    const made = sent('POST', /^\/proposals$/)[0].body;
    expect(made).toMatchObject({tid: 'lg-quotation', date: '2026-11-28', f: {scope: 'All routine tests'}});
    expect(made.cl).toMatchObject({sel: 'c7', org: 'SEV CLINIC', att: 'Dr Rao', email: 'rao@sev.test'});
    // The number, the status and the template text are the server's to give.
    expect(made.ref).toBeUndefined();
    expect(made.status).toBeUndefined();
    expect(made.src).toBeUndefined();
    expect(text()).toContain('TL-PRP-2627-0007');
    expect(text()).toContain('Draft saved');

    // Saving again changes that proposal; it does not make another.
    await type(tree, 'Scope of Service', 'Routine and special tests');
    await press(tree, 'Save draft');
    await settle(300);
    expect(sent('POST', /^\/proposals$/)).toHaveLength(1);
    expect(sent('PUT', /\/proposals\/7$/)[0].body.f.scope).toBe('Routine and special tests');
    await unmount(tree);
  });

  test('a refused save keeps the form and says why', async () => {
    server.overrides['POST /proposals'] = [422, {success: false, message: 'The client email does not look right.', code: 'validation_failed'}];
    const {tree, text} = await mount();
    await press(tree, 'General Quotation');
    await type(tree, 'Organisation', 'ZEN LABS');
    await press(tree, 'Save draft');
    await settle(300);
    expect(text()).toContain('The client email does not look right.');
    expect(text()).toContain('Not saved yet');
    expect(text()).toContain('unsaved changes');
    await unmount(tree);
  });

  test('priced items are added from the server\'s catalogue', async () => {
    const {tree, text} = await mount();
    await press(tree, 'Health Check Packages');
    expect(text()).toContain('Essential Health Check');
    expect(text()).toContain('₹60,000');
    await press(tree, '+ Add item');
    await settle(200);
    expect(server.calls.some(call => call.path === '/proposals/catalogue')).toBe(true);
    await press(tree, 'Complete Blood Count');
    expect(text()).toContain('₹60,300');
    await unmount(tree);
  });

  test('the server says who approves, and again when the discount changes', async () => {
    const {tree, text} = await mount();
    await press(tree, 'Health Check Packages');
    await settle(900);
    expect(sent('POST', /approval-preview$/).length).toBeGreaterThan(0);
    expect(sent('POST', /approval-preview$/)[0].body).toMatchObject({tid: 't-items'});
    expect(text()).toContain('Who approves this');
    expect(text()).toContain('Light');
    expect(text()).toContain('Area Manager · Anil Area');
    expect(text()).toContain('Approves first');
    expect(text()).not.toContain('State Manager, Telangana');

    await type(tree, 'Disc %', '8');
    await settle(900);
    expect(sent('POST', /approval-preview$/).pop()!.body.items[0].disc).toBe(8);
    expect(text()).toContain('Highest discount 8%');
    expect(text()).toContain('State Manager, Telangana');

    await type(tree, 'Disc %', '12');
    expect(text()).toContain('Full tier');
    expect(text()).toContain('A discount above 10% puts this proposal in the Full tier.');
    await unmount(tree);
  });

  test('a proposal is submitted for approval, then locked until it is decided or taken back', async () => {
    const {tree, text} = await mount();
    await press(tree, 'Health Check Packages');
    // Not everything is filled in yet.
    expect(text()).toContain('Fill in everything marked');
    expect(pressable(tree, t => t.endsWith('Submit for approval'))).toHaveLength(0);

    await press(tree, 'Choose from your pipeline');
    await settle(200);
    await press(tree, 'SEV CLINIC');
    await settle(900);
    expect(text()).not.toContain('Fill in everything marked');

    await pressExact(tree, 'Submit for approval');
    expect(text()).toContain('THIS PROPOSAL IS');
    expect(text()).toContain('Light tier');
    expect(text()).toContain('It goes to Anil Area first. If a stage is not acted on within 24 hours');
    await type(tree, 'Note for the approver (optional)', 'Repeat client.');
    await pressExact(tree, 'Submit');
    await settle(300);

    // What was typed is saved first, then submitted.
    expect(sent('POST', /^\/proposals$/)).toHaveLength(1);
    expect(sent('POST', /\/proposals\/7\/submit$/)[0].body).toEqual({note: 'Repeat client.'});
    expect(text()).toContain('Submitted. Anil Area has been asked to approve it.');
    expect(text()).toContain('With Anil Area for approval');
    expect(text()).toContain('It is locked while it is reviewed.');
    expect(text()).toContain('In approval');
    expect(text()).toContain('Waiting for a decision');
    expect(text()).toContain('DRAFT · NOT FOR CLIENT');
    // No form, and no mailing before it is approved.
    expect(text()).not.toContain('Save draft');
    expect(text()).not.toContain('Send via mail');

    await pressExact(tree, 'History');
    expect(text()).toContain('Every step');
    expect(text()).toContain('Submitted for approval · Light tier');
    await pressExact(tree, 'Close');

    await pressExact(tree, 'Withdraw');
    await settle(300);
    expect(sent('POST', /\/proposals\/7\/withdraw$/)).toHaveLength(1);
    expect(text()).toContain('Withdrawn. You can edit it and submit again.');
    expect(text()).toContain('Save draft');
    await unmount(tree);
  });

  test('an approved proposal is sent, and a change starts a new version', async () => {
    setProposalsState({open: 3});
    const {tree, text} = await mount();
    await settle(200);
    expect(sent('GET', /^\/proposals\/3$/)).toHaveLength(1);
    expect(text()).toContain('Approved · ready to send');
    expect(text()).toContain('Good to go.');
    expect(text()).not.toContain('DRAFT · NOT FOR CLIENT');
    expect(text()).not.toContain('Save draft');

    await pressExact(tree, 'Send via mail');
    expect(text()).toContain('Only approved proposals can be sent.');
    await pressExact(tree, 'Send proposal');
    await settle(300);
    expect(sent('POST', /\/proposals\/3\/status$/)[0].body).toEqual({status: 'Sent', to: 'iyer@city.test'});
    expect(text()).toContain('Sent to the client');

    await pressExact(tree, 'Make changes');
    await settle(300);
    expect(sent('POST', /\/proposals\/3\/new-version$/)).toHaveLength(1);
    expect(text()).toContain('Version 2 started. Make your changes and submit it for approval.');
    expect(text()).toContain(' · v2');
    expect(text()).toContain('Save draft');
    await unmount(tree);
  });

  test('an external proposal is registered and sent for approval', async () => {
    const {tree, text} = await mount();
    await press(tree, 'External');
    expect(text()).toContain('External proposals are Full tier or higher.');
    await press(tree, 'Register proposal');
    expect(text()).toContain('Enter the client.');
    await type(tree, 'Client', 'Acme Motors');
    await type(tree, 'Value (₹)', '250000');
    await press(tree, 'Register proposal');
    await settle(300);
    expect(sent('POST', /\/proposals\/external$/)[0].body).toMatchObject({org: 'Acme Motors', value: '250000', date: '2026-11-28', submit: true});
    expect(text()).toContain('Registered and sent to Anil Area for approval');

    await press(tree, 'External');
    await type(tree, 'Client', 'Beta Labs');
    await press(tree, 'Keep as draft');
    await press(tree, 'Register proposal');
    await settle(300);
    expect(sent('POST', /\/proposals\/external$/)[1].body.submit).toBe(false);
    await unmount(tree);
  });
});

describe('the saved list', () => {
  test('it is the server\'s: counts, tiers, stages, search, and what waits for me', async () => {
    const {tree, text} = await mount(ProposalsSaved);
    expect(text()).toContain('Each one is approved before it goes to the client');
    expect(text()).toContain('TL-PRP-2627-0006');
    expect(text()).toContain('(you)');
    expect(text()).toContain('EXTERNAL');
    expect(text()).toContain('Trapti Chauhan');
    expect(text()).toContain('You can see every proposal.');
    expect(text()).not.toContain('VIEWING AS');
    expect(text()).not.toContain('SAMPLE');

    expect(text()).toContain('1 proposal is waiting for your approval.');
    expect(text()).toContain('As CMD you can act at any stage.');
    expect(text()).toContain('Waiting for me');
    expect(text()).toContain('Stage 1 of 2 · with Anil Area');
    expect(text()).toContain('Standard');
    expect(text()).toContain('Not submitted yet');

    await press(tree, 'Show them');
    await settle(200);
    expect(server.calls.filter(call => call.path === '/proposals').pop()!.query['filter[waiting]']).toBe('1');
    expect(text()).toContain('ZEN LABS');
    expect(text()).not.toContain('TL-PRP-2627-0006');

    await press(tree, 'Approved');
    await settle(200);
    expect(server.calls.filter(call => call.path === '/proposals').pop()!.query).toMatchObject({'filter[status]': 'Approved'});
    expect(text()).toContain('CITY HOSPITAL');
    await press(tree, 'All');
    await settle(200);

    await type(tree, 'Search client or reference…', 'sev');
    await settle(700);
    expect(server.calls.filter(call => call.path === '/proposals').pop()!.query.search).toBe('sev');
    await unmount(tree);
  });

  test('the approvals inbox opens it on what waits for me', async () => {
    mockRoute = {name: 'PSaved', params: {tab: 'Wait'}};
    const {tree, text} = await mount(ProposalsSaved);
    expect(server.calls.filter(call => call.path === '/proposals')[0].query['filter[waiting]']).toBe('1');
    expect(text()).toContain('ZEN LABS');
    await unmount(tree);
  });

  test('an approver reviews a proposal, changes a discount and approves it', async () => {
    const {tree, text} = await mount(ProposalsSaved);
    await pressExact(tree, 'Review');
    await settle(300);
    expect(sent('GET', /^\/proposals\/4$/)).toHaveLength(1);
    expect(text()).toContain('Review · TL-PRP-2627-0004');
    expect(text()).toContain('You are acting as CMD at the Area Manager stage');
    expect(text()).toContain('TOP DISCOUNT');
    expect(text()).toContain('8%');
    expect(text()).toContain('NOTE FROM TRAPTI CHAUHAN');
    expect(text()).toContain('Matching a competing quote.');
    expect(text()).toContain('Waiting for the stage before');

    // The obvious slips are caught before anything is sent.
    await pressExact(tree, 'Ask for info');
    expect(text()).toContain('Write what information you need.');
    await pressExact(tree, 'Not approve');
    expect(text()).toContain('Choose a reason.');
    expect(sent('POST', /decision$/)).toHaveLength(0);

    await press(tree, 'Change discounts or validity');
    await type(tree, 'Disc %', '5');
    // With a change made, plain "Approve" is not offered.
    expect(pressable(tree, t => t.endsWith('Approve'))).toHaveLength(0);
    await pressExact(tree, 'Approve with changes');
    await settle(300);

    expect(sent('POST', /\/proposals\/4\/decision$/)[0].body).toEqual({decision: 'okc', note: '', reason: '', disc: {0: 5}, days: null});
    expect(text()).toContain('Fully approved. Trapti Chauhan can now send it to the client.');
    expect(text()).not.toContain('Your decision');
    // The list is read again: nothing waits any more.
    await settle(300);
    expect(text()).not.toContain('waiting for your approval');
    await unmount(tree);
  });

  test('a decision the server refuses stays open and says why', async () => {
    server.overrides['POST /proposals/4/decision'] = [409, {success: false, message: 'This proposal is no longer waiting for you.', code: 'not_allowed'}];
    const {tree, text} = await mount(ProposalsSaved);
    await pressExact(tree, 'Review');
    await settle(300);
    await pressExact(tree, 'Approve');
    await settle(300);
    expect(text()).toContain('This proposal is no longer waiting for you.');
    expect(text()).toContain('Your decision');
    await unmount(tree);
  });

  test('the owner marks the outcome only once it is approved; history and preview load the whole proposal', async () => {
    const {tree, text} = await mount(ProposalsSaved);
    // A draft's status is not a choice.
    expect(tree.root.findAll(node => node.props.accessibilityLabel === 'Status of TL-PRP-2627-0006' && !node.props.disabled && typeof node.props.onPress === 'function')).toHaveLength(0);

    await pressLabel(tree, 'Status of TL-PRP-2627-0003');
    // The status sheet's row, not the "Accepted" tab above the list.
    await ReactTestRenderer.act(async () =>
      pressable(tree, t => t.includes('radio-button') && t.includes('Accepted')).pop()!.props.onPress(),
    );
    await settle(300);
    expect(sent('POST', /\/proposals\/3\/status$/)[0].body).toEqual({status: 'Accepted'});
    expect(text()).toContain('TL-PRP-2627-0003 marked Accepted');

    await press(tree, 'Preview');
    await settle(300);
    expect(sent('GET', /^\/proposals\/6$/)).toHaveLength(1);
    expect(text()).toContain('All routine tests');
    expect(text()).toContain('Dr Rao');
    await pressExact(tree, 'Close');

    // History of the one in approval.
    await ReactTestRenderer.act(async () => pressable(tree, t => t === 'History')[2].props.onPress());
    await settle(300);
    expect(sent('GET', /^\/proposals\/4$/)).toHaveLength(1);
    expect(text()).toContain('History · TL-PRP-2627-0004');
    expect(text()).toContain('Every step');
    expect(text()).toContain('Submitted for approval · Standard tier');
    await unmount(tree);
  });
});
