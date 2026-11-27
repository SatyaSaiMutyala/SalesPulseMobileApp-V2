/**
 * The small sample lists used across the app (leads, accounts, DCRs, expenses,
 * notifications, team, catalogue, ...), exported one by one.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
import {seed} from './index';

export const ACCOUNTS: any = seed.ACCOUNTS;
export const ACL: any = seed.ACL;
export const ATT: any = seed.ATT;
export const BCAST: any = seed.BCAST;
export const BROCH: any = seed.BROCH;
export const CAMPS: any = seed.CAMPS;
export const CATALOG: any = seed.CATALOG;
export const COMMIT: any = seed.COMMIT;
export const CONTACTS: any = seed.CONTACTS;
export const DCRS: any = seed.DCRS;
export const DROP: any = seed.DROP;
export const EMPS: any = seed.EMPS;
export const EXPS: any = seed.EXPS;
export const GEO: any = seed.GEO;
export const INCS: any = seed.INCS;
export const LEADS: any = seed.LEADS;
export const ME: any = seed.ME;
export const MIS: any = seed.MIS;
export const NOTIFS: any = seed.NOTIFS;
export const PARTNER: any = seed.PARTNER;
export const PRICING: any = seed.PRICING;
export const PROFIT: any = seed.PROFIT;
export const PROPS: any = seed.PROPS;
export const PTPL: any = seed.PTPL;
export const REPORTS: any = seed.REPORTS;
export const SETTLE: any = seed.SETTLE;
export const STAGES: any = seed.STAGES;
export const TEAM: any = seed.TEAM;
export const TESTREQ: any = seed.TESTREQ;
export const TOUR: any = seed.TOUR;

/** Test code for a catalogue test name, e.g. "HbA1c" → "T002". "" when unknown. */
export const CODE = (testName: string): string =>
  (CATALOG as any[]).find(row => row[0] === testName)?.[1] || '';
