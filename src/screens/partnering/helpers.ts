import type React from 'react';
import type {PillTone} from '../../components/ui';
import {inrL} from '../../services/partnering';

/** The prototype's fixed "today". */
export const TODAY = '23 Nov 2026';

/** Day and month only, as stamped on trail entries ("23 Nov"). */
export const TODAY_SHORT = TODAY.slice(0, 6);

export const STATUSES = [
  'All',
  'Draft',
  'With CGO',
  'With CFO',
  'With CMD',
  'Sanctioned',
  'Returned',
  'Declined',
];

export const STATUS_TONE: Record<string, PillTone> = {
  Draft: 'neutral',
  'With CGO': 'warn',
  'With CFO': 'blue',
  'With CMD': 'blue',
  Sanctioned: 'ok',
  Returned: 'warn',
  Declined: 'bad',
};

export type Role = 'sales' | 'cgo' | 'cfo' | 'cmd';

/** Which role a request is waiting on, by status. */
export const STATUS_OWNER: Record<string, Role> = {
  'With CGO': 'cgo',
  'With CFO': 'cfo',
  'With CMD': 'cmd',
};

export const ROLE_LABEL: Record<Role, string> = {
  sales: 'Salesperson',
  cgo: 'CGO',
  cfo: 'CFO',
  cmd: 'CMD',
};

export const ROLES: Role[] = ['sales', 'cgo', 'cfo', 'cmd'];

export const STEPS = [
  'Format & identity',
  'Catchment',
  'Demand build',
  'Revenue model',
  'Investment',
  'Operating cost',
  'Justification',
  'Review & submit',
];

/** Crores above one crore, lakhs below. */
export const inrCr = (amount: number): string =>
  amount >= 1e7 ? '₹' + (amount / 1e7).toFixed(2) + ' Cr' : inrL(amount);

export const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value));

export type FieldOptions = {
  /** 'text' for free text; numeric otherwise. */
  t?: 'text';
  /** Unit shown in brackets after the label. */
  u?: string;
  /** Hint under the field. */
  h?: string;
  /** Placeholder. */
  ph?: string;
};

/** Everything a form step needs: the request, its computed figures and the editing helpers. */
export type RequestForm = {
  request: any;
  /** `calc(request)` — recomputed on every render, never stored. */
  result: any;
  /** `score(request, result)`. */
  scored: any;
  /** The request's format row from `FM`. */
  format: any[];
  readOnly: boolean;
  /** Replace the request and mark it as having unsaved changes. */
  change: (next: any) => void;
  /** Set one value by dotted path, e.g. `ct.pop`. */
  setPath: (path: string, value: any) => void;
  /** A labelled field bound to a dotted path. */
  field: (label: string, path: string, options?: FieldOptions) => React.ReactNode;
};
