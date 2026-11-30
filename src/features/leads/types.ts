/**
 * A lead, in the shape the server sends (the same one the website uses):
 * short keys, e.g. `n` business name, `st` stage, `o` owner.
 * Server side: Mobile\LeadController + App\Sp365\Resources\PipelineResource.
 */
export type Lead = {
  /** Lead number, e.g. "LEAD-2357". */
  id: string;
  /** Stage: leads | opp | neg | con | ver | cli | pen | set | smp | acc | dor | lost */
  st: string;
  /** Date the lead entered its stage (YYYY-MM-DD). */
  since: string;
  /** Date of the last activity. */
  last: string;
  /** Business name. */
  n: string;
  /** Business type. */
  t: string;
  /** State. */
  s: string;
  /** Owner (sales person). */
  o: string;
  /** Contact person. */
  c: string;
  ph: string;
  city: string;
  /** Expected sale per month. */
  val: number;
  /** Win probability %. */
  wp: number;
  /** Expected close date. */
  close: string;
  /** Next action and its date. */
  na: string;
  nd: string;
  /** Worked out by the server: ok | risk | stalled | na. */
  health: 'ok' | 'risk' | 'stalled' | 'na';
  /** Worked out by the server: every rule of the stage is met. */
  ready: boolean;
  /** Everything else the lead screen shows (contacts, log, documents, checks ...). */
  [key: string]: any;
};

/** Leads per stage, for the tabs. */
export type StageCounts = Record<string, number>;

/** The figures above the list, for the rows being listed. */
export type LeadStats = {
  total: number;
  valued: number;
  value: number;
  weighted: number;
  stalled: number;
  close_passed: number;
  /** null when the list is not one stage, or the stage has no "ready". */
  ready: number | null;
};

export type LeadAttention = {
  stalled: number;
  next_action_overdue: number;
  first_sample_overdue: number;
  review_due: number;
  quiet: number;
  dormant_days: number;
};

/** Choices for the filters and the new-lead form. */
export type LeadOptions = {
  types: string[];
  legal_types: string[];
  salutations: string[];
  authorities: string[];
  departments: string[];
  sources: string[];
  states: string[];
  owners: string[];
  payment_options: {code: string; name: string}[];
  lost_reasons: string[];
  can_pick_owner: boolean;
  me: string;
};

export type LeadListFilter = {
  stage?: string;
  type?: string;
  state?: string;
  owner?: string;
  /** ok | risk | stalled | nd | sm | rv | quiet */
  health?: string;
  corp?: boolean;
  dormant_days?: number;
};

export type UpdateLeadArgs = {
  id: string;
  patch: Record<string, any>;
  /** Added to the lead's activity log with today's date. */
  log?: string;
};
