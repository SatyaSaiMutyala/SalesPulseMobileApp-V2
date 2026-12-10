import React from 'react';
import {DefaultTheme, NavigationContainer} from '@react-navigation/native';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {navigationRef, openPendingScreen} from './navigationRef';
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
import {BootScreen} from '../screens/auth/BootScreen';
import {ChangePasswordScreen} from '../screens/auth/ChangePasswordScreen';
import {ForcePasswordScreen} from '../screens/auth/ForcePasswordScreen';
import {LoginScreen} from '../screens/auth/LoginScreen';
import BroadcastScreen from '../screens/broadcast/BroadcastScreen';
import ChatScreen from '../screens/broadcast/ChatScreen';
import NewBroadcastScreen from '../screens/broadcast/NewBroadcastScreen';
import SentScreen from '../screens/broadcast/SentScreen';
import BrochuresScreen from '../screens/brochures/BrochuresScreen';
import {CampNewScreen} from '../screens/camps/CampNewScreen';
import {CampScreen} from '../screens/camps/CampScreen';
import {CampsScreen} from '../screens/camps/CampsScreen';
import CommitScreen from '../screens/commitment/CommitScreen';
import ContactsScreen from '../screens/contacts/ContactsScreen';
import CorpLeadsScreen from '../screens/corporate/CorpLeadsScreen';
import DcrScreen from '../screens/dcr/DcrScreen';
import DosScreen from '../screens/dos/DosScreen';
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
import ReportHubScreen from '../screens/reports/ReportHubScreen';
import CreditLimitScreen from '../screens/credit/CreditLimitScreen';
import CreditRequestsScreen from '../screens/credit/CreditRequestsScreen';
import ReportTrackerScreen from '../screens/reportTracker/ReportTrackerScreen';
import ReportTrackerListScreen from '../screens/reportTracker/ReportTrackerListScreen';
import ReportTrackerClientScreen from '../screens/reportTracker/ReportTrackerClientScreen';
import ReportTrackerVisitScreen from '../screens/reportTracker/ReportTrackerVisitScreen';
import TeamScreen from '../screens/team/TeamScreen';
import TestRequestsScreen from '../screens/testRequests/TestRequestsScreen';
import TourScreen from '../screens/tour/TourScreen';
import {selectAuthStatus, selectMustChangePassword} from '../features/auth/authSlice';
import {useAppSelector} from '../store/hooks';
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
  ['Dos', DosScreen],
  ['PSetup', ProposalsSetup],
  ['PSaved', ProposalsSaved],
  ['Brochures', BrochuresScreen],
  ['Broadcast', BroadcastScreen],
  ['BroadcastChat', ChatScreen],
  ['BroadcastSent', SentScreen],
  ['BroadcastNew', NewBroadcastScreen],
  ['AI', AIScreen],
  ['MIS', MISScreen],
  ['Reports', ReportsScreen],
  ['ReportHub', ReportHubScreen],
  ['CreditLimit', CreditLimitScreen],
  ['CreditRequests', CreditRequestsScreen],
  ['ReportTracker', ReportTrackerScreen],
  ['ReportTrackerList', ReportTrackerListScreen],
  ['ReportTrackerClient', ReportTrackerClientScreen],
  ['ReportTrackerVisit', ReportTrackerVisitScreen],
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
  ['ChangePassword', ChangePasswordScreen],
];

/**
 * Which screens exist depends on the sign-in state, so a signed-out person can
 * never reach an app screen and signing in or out swaps the whole stack.
 */
export function RootNavigator() {
  const status = useAppSelector(selectAuthStatus);
  // Management set or reset the password: only the change-password popup until the person sets their own.
  const mustChange = useAppSelector(selectMustChangePassword);

  if (status === 'booting') {
    return <BootScreen />;
  }

  return (
    <NavigationContainer
      theme={theme}
      ref={navigationRef}
      // A notification tapped before the app was ready (or before sign-in) opens now.
      onReady={openPendingScreen}
      onStateChange={openPendingScreen}>
      {status === 'signedIn' && mustChange ? (
        <Stack.Navigator screenOptions={{headerShown: false, animation: 'fade', statusBarStyle: 'light'}}>
          <Stack.Screen name="ForcePassword" component={ForcePasswordScreen} />
        </Stack.Navigator>
      ) : status === 'signedIn' ? (
        <Stack.Navigator
          // Detail screens have a teal header, so the clock and battery are white.
          screenOptions={{headerShown: false, animation: 'slide_from_right', statusBarStyle: 'light'}}>
          {/* The tab screens have a white brand bar, so the clock and battery are dark. */}
          <Stack.Screen name="Tabs" component={TabNavigator} options={{statusBarStyle: 'dark'}} />
          {SCREENS.map(([name, component]) => (
            <Stack.Screen key={name} name={name} component={component} />
          ))}
        </Stack.Navigator>
      ) : (
        <Stack.Navigator
          // Teal header on the login screen: white clock and battery.
          screenOptions={{headerShown: false, animation: 'fade', statusBarStyle: 'light'}}>
          <Stack.Screen name="Login" component={LoginScreen} />
        </Stack.Navigator>
      )}
    </NavigationContainer>
  );
}
