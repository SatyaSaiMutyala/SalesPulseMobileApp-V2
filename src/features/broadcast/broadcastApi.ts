import {baseApi} from '../../api/baseApi';
import {pagedList} from '../../api/paging';
import type {ApiSuccess} from '../../api/types';
import type {PickedFile} from '../../services/filePicker';

/** A file attached to a broadcast or to a chat message. `url` opens it and is good for an hour. */
export type ChatFile = {name: string; mime: string; size: number; image: boolean; url: string};

export type Priority = 'Normal' | 'Important' | 'Urgent';

type BroadcastBase = {
  id: number;
  subject: string;
  body: string;
  prio: Priority;
  from: {name: string; role: string};
  /** When it was (or will be) sent. */
  at: string | null;
  needs_ack: boolean;
  replies_allowed: boolean;
  replies_closed: boolean;
  file: ChatFile | null;
};

/** The last line of a chat, for the list. */
export type LastLine = {text: string; at: string | null; mine: boolean};

/** A broadcast sent to me. `thread` is my private chat with the sender. */
export type InboxBroadcast = BroadcastBase & {
  box: 'inbox';
  thread: number;
  /** Messages I have not seen (the broadcast itself counts as one). */
  unread: number;
  read: boolean;
  acked: boolean;
  reminded: boolean;
  last: LastLine;
  last_at: string | null;
  can: {reply: boolean; ack: boolean};
};

/** A broadcast I sent: who it went to and how far it has got. */
export type SentBroadcast = BroadcastBase & {
  box: 'sent';
  audience: {level: string; scope: string};
  recipients: number;
  delivered: number;
  read: number;
  acked: number;
  /** Replies I have not seen, over all its chats. */
  unread: number;
  scheduled: boolean;
  reminders: number;
  last_at: string | null;
  can: {close: boolean; remind: boolean; remove: boolean};
};

export type Broadcast = InboxBroadcast | SentBroadcast;

/** One person a broadcast went to, as its sender sees them. */
export type Recipient = {
  thread: number;
  name: string;
  code: string;
  role: string;
  /** False: this person has no login yet, so nothing reaches them. */
  has_login: boolean;
  delivered: boolean;
  read: boolean;
  acked: boolean;
  reminded: boolean;
  read_at: string | null;
  acked_at: string | null;
  unread: number;
  last: LastLine | null;
};

/** sending and failed exist only on this phone, before the server has the message. */
export type MessageStatus = 'sending' | 'failed' | 'sent' | 'delivered' | 'seen';

export type ChatMessage = {
  id: number;
  mine: boolean;
  from: string;
  text: string;
  at: string | null;
  status: MessageStatus;
  file: ChatFile | null;
  client_id: string | null;
};

/** What the chat screen shows above the messages. */
export type ChatHead = {
  thread: number;
  /** mgmt: I sent the broadcast. sales: I received it. */
  side: 'mgmt' | 'sales';
  broadcast: BroadcastBase & {audience: {level: string; scope: string}};
  /** The ticks of the broadcast itself in this chat. */
  broadcast_status: 'sent' | 'delivered' | 'seen';
  peer: {name: string; role: string; code: string};
  acked: boolean;
  acked_at: string | null;
  can: {reply: boolean; ack: boolean; close: boolean};
};

export type Chat = {messages: ChatMessage[]; hasMore: boolean; head: ChatHead};

export type UnreadCounts = {inbox: number; sent: number; total: number};

/** Where the live connection is. `enabled` false: the server pushes nothing, so screens ask again. */
export type LiveConfig = {
  enabled: boolean;
  key: string | null;
  host: string | null;
  port: number;
  tls: boolean;
  channel: string;
  event: string;
};

export type BroadcastOptions = {
  levels: string[];
  priorities: Priority[];
  /** Per place level, the places that have people, with how many. */
  places: Record<string, {name: string; people: number}[]>;
  everyone: number;
  file: {types: string[]; max_mb: number};
};

export type Person = {code: string; name: string; role: string};

export type NewBroadcast = {
  subject: string;
  body: string;
  level: string;
  scope: string;
  people: string[];
  prio: Priority;
  ack: boolean;
  reply: boolean;
  /** 'YYYY-MM-DD HH:MM' to send later; '' to send now. */
  send_at: string;
  file: PickedFile | null;
};

export type BroadcastListArg = {box: 'inbox' | 'sent'; search?: string; state?: string};

const NO_COUNTS: UnreadCounts = {inbox: 0, sent: 0, total: 0};

/**
 * Broadcast and its private chats.
 * Server side: routes/mobile.php → Mobile\BroadcastController.
 */
export const broadcastApi = baseApi.injectEndpoints({
  endpoints: build => ({
    /** `{box, search, state}`. A page also carries the unread `counts` and `can.send`. */
    broadcasts: build.infiniteQuery<
      {rows: Broadcast[]; meta: {page: number; has_more: boolean; total: number}; counts: UnreadCounts; can: {send: boolean}},
      BroadcastListArg,
      number
    >({
      infiniteQueryOptions: {
        initialPageParam: 1,
        getNextPageParam: lastPage => (lastPage.meta.has_more ? lastPage.meta.page + 1 : undefined),
      },
      query: ({queryArg, pageParam}) => ({
        url: '/broadcasts',
        params: {
          page: pageParam,
          per_page: 20,
          'filter[box]': queryArg.box,
          ...(queryArg.search ? {search: queryArg.search} : {}),
          ...(queryArg.state ? {'filter[state]': queryArg.state} : {}),
        },
      }),
      transformResponse: (response: any) => ({
        rows: response.data || [],
        meta: response.meta,
        counts: response.counts || NO_COUNTS,
        can: response.can || {send: false},
      }),
      providesTags: ['Broadcasts'],
    }),

    /** Unread messages, for the menu badge. Quiet when offline. */
    broadcastUnread: build.query<UnreadCounts, void>({
      query: () => '/broadcasts/unread',
      transformResponse: (response: ApiSuccess<UnreadCounts>) => response.data || NO_COUNTS,
      providesTags: ['Broadcasts'],
      extraOptions: {silent: true},
    }),

    /**
     * Broadcasts I have not said "Got it" to yet (last 30 days, oldest first): Home shows them one by one
     * in a pop-up that only "Got it" closes. Quiet when offline: it must never block Home.
     */
    pendingBroadcasts: build.query<InboxBroadcast[], void>({
      query: () => '/broadcasts/pending',
      transformResponse: (response: ApiSuccess<InboxBroadcast[]>) => response.data || [],
      providesTags: ['Broadcasts'],
      extraOptions: {silent: true},
    }),

    broadcastLive: build.query<LiveConfig, void>({
      query: () => '/broadcasts/live',
      transformResponse: (response: ApiSuccess<LiveConfig>) => response.data,
      extraOptions: {silent: true},
    }),

    broadcastOptions: build.query<BroadcastOptions, void>({
      query: () => '/broadcasts/options',
      transformResponse: (response: ApiSuccess<BroadcastOptions>) => response.data,
    }),

    /** The people a broadcast can be sent to one by one. `{search}` */
    broadcastPeople: pagedList<Person>(build, '/broadcasts/people'),

    /** Sent as form data when a file is attached. */
    sendBroadcast: build.mutation<ApiSuccess<SentBroadcast>, NewBroadcast>({
      query: b => {
        const form = new FormData();
        form.append('subject', b.subject);
        form.append('body', b.body);
        form.append('level', b.level);
        form.append('scope', b.scope);
        b.people.forEach(code => form.append('people[]', code));
        form.append('prio', b.prio);
        form.append('ack', b.ack ? '1' : '0');
        form.append('reply', b.reply ? '1' : '0');
        if (b.send_at) {
          form.append('send_at', b.send_at);
        }
        if (b.file) {
          form.append('file', {uri: b.file.uri, name: b.file.name, type: b.file.type} as any);
        }
        return {url: '/broadcasts', method: 'POST', body: form, timeout: b.file ? 180000 : 30000};
      },
      invalidatesTags: ['Broadcasts'],
    }),

    /** One broadcast I sent, with its figures. */
    sentBroadcast: build.query<SentBroadcast, number>({
      query: id => `/broadcasts/${id}`,
      transformResponse: (response: ApiSuccess<SentBroadcast>) => response.data,
      providesTags: (_r, _e, id) => [{type: 'Broadcasts', id}],
    }),

    /** Who a broadcast went to. `{id, search, state}`; a page also carries `counts` per state. */
    recipients: build.infiniteQuery<
      {rows: Recipient[]; meta: {page: number; has_more: boolean; total: number}; counts: Record<string, number>},
      {id: number; search?: string; state?: string},
      number
    >({
      infiniteQueryOptions: {
        initialPageParam: 1,
        getNextPageParam: lastPage => (lastPage.meta.has_more ? lastPage.meta.page + 1 : undefined),
      },
      query: ({queryArg, pageParam}) => ({
        url: `/broadcasts/${queryArg.id}/threads`,
        params: {
          page: pageParam,
          per_page: 30,
          ...(queryArg.search ? {search: queryArg.search} : {}),
          ...(queryArg.state ? {'filter[state]': queryArg.state} : {}),
        },
      }),
      transformResponse: (response: any) => ({rows: response.data || [], meta: response.meta, counts: response.counts || {}}),
      providesTags: ['BroadcastThreads'],
    }),

    /** The newest messages of one chat (newest first) and its header. */
    chat: build.query<Chat, number>({
      query: thread => ({url: `/broadcasts/threads/${thread}/messages`, params: {per_page: 30}}),
      transformResponse: (response: any) => ({messages: response.data || [], hasMore: !!response.meta?.has_more, head: response.head}),
      providesTags: (_r, _e, thread) => [{type: 'Chat', id: thread}],
    }),

    /** Older messages, for scrolling up. */
    olderMessages: build.mutation<{messages: ChatMessage[]; hasMore: boolean}, {thread: number; before: number}>({
      query: ({thread, before}) => ({url: `/broadcasts/threads/${thread}/messages`, params: {per_page: 30, before}}),
      transformResponse: (response: any) => ({messages: response.data || [], hasMore: !!response.meta?.has_more}),
    }),

    /** The screen shows the message at once and marks it failed itself, so this stays quiet. */
    postMessage: build.mutation<ApiSuccess<ChatMessage>, {thread: number; text: string; file?: PickedFile | null; client_id: string}>({
      query: ({thread, text, file, client_id}) => {
        const form = new FormData();
        form.append('text', text);
        form.append('client_id', client_id);
        if (file) {
          form.append('file', {uri: file.uri, name: file.name, type: file.type} as any);
        }
        return {url: `/broadcasts/threads/${thread}/messages`, method: 'POST', body: form, timeout: file ? 180000 : 30000};
      },
      extraOptions: {silent: true},
    }),

    chatSeen: build.mutation<ApiSuccess<unknown>, number>({
      query: thread => ({url: `/broadcasts/threads/${thread}/seen`, method: 'POST'}),
      invalidatesTags: ['Broadcasts'],
      extraOptions: {silent: true},
    }),

    chatDelivered: build.mutation<ApiSuccess<unknown>, number>({
      query: thread => ({url: `/broadcasts/threads/${thread}/delivered`, method: 'POST'}),
      extraOptions: {silent: true},
    }),

    chatTyping: build.mutation<ApiSuccess<unknown>, number>({
      query: thread => ({url: `/broadcasts/threads/${thread}/typing`, method: 'POST'}),
      extraOptions: {silent: true},
    }),

    ackBroadcast: build.mutation<ApiSuccess<null>, {id: number; thread: number}>({
      query: ({id}) => ({url: `/broadcasts/${id}/ack`, method: 'POST'}),
      invalidatesTags: (_r, _e, {thread}) => ['Broadcasts', {type: 'Chat', id: thread}],
    }),

    /** The sender closes or opens replies for everyone. */
    setRepliesClosed: build.mutation<ApiSuccess<SentBroadcast>, {id: number; closed: boolean}>({
      query: ({id, closed}) => ({url: `/broadcasts/${id}/${closed ? 'close' : 'reopen'}`, method: 'POST'}),
      invalidatesTags: ['Broadcasts', 'Chat'],
    }),

    remindBroadcast: build.mutation<ApiSuccess<{reminded: number}>, number>({
      query: id => ({url: `/broadcasts/${id}/remind`, method: 'POST'}),
      invalidatesTags: ['Broadcasts', 'BroadcastThreads'],
    }),

    removeBroadcast: build.mutation<ApiSuccess<null>, number>({
      query: id => ({url: `/broadcasts/${id}`, method: 'DELETE'}),
      invalidatesTags: ['Broadcasts'],
    }),
  }),
});

export const {
  useBroadcastsInfiniteQuery,
  useBroadcastUnreadQuery,
  useBroadcastLiveQuery,
  usePendingBroadcastsQuery,
  useBroadcastOptionsQuery,
  useBroadcastPeopleInfiniteQuery,
  useSendBroadcastMutation,
  useSentBroadcastQuery,
  useRecipientsInfiniteQuery,
  useChatQuery,
  useOlderMessagesMutation,
  usePostMessageMutation,
  useChatSeenMutation,
  useChatDeliveredMutation,
  useChatTypingMutation,
  useAckBroadcastMutation,
  useSetRepliesClosedMutation,
  useRemindBroadcastMutation,
  useRemoveBroadcastMutation,
} = broadcastApi;
