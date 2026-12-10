import {baseApi} from '../../api/baseApi';
import type {ApiSuccess} from '../../api/types';
import type {TrackerData} from '../../screens/reportTracker/rtat';

/**
 * Report Tracker: the clients' report status from the LIS (GET /report-tracker, the website's data).
 * The counts are worked out in the app by the website's rules (screens/reportTracker/rtat.ts).
 */
export const reportTrackerApi = baseApi.injectEndpoints({
  endpoints: build => ({
    reportTracker: build.query<TrackerData, void>({
      query: () => '/report-tracker',
      transformResponse: (response: ApiSuccess<TrackerData>) => response.data,
    }),
  }),
});

export const {useReportTrackerQuery} = reportTrackerApi;
