/**
 * The shapes the Sales Pulse 365 mobile API speaks.
 * Server side: app/Support/Mobile/ApiResponse.php
 */

/** Paging details returned with every list. */
export type PageMeta = {
  page: number;
  per_page: number;
  total: number;
  last_page: number;
  has_more: boolean;
};

/** A successful answer. `message` is ready to show in the snackbar. */
export type ApiSuccess<T> = {
  message: string;
  data: T;
  meta?: PageMeta;
};

/** Per-field messages from form validation: `{email: ['Please enter your email address.']}`. */
export type FieldErrors = Record<string, string[]>;

/**
 * Every failure, whatever caused it, in one shape.
 * `message` is always a plain sentence that can be shown as it is.
 */
export type ApiError = {
  /** HTTP status, or 0 when the server could not be reached. */
  status: number;
  /** Fixed word to act on: 'validation_failed', 'unauthenticated', 'offline', 'server_unreachable', 'server_down', 'timeout', ... */
  code: string;
  message: string;
  errors?: FieldErrors;
};

/** The standard list parameters accepted by every list endpoint. */
export type ListParams = {
  page?: number;
  per_page?: number;
  /** Searched on the server across everything, not only the rows already loaded. */
  search?: string;
  /** Field name; a leading "-" means newest/highest first, e.g. "-updated_at". */
  sort?: string;
  /** Exact filters: `{stage: 'neg', state: 'Telangana'}` is sent as filter[stage]=neg&... */
  filter?: Record<string, string | number | boolean | null | undefined>;
};

export const isApiError = (value: unknown): value is ApiError =>
  !!value &&
  typeof value === 'object' &&
  typeof (value as ApiError).message === 'string' &&
  typeof (value as ApiError).code === 'string';

/** The first message for a field, for showing under an input. */
export const fieldError = (error: unknown, field: string): string | undefined =>
  isApiError(error) ? error.errors?.[field]?.[0] : undefined;

/** Turns ListParams into the query-string object the server expects. */
export const listQuery = (params: ListParams = {}): Record<string, string | number> => {
  const query: Record<string, string | number> = {};
  if (params.page) {
    query.page = params.page;
  }
  if (params.per_page) {
    query.per_page = params.per_page;
  }
  const search = params.search?.trim();
  if (search) {
    query.search = search;
  }
  if (params.sort) {
    query.sort = params.sort;
  }
  Object.entries(params.filter || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      query[`filter[${key}]`] = typeof value === 'boolean' ? (value ? 1 : 0) : value;
    }
  });
  return query;
};
