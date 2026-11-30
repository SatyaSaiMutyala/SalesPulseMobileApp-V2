/**
 * The shared list rules on the app side: the parameters sent to the server,
 * loading more pages, searching from page 1 again, and the picker lists.
 */
import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {Provider} from 'react-redux';
import {listQuery} from '../src/api/types';
import {mastersApi, useDropdown, useGeoPinsInfiniteQuery} from '../src/features/masters/mastersApi';
import {usePagedList} from '../src/hooks/usePagedList';
import type {PagedList} from '../src/hooks/usePagedList';
import {useDebounced} from '../src/hooks/useDebounced';
import {createAppStore} from '../src/store';
import {SIGNED_IN} from './helpers/session';

let urls: string[] = [];
/** Answers a request from its path and query. Set per test. */
let server: (path: string, query: URLSearchParams) => [number, any] | undefined;

beforeEach(() => {
  urls = [];
  (globalThis as any).fetch = jest.fn(async (input: any) => {
    const request = input instanceof Request ? input : new Request(input);
    const url = new URL(request.url);
    const path = url.pathname.replace('/api/mobile/v1', '');
    urls.push(path + decodeURIComponent(url.search));
    const answer = server(path, url.searchParams);
    if (!answer) {
      throw new TypeError('Network request failed');
    }
    return new Response(JSON.stringify(answer[1]), {
      status: answer[0],
      headers: {'Content-Type': 'application/json'},
    });
  });
});

const settle = (ms = 60) =>
  ReactTestRenderer.act(async () => {
    await new Promise<void>(resolve => setTimeout(() => resolve(), ms));
  });

/** 45 PIN rows the fake server pages and searches, like the real one. */
const PINS = Array.from({length: 45}, (_, i) => ({id: i + 1, pin_code: String(500001 + i), locality: `Place ${i + 1}`}));

const pinServer = (path: string, query: URLSearchParams): [number, any] | undefined => {
  if (path !== '/masters/geo/pins') {
    return undefined;
  }
  const search = query.get('search') || '';
  const perPage = Number(query.get('per_page') || 20);
  const page = Number(query.get('page') || 1);
  const matches = PINS.filter(pin => pin.pin_code.startsWith(search));
  const lastPage = Math.max(1, Math.ceil(matches.length / perPage));
  return [200, {
    success: true,
    message: 'Loaded.',
    data: matches.slice((page - 1) * perPage, page * perPage),
    meta: {page, per_page: perPage, total: matches.length, last_page: lastPage, has_more: page < lastPage},
  }];
};

describe('listQuery', () => {
  test('builds the standard parameters and leaves out what is empty', () => {
    expect(listQuery({
      page: 2,
      per_page: 20,
      search: '  apollo ',
      sort: '-updated_at',
      filter: {stage: 'neg', state: '', owner: null, active: true, mine: false, zone: undefined, year: 2026},
    })).toEqual({
      page: 2,
      per_page: 20,
      search: 'apollo',
      sort: '-updated_at',
      'filter[stage]': 'neg',
      'filter[active]': 1,
      'filter[mine]': 0,
      'filter[year]': 2026,
    });
    expect(listQuery()).toEqual({});
    expect(listQuery({search: '   '})).toEqual({});
  });
});

describe('a paged list', () => {
  function mountList(initialSearch = '') {
    const store = createAppStore(SIGNED_IN);
    let list!: PagedList<{id: number; pin_code: string}>;
    let setSearch!: (text: string) => void;
    function Probe() {
      const [search, set] = React.useState(initialSearch);
      setSearch = set;
      list = usePagedList(useGeoPinsInfiniteQuery, {search, per_page: 20}) as any;
      return null;
    }
    let tree!: ReactTestRenderer.ReactTestRenderer;
    return {
      store,
      get list() {
        return list;
      },
      search: (text: string) => ReactTestRenderer.act(async () => setSearch(text)),
      mount: () =>
        ReactTestRenderer.act(async () => {
          tree = ReactTestRenderer.create(
            <Provider store={store}>
              <Probe />
            </Provider>,
          );
        }),
      unmount: () => ReactTestRenderer.act(async () => tree.unmount()),
    };
  }

  test('loads page 1, then more pages on demand, and stops at the end', async () => {
    server = pinServer;
    const probe = mountList();
    await probe.mount();
    expect(probe.list.isLoading).toBe(true);
    await settle();

    expect(probe.list.rows).toHaveLength(20);
    expect(probe.list.total).toBe(45);
    expect(probe.list.hasMore).toBe(true);
    expect(probe.list.isLoading).toBe(false);

    await ReactTestRenderer.act(async () => probe.list.loadMore());
    await settle();
    expect(probe.list.rows).toHaveLength(40);

    await ReactTestRenderer.act(async () => probe.list.loadMore());
    await settle();
    expect(probe.list.rows).toHaveLength(45);
    expect(probe.list.hasMore).toBe(false);
    // Every row once, in order.
    expect(probe.list.rows.map(row => row.id)).toEqual(PINS.map(pin => pin.id));

    // At the end, asking again does nothing.
    const before = urls.length;
    await ReactTestRenderer.act(async () => probe.list.loadMore());
    await settle();
    expect(urls.length).toBe(before);

    expect(urls).toEqual([
      '/masters/geo/pins?page=1&per_page=20',
      '/masters/geo/pins?page=2&per_page=20',
      '/masters/geo/pins?page=3&per_page=20',
    ]);
    await probe.unmount();
  });

  test('a search is sent to the server and starts again from page 1', async () => {
    server = pinServer;
    const probe = mountList();
    await probe.mount();
    await settle();
    await ReactTestRenderer.act(async () => probe.list.loadMore());
    await settle();
    expect(probe.list.rows).toHaveLength(40);

    // 500041..500045 are on the last page, which has not been loaded. The search still finds them.
    await probe.search('50004');
    await settle();
    expect(urls[urls.length - 1]).toBe('/masters/geo/pins?page=1&per_page=20&search=50004');
    expect(probe.list.rows.map(row => row.pin_code)).toEqual(['500040', '500041', '500042', '500043', '500044', '500045']);
    expect(probe.list.total).toBe(6);
    expect(probe.list.hasMore).toBe(false);

    // Going back to the earlier (empty) search shows its rows at once, from the cache.
    await probe.search('');
    expect(probe.list.rows).toHaveLength(40);
    await probe.unmount();
  });

  test('a failed load gives the error to the screen, and refresh tries again', async () => {
    server = () => [500, {success: false, message: 'Something went wrong. Please try again.', code: 'server_error'}];
    const probe = mountList();
    await probe.mount();
    await settle();
    expect(probe.list.rows).toHaveLength(0);
    expect(probe.list.error).toMatchObject({status: 500, code: 'server_error', message: 'Something went wrong. Please try again.'});

    server = pinServer;
    await ReactTestRenderer.act(async () => probe.list.refresh());
    await settle();
    expect(probe.list.error).toBeUndefined();
    expect(probe.list.rows).toHaveLength(20);
    expect(probe.list.isRefreshing).toBe(false);
    await probe.unmount();
  });
});

describe('picker lists', () => {
  const DROPDOWNS = {
    success: true,
    message: 'Dropdowns loaded.',
    data: {
      version: 'v1',
      lists: [
        {code: 'bt', title: 'Business type', group: 'Business details', is_upper_case: false, has_colour: false, values: [{id: 1, name: 'Clinic', colour: null}, {id: 2, name: 'Hospital', colour: null}]},
        {code: 'rk', title: 'Account risk profile', group: 'Relationship', is_upper_case: false, has_colour: true, values: [{id: 3, name: 'High', colour: '#B3261E'}]},
      ],
    },
  };

  test('all dropdowns come in one request and are shared by every picker', async () => {
    server = path => (path === '/masters/dropdowns' ? [200, DROPDOWNS] : undefined);
    const store = createAppStore(SIGNED_IN);
    const seen: Record<string, string[]> = {};
    function Picker({code}: {code: string}) {
      const {values} = useDropdown(code);
      seen[code] = values.map(value => value.name);
      return null;
    }
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(
        <Provider store={store}>
          <Picker code="bt" />
          <Picker code="rk" />
          <Picker code="zz" />
        </Provider>,
      );
    });
    await settle();

    expect(seen).toEqual({bt: ['Clinic', 'Hospital'], rk: ['High'], zz: []});
    expect(urls).toEqual(['/masters/dropdowns']);
    await ReactTestRenderer.act(async () => tree.unmount());
  });

  test('geography lists send their filter and ask for the whole list', async () => {
    server = path =>
      path === '/masters/geo/regions'
        ? [200, {success: true, message: 'Loaded.', data: [{code: 'TG-HYD', name: 'Hyderabad', state_code: 'TG', zone: 'South', has_lab: true}], meta: {page: 1, per_page: 500, total: 1, last_page: 1, has_more: false}}]
        : undefined;
    const store = createAppStore(SIGNED_IN);

    const regions = await store.dispatch(mastersApi.endpoints.geoRegions.initiate({filter: {state: 'TG'}})).unwrap();
    expect(regions).toEqual([{code: 'TG-HYD', name: 'Hyderabad', state_code: 'TG', zone: 'South', has_lab: true}]);
    expect(urls).toEqual(['/masters/geo/regions?per_page=500&filter[state]=TG']);

    // The same question again is answered from the cache.
    await store.dispatch(mastersApi.endpoints.geoRegions.initiate({filter: {state: 'TG'}})).unwrap();
    expect(urls).toHaveLength(1);
  });
});

describe('useDebounced', () => {
  test('waits for typing to stop', async () => {
    const seen: string[] = [];
    let setText!: (text: string) => void;
    function Probe() {
      const [text, set] = React.useState('');
      setText = set;
      const settled = useDebounced(text, 80);
      if (seen[seen.length - 1] !== settled) {
        seen.push(settled);
      }
      return null;
    }
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(<Probe />);
    });
    for (const text of ['a', 'ap', 'apo', 'apollo']) {
      await ReactTestRenderer.act(async () => setText(text));
      await settle(20);
    }
    await settle(150);
    // Only the first and the final text were ever used.
    expect(seen).toEqual(['', 'apollo']);
    await ReactTestRenderer.act(async () => tree.unmount());
  });
});
