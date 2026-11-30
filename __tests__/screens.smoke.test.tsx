/**
 * Renders every routed screen with the dummy data and fails on any render
 * error. This is the safety net for the UI build: it cannot judge how a
 * screen looks, but it does prove each one mounts.
 */
import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {Provider} from 'react-redux';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {createAppStore} from '../src/store';
import {AppStoreProvider} from '../src/store/AppStore';
import {pipelineLeads} from '../src/data';
import {installFakeServer} from './helpers/fakeServer';
import {SIGNED_IN} from './helpers/session';
import {screenText} from './helpers/text';

let mockRoute: {name: string; params?: any} = {name: 'Home'};
const mockNavigation = {
  navigate: jest.fn(),
  goBack: jest.fn(),
  replace: jest.fn(),
  push: jest.fn(),
  setParams: jest.fn(),
  setOptions: jest.fn(),
  addListener: jest.fn(() => jest.fn()),
  canGoBack: () => true,
  isFocused: () => true,
};

jest.mock('@react-navigation/native', () => {
  const actual = jest.requireActual('@react-navigation/native');
  return {
    ...actual,
    useNavigation: () => mockNavigation,
    useRoute: () => mockRoute,
    useIsFocused: () => true,
    useFocusEffect: (effect: () => void | (() => void)) => {
      const ReactLib = require('react');
      ReactLib.useEffect(effect, [effect]);
    },
  };
});

const account = pipelineLeads.find((l: any) => l.st === 'acc') || pipelineLeads[0];
const openLead = pipelineLeads.find((l: any) => l.st !== 'acc' && l.st !== 'dor') || pipelineLeads[0];

type Case = [route: string, load: () => React.ComponentType<any>, params?: any, props?: any];

const CASES: Case[] = [
  ['Home', () => require('../src/screens/home/HomeScreen').HomeScreen],
  ['PipelineTab', () => require('../src/screens/hubs/PipelineHub').PipelineHub],
  ['Field', () => require('../src/screens/hubs/FieldHub').FieldHub],
  ['Requests', () => require('../src/screens/hubs/RequestsHub').RequestsHub],
  ['More', () => require('../src/screens/more/MoreScreen').MoreScreen],
  ['Pipeline', () => require('../src/screens/pipeline/PipelineScreen').PipelineScreen],
  ['AccountsList', () => require('../src/screens/pipeline/PipelineScreen').PipelineScreen],
  ['CorpPipeline', () => require('../src/screens/pipeline/PipelineScreen').PipelineScreen, undefined, {corp: true}],
  ['CorpAccounts', () => require('../src/screens/pipeline/PipelineScreen').PipelineScreen, undefined, {corp: true}],
  ['Lead', () => require('../src/screens/pipeline/LeadScreen').LeadScreen, {id: openLead.id}],
  ['Lead', () => require('../src/screens/pipeline/LeadScreen').LeadScreen, {id: account.id}],
  ['Accounts', () => require('../src/screens/accounts/AccountsScreen').AccountsScreen],
  ['Approvals', () => require('../src/screens/approvals/ApprovalsScreen').ApprovalsScreen],
  ['Contacts', () => require('../src/screens/contacts/ContactsScreen').default],
  ['CorpContacts', () => require('../src/screens/contacts/ContactsScreen').default, undefined, {corp: true}],
  ['CorpLeads', () => require('../src/screens/corporate/CorpLeadsScreen').default],
  ['Tour', () => require('../src/screens/tour/TourScreen').default],
  ['Dcr', () => require('../src/screens/dcr/DcrScreen').default],
  ['Attendance', () => require('../src/screens/attendance/AttendanceScreen').default],
  ['Expenses', () => require('../src/screens/expenses/ExpensesScreen').default],
  ['Incentives', () => require('../src/screens/incentives/IncentivesScreen').default],
  ['Team', () => require('../src/screens/team/TeamScreen').default],
  ['Pricing', () => require('../src/screens/pricing/PricingScreen').PricingScreen],
  ['NewQuote', () => require('../src/screens/pricing/NewQuoteScreen').NewQuoteScreen],
  ['Quote', () => require('../src/screens/pricing/QuoteScreen').QuoteScreen, {id: 'QV2-0001'}],
  ['TestReq', () => require('../src/screens/testRequests/TestRequestsScreen').default],
  ['Partner', () => require('../src/screens/partnering/PartnerScreen').default],
  ['Camps', () => require('../src/screens/camps/CampsScreen').CampsScreen],
  ['Camp', () => require('../src/screens/camps/CampScreen').CampScreen, {id: 'CR-0002'}],
  ['CampNew', () => require('../src/screens/camps/CampNewScreen').CampNewScreen],
  ['Notifications', () => require('../src/screens/notifications/NotificationsScreen').NotificationsScreen],
  ['Dos', () => require('../src/screens/dos/DosScreen').default],
  ['PSetup', () => require('../src/screens/proposals/ProposalsSetup').ProposalsSetup],
  ['PSaved', () => require('../src/screens/proposals/ProposalsSaved').ProposalsSaved],
  ['Brochures', () => require('../src/screens/brochures/BrochuresScreen').default],
  ['Broadcast', () => require('../src/screens/broadcast/BroadcastScreen').default],
  ['AI', () => require('../src/screens/ai/AIScreen').default],
  ['MIS', () => require('../src/screens/mis/MISScreen').MISScreen],
  ['Reports', () => require('../src/screens/reports/ReportsScreen').default],
  ['Commit', () => require('../src/screens/commitment/CommitScreen').default],
  ['Profit', () => require('../src/screens/profitability/ProfitScreen').default],
  ['Settle', () => require('../src/screens/admin/SettleScreen').SettleScreen],
  ['MLD', () => require('../src/screens/admin/MLDScreen').MLDScreen],
  ['Emp', () => require('../src/screens/admin/EmpScreen').EmpScreen],
  ['Geo', () => require('../src/screens/admin/GeoScreen').GeoScreen],
  ['Drop', () => require('../src/screens/admin/DropScreen').DropScreen],
  ['ACL', () => require('../src/screens/admin/ACLScreen').ACLScreen],
  ['APM', () => require('../src/screens/admin/APMScreen').APMScreen],
  ['BPM', () => require('../src/screens/admin/BPMScreen').BPMScreen],
  ['ChangePassword', () => require('../src/screens/auth/ChangePasswordScreen').ChangePasswordScreen],
  ['Login', () => require('../src/screens/auth/LoginScreen').LoginScreen],
];

// Screens that are connected to the server get their answers from a stand-in.
beforeEach(() => {
  const server = installFakeServer();
  // One quote for the quote screen to open.
  server.quotes = [{
    id: 'QV2-0001', old: 0, cust: 'SEV CLINIC', code: 'LEAD-1', lead: 'LEAD-1', v: 1, reqFor: 'Customer', sub: 'Test', basis: 'test',
    mv: null, ladder: null, val: 15000, by: 'Someone', on: '28 Nov 2026', st: 'Pending', note: '', notes: {s: '', a: ''}, trail: [],
    items: [{id: 1, kind: 'Test', t: 'Vitamin D', lp: 300, rp: 200, ck: 'vol', cn: 75, per: 'month', term: 12, note: '', st: 'Pending', rd: 1, cp: '', ccn: '', cper: '', cterm: '', cm: '', rnote: ''}],
  }];
});

describe('every screen renders with the dummy data', () => {
  // One argument per row: Jest treats an extra declared parameter as `done`.
  test.each(CASES.map(c => [c[0], c] as const))('%s', async (_name, testCase) => {
    const [route, load, params, props] = testCase;
    mockRoute = {name: route, params};
    const Component = load();
    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(
        <Provider store={createAppStore(SIGNED_IN)}>
          <SafeAreaProvider>
            <AppStoreProvider>
              <Component {...props} />
            </AppStoreProvider>
          </SafeAreaProvider>
        </Provider>,
      );
    });
    // Give a server-backed screen a moment to receive its data.
    await ReactTestRenderer.act(async () => {
      await new Promise<void>(resolve => setTimeout(() => resolve(), 80));
    });
    // A screen that rendered nothing at all is as wrong as one that threw.
    const output = screenText(tree!);
    expect(output.length).toBeGreaterThan(200);
    if (route === 'Quote') {
      expect(output).toContain('SEV CLINIC');
    }
    if (route === 'Lead') {
      // The lead itself is on screen, not the loading or error state.
      expect(output).toContain(params.id);
      expect(output).not.toContain('Try again');
    }
    await ReactTestRenderer.act(async () => {
      tree!.unmount();
    });
  });
});
