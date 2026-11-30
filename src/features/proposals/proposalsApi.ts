import {baseApi} from '../../api/baseApi';
import {pagedList} from '../../api/paging';
import type {ApiSuccess} from '../../api/types';

export type ProposalItem = {
  c: string;
  n: string;
  d: string;
  qty: number;
  rate: number;
  disc: number;
};

/** The proposal as it is edited: client, details, items and signatory, plus the template text. */
export type ProposalDraft = {
  id: number | null;
  /** Template id, name and plain text (# heading, ## sub-heading, - list, {{fields}}). */
  tid: string;
  tname: string;
  src: string;
  /** Given by the server on the first save; '' until then. */
  ref: string;
  date: string;
  days: number;
  cl: {
    sel: string;
    org: string;
    att: string;
    des: string;
    email: string;
    city: string;
  };
  /** The template's fill-in details, by key. */
  f: Record<string, string>;
  items: ProposalItem[];
  gst: number;
  /** Rate cards: the monthly business the client is expected to bring ('' until typed). */
  mval: number | string | null;
  /** The template's category (Corporate raises the approval tier). */
  tcat?: string;
  signn: string;
  signd: string;
  owner: string;
  status: string;
  /** A change after approval starts version 2, 3 ... */
  ver?: number;
};

export type Tier = 'L' | 'S' | 'F';

/** One approval stage, as the server describes it. */
export type ApprovalStage = {
  /** The position that approves here. */
  lv: string;
  /** 1, 2, 3 ... among the stages somebody holds; null when the position is empty. */
  no: number | null;
  /** todo | wait | ok | okc (approved with changes) | info | no | skip | na (CMD decided) */
  s: string;
  /** "Area Manager · Name". */
  title: string;
  /** What happened, or will happen, at this stage, in words. */
  state: string;
  /** Added because no listed position exists above the owner. */
  up: boolean;
  since: string | null;
  at: string | null;
  /** Who decided, when it was not the stage's own approver: "Name (CMD)" or "Name (escalated)". */
  by: string | null;
  note: string;
  /** Changes the approver made. */
  ch: string[];
};

/** The tier a proposal falls in and who approves it, before it is submitted. */
export type WhoApproves = {
  t: Tier;
  tier: string;
  why: [Tier, string][];
  st: ApprovalStage[];
  /** The first approver's name; null when nobody approves. */
  first: string | null;
  /** Hours a stage may wait before the next position up can also act. */
  esc_hours: number;
  /** Made by CMD: needs no approval. */
  by_cmd: boolean;
};

export type ProposalApproval = {
  t: Tier;
  tier: string;
  why: [Tier, string][];
  st: ApprovalStage[];
  /** The salesperson's note to the approver. */
  note: string;
  val: number | null;
  /** Highest line discount when it was submitted. */
  md: number | null;
  at: string | null;
};

/** One step of the history. */
export type ProposalLogEntry = {
  at: string;
  a: string;
  n: string;
  by: string;
  by_level: string;
};

/** One row of the saved list. */
export type ProposalCard = {
  id: number;
  ref: string;
  org: string;
  /** Template name. */
  tn: string;
  value: number | null;
  date: string;
  /** Draft | In approval | Returned | Approved | Sent | Accepted | Lost | Expired | Not approved */
  status: string;
  ver: number;
  /** Approval tier once submitted. */
  tier: Tier | null;
  /** Where the approval stands, in one line. */
  stage: string;
  /** A stage is past its time limit. */
  overdue: boolean;
  /** Registered from outside Sales Pulse: a record only, no document. */
  ext: boolean;
  /** Who saved it: code and name. */
  o: string;
  on: string;
  mine: boolean;
  can: {
    open: boolean;
    preview: boolean;
    /** Approved or after: the owner marks it Sent, Accepted or Lost. */
    status: boolean;
    /** It is waiting for my decision. */
    review: boolean;
    delete: boolean;
  };
};

export type ProposalDetail = Omit<ProposalCard, 'can'> & {
  snap: ProposalDraft | null;
  approval: ProposalApproval | null;
  log: ProposalLogEntry[];
  owner: {name: string; level: string; place: string};
  /** Under review or decided: the document cannot be edited. */
  locked: boolean;
  /** Where it stands, as the coloured box above the document. */
  banner: {
    tone: 'am' | 'rt' | 'no' | 'ok';
    title: string;
    text: string;
    at?: string | null;
  } | null;
  /** Before it is submitted: the tier and the approvers of what is saved. */
  who_approves: WhoApproves | null;
  /** Why I may decide a stage that is someone else's (as CMD, or because it is overdue). */
  on_behalf: string | null;
  can: ProposalCard['can'] & {
    edit: boolean;
    submit: boolean;
    withdraw: boolean;
    send: boolean;
    new_version: boolean;
  };
};

export type ProposalTemplate = {
  id: string;
  name: string;
  cat: string;
  desc: string;
  file: string;
  by: string;
  on: string;
  /** Built in: cannot be deleted. */
  seed: boolean;
  src: string;
  /** Starting items of a new proposal. */
  items: ProposalItem[];
  /** How many details the salesperson fills in, and the table the text embeds. */
  to_fill: number;
  table: 'items' | 'ratecard' | null;
  can: {edit: boolean; delete: boolean};
};

export type ProposalOptions = {
  statuses: string[];
  /** Once approved, the person who made it moves it between these. */
  owner_statuses: string[];
  reject_reasons: string[];
  categories: string[];
  tiers: Record<Tier, string>;
  /** Approval limits: line discount (%) and value (₹) per tier, escalation hours, and the tier of an external proposal. */
  rules: {
    disc: {L: number; S: number};
    val: {L: number; S: number};
    esc: Record<Tier, number>;
    ext: Tier;
  };
  today: string;
  me: {
    code: string;
    name: string;
    designation: string;
    level: string;
    place: string;
  };
  can_manage_templates: boolean;
  /** Management sees every proposal; everyone else their own and their team's. */
  sees_all: boolean;
  /** Holds a position that approves proposals. */
  approves: boolean;
};

export type ProposalCustomer = {
  id: string;
  org: string;
  att: string;
  des: string;
  email: string;
  city: string;
  src: string;
};

export type CatalogueEntry = {
  c: string;
  n: string;
  d: string;
  r: number;
  t: boolean;
};

/** What a save sends: the form's own fields (the number, owner, status and template text stay on the server). */
export type ProposalForm = Pick<
  ProposalDraft,
  | 'tid'
  | 'date'
  | 'days'
  | 'cl'
  | 'f'
  | 'items'
  | 'gst'
  | 'mval'
  | 'signn'
  | 'signd'
>;

export type ProposalDecision = {
  id: number;
  /** ok approve · okc approve with changes · info ask for information · no not approve */
  decision: 'ok' | 'okc' | 'info' | 'no';
  note: string;
  reason: string;
  /** New discount per line (line number from 0). */
  disc: Record<string, number>;
  /** New validity in days; null = unchanged. */
  days: number | null;
};

const changed = (
  _result: unknown,
  _error: unknown,
  arg: number | {id?: number | null},
) => {
  const id = typeof arg === 'number' ? arg : arg.id;
  return [
    'Proposals' as const,
    ...(id ? [{type: 'Proposals' as const, id}] : []),
  ];
};

/**
 * Proposals: templates, the proposals filled in from them, external ones, and their approval.
 * The tier, the approvers and every decision are worked out on the server.
 * Server side: routes/mobile.php → Mobile\ProposalController.
 */
export const proposalsApi = baseApi.injectEndpoints({
  endpoints: build => ({
    /** `{search, filter: {status, owner, waiting}}`; a page also carries `counts` (per status, and `waiting`) and `owners`. */
    proposals: pagedList<ProposalCard>(build, '/proposals', ['Proposals']),

    proposalOptions: build.query<ProposalOptions, void>({
      query: () => '/proposals/options',
      transformResponse: (response: ApiSuccess<ProposalOptions>) =>
        response.data,
      keepUnusedDataFor: 3600,
    }),

    proposal: build.query<ProposalDetail, number>({
      query: id => `/proposals/${id}`,
      transformResponse: (response: ApiSuccess<ProposalDetail>) =>
        response.data,
      providesTags: (_result, _error, id) => [{type: 'Proposals', id}],
    }),

    proposalTemplates: build.query<ProposalTemplate[], string | void>({
      query: search => ({
        url: '/proposals/templates',
        params: search ? {search} : undefined,
      }),
      transformResponse: (response: ApiSuccess<ProposalTemplate[]>) =>
        response.data,
      providesTags: ['ProposalTemplates'],
    }),

    /** Saves a draft: a new one when `id` is left out. */
    saveProposal: build.mutation<
      ApiSuccess<ProposalDetail>,
      {id?: number | null; form: ProposalForm}
    >({
      query: ({id, form}) =>
        id
          ? {url: `/proposals/${id}`, method: 'PUT', body: form}
          : {url: '/proposals', method: 'POST', body: form},
      invalidatesTags: changed,
    }),

    /** The tier and the approvers of what is being typed. Nothing is saved. */
    approvalPreview: build.mutation<
      WhoApproves,
      {id?: number | null; form: ProposalForm}
    >({
      query: ({id, form}) => ({
        url: '/proposals/approval-preview',
        method: 'POST',
        body: {...form, ...(id ? {id} : {})},
      }),
      transformResponse: (response: ApiSuccess<WhoApproves>) => response.data,
      // Asked again on every change while typing; a failure must not interrupt with a snackbar.
      extraOptions: {silent: true},
    }),

    submitProposal: build.mutation<
      ApiSuccess<ProposalDetail>,
      {id: number; note: string}
    >({
      query: ({id, note}) => ({
        url: `/proposals/${id}/submit`,
        method: 'POST',
        body: {note},
      }),
      invalidatesTags: changed,
    }),

    withdrawProposal: build.mutation<ApiSuccess<ProposalDetail>, number>({
      query: id => ({url: `/proposals/${id}/withdraw`, method: 'POST'}),
      invalidatesTags: changed,
    }),

    /** An approver's decision on the stage that is waiting. */
    decideProposal: build.mutation<
      ApiSuccess<ProposalDetail>,
      ProposalDecision
    >({
      query: ({id, ...body}) => ({
        url: `/proposals/${id}/decision`,
        method: 'POST',
        body,
      }),
      invalidatesTags: changed,
    }),

    /** Changes to an approved (or not approved) proposal start a new version: a draft again. */
    newProposalVersion: build.mutation<ApiSuccess<ProposalDetail>, number>({
      query: id => ({url: `/proposals/${id}/new-version`, method: 'POST'}),
      invalidatesTags: changed,
    }),

    /** Approved | Sent (`to`: the address it went to) | Accepted | Lost — the owner, once it is approved. */
    setProposalStatus: build.mutation<
      ApiSuccess<ProposalDetail>,
      {id: number; status: string; to?: string}
    >({
      query: ({id, ...body}) => ({
        url: `/proposals/${id}/status`,
        method: 'POST',
        body,
      }),
      invalidatesTags: changed,
    }),

    /** `submit`: send it for approval at once (otherwise it stays a draft). */
    registerExternalProposal: build.mutation<
      ApiSuccess<ProposalDetail>,
      {
        org: string;
        ref: string;
        date: string;
        value: string;
        file: string;
        submit: boolean;
      }
    >({
      query: body => ({url: '/proposals/external', method: 'POST', body}),
      invalidatesTags: ['Proposals'],
    }),

    deleteProposal: build.mutation<ApiSuccess<null>, number>({
      query: id => ({url: `/proposals/${id}`, method: 'DELETE'}),
      invalidatesTags: ['Proposals'],
    }),

    saveProposalTemplate: build.mutation<
      ApiSuccess<ProposalTemplate>,
      {id?: string | null; name: string; cat: string; desc: string; src: string}
    >({
      query: ({id, ...body}) =>
        id
          ? {
              url: `/proposals/templates/${encodeURIComponent(id)}`,
              method: 'PUT',
              body,
            }
          : {url: '/proposals/templates', method: 'POST', body},
      invalidatesTags: ['ProposalTemplates'],
    }),

    deleteProposalTemplate: build.mutation<ApiSuccess<null>, string>({
      query: id => ({
        url: `/proposals/templates/${encodeURIComponent(id)}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['ProposalTemplates'],
    }),

    /** Businesses to address a proposal to: `{search}`. */
    proposalCustomers: pagedList<ProposalCustomer>(
      build,
      '/proposals/customers',
    ),

    /** Packages and tests to add: `{search, filter: {tests: 1}}`. */
    proposalCatalogue: pagedList<CatalogueEntry>(build, '/proposals/catalogue'),
  }),
});

export const {
  useProposalsInfiniteQuery,
  useProposalOptionsQuery,
  useLazyProposalQuery,
  useProposalTemplatesQuery,
  useSaveProposalMutation,
  useApprovalPreviewMutation,
  useSubmitProposalMutation,
  useWithdrawProposalMutation,
  useDecideProposalMutation,
  useNewProposalVersionMutation,
  useSetProposalStatusMutation,
  useRegisterExternalProposalMutation,
  useDeleteProposalMutation,
  useSaveProposalTemplateMutation,
  useDeleteProposalTemplateMutation,
  useProposalCustomersInfiniteQuery,
  useProposalCatalogueInfiniteQuery,
} = proposalsApi;
