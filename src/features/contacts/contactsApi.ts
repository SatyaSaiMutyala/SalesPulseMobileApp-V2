import {baseApi} from '../../api/baseApi';
import {pagedList} from '../../api/paging';
import type {ApiSuccess} from '../../api/types';

/** A contact, with the same keys the website uses. */
export type Contact = {
  id: number;
  /** Salutation: Mr., Mrs., Dr. ... */
  sal: string;
  name: string;
  /** Business name (in capitals). */
  biz: string;
  /** The lead / account the contact belongs to, when there is one. */
  accountId: number | null;
  dep: string;
  des: string;
  ph: string;
  /** Authority: N/A, Decision maker, Influencer ... */
  auth: string;
  /** Lead or Account. */
  type: string;
  primary: boolean;
};

/** For the tabs and the tiles: they follow the search and the filters. */
export type ContactCounts = {
  all: number;
  with_phone: number;
  nophone: number;
  nodep: number;
  nodes: number;
};

export type ContactInput = Partial<Pick<Contact, 'sal' | 'name' | 'biz' | 'dep' | 'des' | 'ph' | 'auth'>> & {
  segment?: 'customer' | 'corporate';
};

/**
 * Contacts and Corporate contacts.
 * Server side: routes/mobile.php → Mobile\ContactController.
 */
export const contactsApi = baseApi.injectEndpoints({
  endpoints: build => ({
    /** `{search, sort, filter: {segment, department, authority, missing, lead}}` */
    contacts: pagedList<Contact>(build, '/contacts', ['Contacts']),

    createContact: build.mutation<ApiSuccess<Contact>, ContactInput>({
      query: body => ({url: '/contacts', method: 'POST', body}),
      invalidatesTags: ['Contacts'],
    }),

    updateContact: build.mutation<ApiSuccess<Contact>, {id: number; changes: ContactInput}>({
      query: ({id, changes}) => ({url: `/contacts/${id}`, method: 'PUT', body: changes}),
      invalidatesTags: ['Contacts'],
    }),
  }),
});

export const {useContactsInfiniteQuery, useCreateContactMutation, useUpdateContactMutation} = contactsApi;
