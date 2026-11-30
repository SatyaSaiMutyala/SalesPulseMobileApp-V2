import {useMemo} from 'react';
import {baseApi} from '../../api/baseApi';
import {pagedList, wholeList} from '../../api/paging';
import type {ApiSuccess} from '../../api/types';
import type {
  DropdownList,
  Dropdowns,
  DropdownValue,
  GeoArea,
  GeoPin,
  GeoRegion,
  GeoState,
  GeoTerritory,
  GeoZone,
} from './types';

/** These lists change rarely: keep them for a day instead of the usual minute. */
const ONE_DAY = 24 * 60 * 60;

/**
 * The picker lists: Dropdown Master and Geo Master.
 * Server side: routes/mobile.php → Mobile\MastersController.
 */
export const mastersApi = baseApi.injectEndpoints({
  endpoints: build => ({
    /** Every dropdown list with its values, in one call. Loaded once after sign-in. */
    dropdowns: build.query<Dropdowns, void>({
      query: () => '/masters/dropdowns',
      transformResponse: (response: ApiSuccess<Dropdowns>) => response.data,
      providesTags: ['Dropdowns'],
      keepUnusedDataFor: ONE_DAY,
      extraOptions: {silent: true},
    }),

    geoZones: {...wholeList<GeoZone>(build, '/masters/geo/zones', ['Geo']), keepUnusedDataFor: ONE_DAY},
    /** `{filter: {zone: 'South', active: true}}` */
    geoStates: {...wholeList<GeoState>(build, '/masters/geo/states', ['Geo']), keepUnusedDataFor: ONE_DAY},
    /** `{filter: {state: 'TG'}}` */
    geoRegions: {...wholeList<GeoRegion>(build, '/masters/geo/regions', ['Geo']), keepUnusedDataFor: ONE_DAY},
    /** `{filter: {region: 'TG-HYD'}}` */
    geoAreas: {...wholeList<GeoArea>(build, '/masters/geo/areas', ['Geo']), keepUnusedDataFor: ONE_DAY},
    /** `{filter: {area: 'TG-HYD-A01'}}` */
    geoTerritories: {
      ...wholeList<GeoTerritory>(build, '/masters/geo/territories', ['Geo']),
      keepUnusedDataFor: ONE_DAY,
    },

    /** The localities (with their PIN codes) of one territory, whole: `{filter: {territory: 'TG-HYD-A01-T02'}}`. */
    geoLocalities: {
      ...wholeList<GeoPin>(build, '/masters/geo/pins', ['Geo']),
      keepUnusedDataFor: ONE_DAY,
    },

    /** There are many PIN codes, so this one is searched and paged: `{search: '5000'}`. */
    geoPins: pagedList<GeoPin>(build, '/masters/geo/pins', ['Geo']),
  }),
});

export const {
  useDropdownsQuery,
  useGeoZonesQuery,
  useGeoStatesQuery,
  useGeoRegionsQuery,
  useGeoAreasQuery,
  useGeoTerritoriesQuery,
  useGeoLocalitiesQuery,
  useGeoPinsInfiniteQuery,
} = mastersApi;

const NO_VALUES: DropdownValue[] = [];

/**
 * The values of one dropdown list, ready for a picker:
 *
 *     const {values, isLoading} = useDropdown('bt');   // business types
 *
 * All lists arrive together and are shared, so a second picker costs no request.
 */
export function useDropdown(code: string): {
  values: DropdownValue[];
  list: DropdownList | undefined;
  isLoading: boolean;
} {
  const {data, isLoading} = useDropdownsQuery();
  const list = useMemo(() => data?.lists.find(item => item.code === code), [data, code]);
  return {values: list?.values ?? NO_VALUES, list, isLoading};
}
