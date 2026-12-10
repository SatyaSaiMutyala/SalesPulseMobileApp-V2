import {baseApi} from '../../api/baseApi';
import {pagedList} from '../../api/paging';
import type {ApiSuccess} from '../../api/types';

/** One notification on the bell. */
export type AppNotification = {
  id: number;
  /** pricing | camp | test | partner | bcast ...: decides the icon and the label. */
  kind: string;
  title: string;
  body: string;
  /** The screen a tap opens, e.g. 'Pricing' ('' when none). */
  route: string;
  /** The request it is about, e.g. QV2-0006. */
  ref: string;
  /** Who caused it. */
  from: string;
  read: boolean;
  /** ISO time. */
  at: string;
};

export type UnreadSummary = {unread: number; latest: AppNotification | null};

/**
 * Notifications: the list behind the bell, read state, and this phone's registration for pushes.
 * Server side: routes/mobile.php → Mobile\NotificationController (rows written by Mobile\Notify\Notifier).
 */
export const notificationsApi = baseApi.injectEndpoints({
  endpoints: build => ({
    /** `{filter: {unread: 1}}`; a page also carries `counts` {all, unread}. */
    notifications: pagedList<AppNotification>(build, '/notifications', ['Notifications']),

    /** The number on the bell and the newest unread one. Asked for again every minute while the app is open. */
    unreadNotifications: build.query<UnreadSummary, void>({
      query: () => '/notifications/unread',
      transformResponse: (response: ApiSuccess<UnreadSummary>) => response.data,
      providesTags: ['Notifications'],
      // A quiet check in the background: a failure is not worth a red message.
      extraOptions: {silent: true},
    }),

    markNotificationRead: build.mutation<ApiSuccess<AppNotification>, number>({
      query: id => ({url: `/notifications/${id}/read`, method: 'POST'}),
      invalidatesTags: ['Notifications'],
      extraOptions: {silent: true},
    }),

    markAllNotificationsRead: build.mutation<ApiSuccess<{marked: number}>, void>({
      query: () => ({url: '/notifications/read-all', method: 'POST'}),
      invalidatesTags: ['Notifications'],
    }),

    deleteNotification: build.mutation<ApiSuccess<{deleted: number}>, number>({
      query: id => ({url: `/notifications/${id}`, method: 'DELETE'}),
      invalidatesTags: ['Notifications'],
    }),

    /** Deletes the chosen ones (`ids`) or every one (`all`). */
    deleteNotifications: build.mutation<ApiSuccess<{deleted: number}>, {ids?: number[]; all?: boolean}>({
      query: body => ({url: '/notifications/delete', method: 'POST', body}),
      invalidatesTags: ['Notifications'],
    }),

    /** Tells the server which phone to push to. */
    registerDevice: build.mutation<ApiSuccess<null>, {token: string; platform: string}>({
      query: body => ({url: '/devices', method: 'POST', body}),
      extraOptions: {silent: true},
    }),

    /** Tells the server to stop pushing to this phone (More → Notifications on this phone: off). */
    forgetDevice: build.mutation<ApiSuccess<null>, {token: string}>({
      query: body => ({url: '/devices', method: 'DELETE', body}),
    }),
  }),
});

export const {
  useNotificationsInfiniteQuery,
  useUnreadNotificationsQuery,
  useMarkNotificationReadMutation,
  useMarkAllNotificationsReadMutation,
  useDeleteNotificationMutation,
  useDeleteNotificationsMutation,
  useRegisterDeviceMutation,
  useForgetDeviceMutation,
} = notificationsApi;
