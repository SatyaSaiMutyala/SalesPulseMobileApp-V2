/**
 * Pipeline against a stand-in server: what the list asks for, how a change to
 * a lead is shown and taken back, and creating a lead.
 */
import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {Provider} from 'react-redux';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {leadsApi} from '../src/features/leads/leadsApi';
import {createAppStore} from '../src/store';
import {AppStoreProvider} from '../src/store/AppStore';
import {ToastHost} from '../src/components/ui';
import {FakeServer, installFakeServer} from './helpers/fakeServer';
import {SIGNED_IN} from './helpers/session';
import {screenText} from './helpers/text';

let mockRoute: {name: string; params?: any} = {name: 'Pipeline'};
const mockNavigation = {navigate: jest.fn(), goBack: jest.fn(), addListener: jest.fn(() => jest.fn())};

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => mockNavigation,
  useRoute: () => mockRoute,
}));

let server: FakeServer;
beforeEach(() => {
  server = installFakeServer();
  mockNavigation.navigate.mockClear();
});

const settle = (ms = 80) =>
  ReactTestRenderer.act(async () => {
    await new Promise<void>(resolve => setTimeout(() => resolve(), ms));
  });

async function mount(element: React.ReactElement) {
  const store = createAppStore(SIGNED_IN);
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(
      <Provider store={store}>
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
  return {store, tree, text: () => screenText(tree)};
}

const leadCalls = () => server.calls.filter(call => call.path === '/leads' && call.method === 'GET');
const lastLeadCall = () => leadCalls()[leadCalls().length - 1];
/** All the text drawn inside a node. */
const textOf = (node: ReactTestRenderer.ReactTestInstance | string): string =>
  typeof node === 'string' ? node : node.children.map(textOf).join('');

const pressable = (tree: ReactTestRenderer.ReactTestRenderer, label: string) => {
  const found = tree.root.findAll(node => typeof node.props.onPress === 'function' && textOf(node).includes(label));
  if (!found.length) {
    throw new Error(`Nothing to press with "${label}"`);
  }
  // The innermost match is the control itself.
  return found[found.length - 1];
};

describe('the pipeline list', () => {
  const {PipelineScreen} = require('../src/screens/pipeline/PipelineScreen');

  test('asks the server for one stage, a page at a time, and shows its counts and figures', async () => {
    mockRoute = {name: 'Pipeline'};
    const {tree, text} = await mount(<PipelineScreen />);

    expect(lastLeadCall().query).toEqual({page: '1', per_page: '20', 'filter[stage]': 'opp'});
    const inStage = server.leads.filter(lead => lead.st === 'opp');
    expect(text()).toContain(inStage[0].n);
    // Subtitle total and the figures come from the server's answer.
    const sub = text().match(/My Opportunities[^"]*/)?.[0];
    expect(sub).toBe(`My Opportunities · ${inStage.length} in total`);
    expect(text()).toContain('₹2.5 L');
    expect(text()).toContain('3 stalled');
    expect(server.calls.some(call => call.path === '/leads/attention')).toBe(true);

    await ReactTestRenderer.act(async () => tree.unmount());
  });

  test('the accounts list opens on My Accounts and loads more on demand', async () => {
    mockRoute = {name: 'AccountsList'};
    // 30 accounts, so there is a second page.
    server.leads = Array.from({length: 30}, (_, i) => ({...server.leads[0], id: `LEAD-${i}`, n: `ACCOUNT ${i}`, st: 'acc'}));
    const {tree, text} = await mount(<PipelineScreen />);

    expect(lastLeadCall().query['filter[stage]']).toBe('acc');
    expect(text()).toContain('ACCOUNT 19');
    expect(text()).not.toContain('ACCOUNT 20');
    expect(text()).toContain('Show more (10 left)');

    await ReactTestRenderer.act(async () => pressable(tree, 'Show more').props.onPress());
    await settle();
    expect(lastLeadCall().query.page).toBe('2');
    expect(text()).toContain('ACCOUNT 29');
    expect(text()).not.toContain('Show more');

    await ReactTestRenderer.act(async () => tree.unmount());
  });

  test('search is sent to the server after typing stops, from page 1', async () => {
    mockRoute = {name: 'Pipeline'};
    const {tree} = await mount(<PipelineScreen />);
    const before = leadCalls().length;
    const box = tree.root.find(node => (node.type as any) === 'TextInput' && /Search/.test(node.props.placeholder || ''));

    for (const typed of ['s', 'se', 'sev']) {
      await ReactTestRenderer.act(async () => box.props.onChangeText(typed));
    }
    // Nothing is asked while the person is still typing.
    expect(leadCalls().length).toBe(before);
    await settle(600);
    expect(leadCalls().length).toBe(before + 1);
    expect(lastLeadCall().query).toMatchObject({page: '1', search: 'sev', 'filter[stage]': 'opp'});

    await ReactTestRenderer.act(async () => tree.unmount());
  });

  test('the corporate pipeline asks for corporate leads only', async () => {
    mockRoute = {name: 'CorpPipeline'};
    const {tree} = await mount(<PipelineScreen corp />);
    expect(lastLeadCall().query['filter[corp]']).toBe('1');
    expect(server.calls.find(call => call.path === '/leads/attention')!.query['filter[corp]']).toBe('1');
    await ReactTestRenderer.act(async () => tree.unmount());
  });

  test('a failed load shows the message and a way to try again', async () => {
    mockRoute = {name: 'Pipeline'};
    server.overrides['/leads'] = [500, {success: false, message: 'Something went wrong. Please try again.', code: 'server_error'}];
    const {tree, text} = await mount(<PipelineScreen />);
    expect(text()).toContain('Something went wrong. Please try again.');
    expect(text()).toContain('Try again');

    delete server.overrides['/leads'];
    await ReactTestRenderer.act(async () => pressable(tree, 'Try again').props.onPress());
    await settle();
    expect(text()).not.toContain('Try again');
    await ReactTestRenderer.act(async () => tree.unmount());
  });
});

describe('a lead', () => {
  const {LeadScreen} = require('../src/screens/pipeline/LeadScreen');

  test('a change shows at once and stays when the server accepts it', async () => {
    const lead = server.leads.find(item => item.st === 'opp');
    mockRoute = {name: 'Lead', params: {id: lead.id}};
    const {store, tree, text} = await mount(<LeadScreen />);
    expect(text()).toContain(lead.n);

    let pending!: Promise<any>;
    await ReactTestRenderer.act(async () => {
      pending = store.dispatch(leadsApi.endpoints.updateLead.initiate({id: lead.id, patch: {c: 'Dr Changed'}, log: 'Profile updated'}));
    });
    // Before the server has answered.
    expect(leadsApi.endpoints.lead.select(lead.id)(store.getState()).data!.c).toBe('Dr Changed');
    await ReactTestRenderer.act(async () => {
      await pending;
    });
    await settle();

    const saved = server.calls.find(call => call.method === 'PATCH')!;
    expect(saved.path).toBe(`/leads/${lead.id}`);
    expect(saved.body).toEqual({patch: {c: 'Dr Changed'}, log: 'Profile updated'});
    expect(text()).toContain('Dr Changed');
    await ReactTestRenderer.act(async () => tree.unmount());
  });

  test('a change the server refuses is taken back, with the reason in the snackbar', async () => {
    const lead = server.leads.find(item => item.st === 'opp');
    mockRoute = {name: 'Lead', params: {id: lead.id}};
    const {store, tree, text} = await mount(<LeadScreen />);
    server.overrides[`PATCH /leads/${lead.id}`] = [409, {success: false, message: 'Not ready to move yet: Win probability set.', code: 'not_ready'}];

    await ReactTestRenderer.act(async () => {
      await store.dispatch(leadsApi.endpoints.updateLead.initiate({id: lead.id, patch: {st: 'neg'}, log: 'Moved to In Negotiation'}));
    });
    await settle();

    expect(leadsApi.endpoints.lead.select(lead.id)(store.getState()).data!.st).toBe('opp');
    expect(text()).toContain('Not ready to move yet: Win probability set.');
    expect(text()).toContain('My Opportunities');
    await ReactTestRenderer.act(async () => tree.unmount());
  });

  test('My Opportunities: the opportunity record and its nine rules, as the website', async () => {
    const lead = server.leads.find(item => item.st === 'opp');
    // Some of it is known already; the contact decides, so the decision maker starts as them.
    Object.assign(lead, {val: 0, spd: null, comp: '', dm: '', dmph: '', mix: '', sw: '', route: 0, l2l: 0, needs: '',
      payp: 'Postpaid', wp: 75, close: '2030-01-15', auth: 'Decision maker', c: 'Dr Rao', ph: '9876543210'});
    mockRoute = {name: 'Lead', params: {id: lead.id}};
    const {tree, text} = await mount(<LeadScreen />);
    // Win %, payment type and close date: three of nine.
    expect(text()).toContain('Ready for next stage · 3 of 9 rules met');
    expect(text()).toContain('L2L price list shared');

    await ReactTestRenderer.act(async () => pressable(tree, 'Open opportunity record').props.onPress());
    await settle();
    expect(text()).toContain('The opportunity record');
    // Prefilled from the contact who decides (name and mobile): four of nine.
    expect(text()).toContain('Ready for next stage · 4 of 9 rules met');
    const input = (label: string) =>
      tree.root.find(node => (node.type as any) === 'TextInput' && node.props.accessibilityLabel === label);
    expect(input('Decision maker').props.value).toBe('Dr Rao');
    const type = async (label: string, value: string) => {
      await ReactTestRenderer.act(async () => input(label).props.onChangeText(value));
    };
    await type('Expected monthly business (₹)', '150000');
    await type('Samples per day', '40');
    await type('Lab they use today', 'Regional reference lab');
    expect(text()).toContain('₹18,00,000');
    // Moving needs all nine; the two ticks are still missing.
    const moveButton = () => pressable(tree, 'Save and move to In Negotiation');
    expect(moveButton().props.disabled).toBe(true);
    await ReactTestRenderer.act(async () => pressable(tree, 'Pick-up route and TAT confirmed').props.onPress());
    await ReactTestRenderer.act(async () => pressable(tree, 'Standard L2L price list shared').props.onPress());
    expect(text()).toContain('Ready for next stage · 9 of 9 rules met');
    // A short mobile is caught on the phone.
    await type('Mobile', '98765');
    await ReactTestRenderer.act(async () => pressable(tree, 'Save opportunity').props.onPress());
    expect(text()).toContain('Enter a 10-digit mobile');
    expect(server.calls.filter(call => call.method === 'PATCH')).toHaveLength(0);
    await type('Mobile', '9876543210');

    await ReactTestRenderer.act(async () => moveButton().props.onPress());
    await settle();
    const saved = server.calls.find(call => call.method === 'PATCH')!;
    expect(saved.body.patch).toMatchObject({st: 'neg', val: 150000, spd: 40, comp: 'Regional reference lab', dm: 'Dr Rao',
      dmph: '9876543210', payp: 'Postpaid', wp: 75, close: '2030-01-15', route: true, l2l: true, needs: 'None'});
    expect(saved.body.log).toBe('Opportunity record updated · 9 of 9 rules met');
    await ReactTestRenderer.act(async () => tree.unmount());
  });

  test('a lead that is not yours shows the server message and no retry', async () => {
    mockRoute = {name: 'Lead', params: {id: 'LEAD-X'}};
    server.overrides['/leads/LEAD-X'] = [403, {success: false, message: 'You can only open your own leads.', code: 'forbidden'}];
    const {tree, text} = await mount(<LeadScreen />);
    expect(text()).toContain('You can only open your own leads.');
    expect(text()).not.toContain('Try again');
    await ReactTestRenderer.act(async () => tree.unmount());
  });
});

describe('a new lead', () => {
  test('is created on the server and opens without a second request', async () => {
    const store = createAppStore(SIGNED_IN);
    const result = await store
      .dispatch(leadsApi.endpoints.createLead.initiate({n: 'Sunrise clinic', t: 'Clinic', c: 'Dr Asha', ph: '9876543210'}))
      .unwrap();

    expect(result.message).toBe('Lead LEAD-9001 created.');
    await new Promise<void>(resolve => setTimeout(() => resolve(), 0));
    expect(leadsApi.endpoints.lead.select('LEAD-9001')(store.getState()).data!.n).toBe('SUNRISE CLINIC');
    expect(server.calls.filter(call => call.path === '/leads/LEAD-9001')).toHaveLength(0);
  });

  test('a PIN code is answered by the Geo Master, else by India Post, and an unknown one by no rows', async () => {
    const store = createAppStore(SIGNED_IN);
    const known = await store.dispatch(leadsApi.endpoints.pinLookup.initiate('500034')).unwrap();
    expect(known).toHaveLength(1);
    expect(known[0]).toMatchObject({locality: 'Banjara Hills', state: {name: 'Telangana'}, territory: {code: 'TG-HYD-A01-T02'}, source: 'geo'});
    const post = await store.dispatch(leadsApi.endpoints.pinLookup.initiate('500099')).unwrap();
    expect(post.map(row => row.locality)).toEqual(['Chintal', 'Jeedimetla']);
    expect(post[0]).toMatchObject({source: 'post', state: {code: 'TG'}, territory: {code: null}});
    expect(await store.dispatch(leadsApi.endpoints.pinLookup.initiate('999999')).unwrap()).toEqual([]);
  });
});
