/**
 * Dummy data for the UI build.
 *
 * Every screen reads its data from here (directly, or through the app store
 * for data that screens change). When the APIs are wired in, this folder is
 * what gets replaced: each JSON file corresponds to one API response.
 *
 * The files are typed loosely (`any`) on purpose — the real types should come
 * from the API contracts, not from sample rows.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */

/** Leads, accounts, DCRs, expenses, notifications and the other small lists. */
export const seed: any = require('./seed.json');
/** Tour plans. */
export const tours: any[] = require('./tours.json');
/** Field visits: option lists, rules and the seeded visits. */
export const visitsData: any = require('./visits.json');
/** Camp requests: option lists, approval matrix and seeded camps. */
export const campsData: any = require('./camps.json');
/** Special-pricing module: catalogue, customers, ladders. */
export const pricingData: any = require('./pricing.json');
/** Test catalogue and customers used by the pricing module. */
export const pricingCatalog: any = require('./pricingCatalog.json');
/** Seeded special-price requests. */
export const pricingRequests: any[] = require('./pricingRequests.json');
/** Pipeline: leads, opportunities and accounts. */
export const pipelineLeads: any[] = require('./pipelineLeads.json');
/** PIN-code → locality / territory / state lookup. */
export const pins: any = require('./pins.json');
/** Full customer record for each lead, keyed by lead id. */
export const leadRecords: Record<string, any> = require('./leadRecords.json');
/** Test-level profit & loss rows. */
export const profitability: any = require('./profitability.json');
/** Headline pipeline counts. */
export const pipelineCounts: any = require('./pipelineCounts.json');
/** Incentive plans, tiers and per-employee results. */
export const incentives: any = require('./incentives.json');
/** 365 MIS report definitions. */
export const misReports: any = require('./misReports.json');
/** Contacts directory. */
export const contacts: any[] = require('./contacts.json');
/** Corporate leads. */
export const corporateLeads: any[] = require('./corporateLeads.json');
/** Daily call reports. */
export const dcrReports: any = require('./dcrReports.json');
/** DCR attendance. */
export const attendance: any[] = require('./attendance.json');
/** Monthly expenses, keyed by "YYYY-MM". */
export const expenses: Record<string, any[]> = require('./expenses.json');
/** My Team members. */
export const team: any[] = require('./team.json');
/** Partnering requests: policy book, questions and seeded rows. */
export const partneringData: any = require('./partnering.json');
/** New-test requests. */
export const testRequests: any[] = require('./testRequests.json');
/** Broadcast: geography, employees, templates and sent messages. */
export const broadcast: any = require('./broadcast.json');
/** Proposals: templates, catalogue, clients, users. */
export const proposals: any = require('./proposals.json');
/** AI Sales Analysis: tabs and metric definitions. */
export const aiAnalysis: any = require('./aiAnalysis.json');
