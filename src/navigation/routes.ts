/**
 * Every route in the app, in one place.
 *
 * Screens navigate by these names (`navigation.navigate('Lead', {...})`).
 * Params are loosely typed while the app runs on dummy data.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
export type TabParamList = {
  Home: undefined;
  PipelineTab: undefined;
  Field: undefined;
  Requests: undefined;
  More: undefined;
};

export type RootStackParamList = {
  // Signed out
  Login: undefined;
  // Signed in
  Tabs: undefined;
  ChangePassword: undefined;
  // Pipeline
  Pipeline: any;
  AccountsList: any;
  Lead: any;
  Accounts: any;
  Contacts: any;
  Approvals: any;
  // Corporate
  CorpLeads: any;
  CorpPipeline: any;
  CorpAccounts: any;
  CorpContacts: any;
  // Field
  Tour: any;
  Dcr: any;
  Attendance: any;
  Expenses: any;
  Incentives: any;
  Team: any;
  // Requests
  Pricing: any;
  NewQuote: any;
  Quote: any;
  TestReq: any;
  Partner: any;
  Camps: any;
  Camp: any;
  CampNew: any;
  // More
  Notifications: any;
  Dos: any;
  PSetup: any;
  PSaved: any;
  Brochures: any;
  Broadcast: any;
  BroadcastChat: {thread: number};
  BroadcastSent: {id: number};
  BroadcastNew: any;
  AI: any;
  MIS: any;
  Reports: any;
  ReportHub: any;
  CreditLimit: any;
  CreditRequests: any;
  ReportTracker: any;
  ReportTrackerList: any;
  ReportTrackerClient: any;
  ReportTrackerVisit: any;
  ForcePassword: undefined;
  Commit: any;
  Profit: any;
  // Administration
  Settle: any;
  MLD: any;
  Emp: any;
  Geo: any;
  Drop: any;
  ACL: any;
  APM: any;
  BPM: any;
};
