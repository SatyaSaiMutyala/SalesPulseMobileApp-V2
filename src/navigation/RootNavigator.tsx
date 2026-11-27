import React from 'react';
import {DefaultTheme, NavigationContainer} from '@react-navigation/native';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {AccountsScreen} from '../screens/accounts/AccountsScreen';
import {ACLScreen} from '../screens/admin/ACLScreen';
import {APMScreen} from '../screens/admin/APMScreen';
import {BPMScreen} from '../screens/admin/BPMScreen';
import {DropScreen} from '../screens/admin/DropScreen';
import {EmpScreen} from '../screens/admin/EmpScreen';
import {GeoScreen} from '../screens/admin/GeoScreen';
import {MLDScreen} from '../screens/admin/MLDScreen';
import {SettleScreen} from '../screens/admin/SettleScreen';
import AIScreen from '../screens/ai/AIScreen';
import {ApprovalsScreen} from '../screens/approvals/ApprovalsScreen';
import AttendanceScreen from '../screens/attendance/AttendanceScreen';
import BroadcastScreen from '../screens/broadcast/BroadcastScreen';
import BrochuresScreen from '../screens/brochures/BrochuresScreen';
import {CampNewScreen} from '../screens/camps/CampNewScreen';
import {CampScreen} from '../screens/camps/CampScreen';
import {CampsScreen} from '../screens/camps/CampsScreen';
import CommitScreen from '../screens/commitment/CommitScreen';
import ContactsScreen from '../screens/contacts/ContactsScreen';
import CorpLeadsScreen from '../screens/corporate/CorpLeadsScreen';
import DcrScreen from '../screens/dcr/DcrScreen';
import ExpensesScreen from '../screens/expenses/ExpensesScreen';
import IncentivesScreen from '../screens/incentives/IncentivesScreen';
import {MISScreen} from '../screens/mis/MISScreen';
import {NotificationsScreen} from '../screens/notifications/NotificationsScreen';
import PartnerScreen from '../screens/partnering/PartnerScreen';
import {LeadScreen} from '../screens/pipeline/LeadScreen';
import {PipelineScreen} from '../screens/pipeline/PipelineScreen';
import {NewQuoteScreen} from '../screens/pricing/NewQuoteScreen';
import {PricingScreen} from '../screens/pricing/PricingScreen';
import {QuoteScreen} from '../screens/pricing/QuoteScreen';
import ProfitScreen from '../screens/profitability/ProfitScreen';
import {ProposalsSaved} from '../screens/proposals/ProposalsSaved';
import {ProposalsSetup} from '../screens/proposals/ProposalsSetup';
import ReportsScreen from '../screens/reports/ReportsScreen';
import TeamScreen from '../screens/team/TeamScreen';
import TestRequestsScreen from '../screens/testRequests/TestRequestsScreen';
import TourScreen from '../screens/tour/TourScreen';
import {colors} from '../theme';
import type {RootStackParamList} from './routes';
import {TabNavigator} from './TabNavigator';

const Stack = createNativeStackNavigator<RootStackParamList>();

const theme = {
  ...DefaultTheme,
  colors: {...DefaultTheme.colors, background: colors.bg},
};

// The corporate pipeline reuses the pipeline and contacts screens.
const CorpPipeline = () => <PipelineScreen corp />;
const CorpContacts = () => <ContactsScreen corp />;

/** Screens pushed on top of the tabs, by route name. */
const SCREENS: [keyof RootStackParamList, React.ComponentType<any>][] = [
  ['Pipeline', PipelineScreen],
  ['AccountsList', PipelineScreen],
  ['CorpLeads', CorpLeadsScreen],
  ['CorpPipeline', CorpPipeline],
  ['CorpAccounts', CorpPipeline],
  ['CorpContacts', CorpContacts],
  ['Lead', LeadScreen],
  ['Accounts', AccountsScreen],
  ['Contacts', ContactsScreen],
  ['Approvals', ApprovalsScreen],
  ['Tour', TourScreen],
  ['Dcr', DcrScreen],
  ['Attendance', AttendanceScreen],
  ['Expenses', ExpensesScreen],
  ['Incentives', IncentivesScreen],
  ['Team', TeamScreen],
  ['Pricing', PricingScreen],
  ['NewQuote', NewQuoteScreen],
  ['Quote', QuoteScreen],
  ['TestReq', TestRequestsScreen],
  ['Partner', PartnerScreen],
  ['Camps', CampsScreen],
  ['Camp', CampScreen],
  ['CampNew', CampNewScreen],
  ['Notifications', NotificationsScreen],
  ['PSetup', ProposalsSetup],
  ['PSaved', ProposalsSaved],
  ['Brochures', BrochuresScreen],
  ['Broadcast', BroadcastScreen],
  ['AI', AIScreen],
  ['MIS', MISScreen],
  ['Reports', ReportsScreen],
  ['Commit', CommitScreen],
  ['Profit', ProfitScreen],
  ['Settle', SettleScreen],
  ['MLD', MLDScreen],
  ['Emp', EmpScreen],
  ['Geo', GeoScreen],
  ['Drop', DropScreen],
  ['ACL', ACLScreen],
  ['APM', APMScreen],
  ['BPM', BPMScreen],
];

export function RootNavigator() {
  return (
    <NavigationContainer theme={theme}>
      <Stack.Navigator
        screenOptions={{headerShown: false, animation: 'slide_from_right'}}>
        <Stack.Screen name="Tabs" component={TabNavigator} />
        {SCREENS.map(([name, component]) => (
          <Stack.Screen key={name} name={name} component={component} />
        ))}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
