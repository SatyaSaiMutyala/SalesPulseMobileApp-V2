import React, {useMemo, useState} from 'react';
import {FlatList, RefreshControl} from 'react-native';
import {useNavigation, useRoute} from '@react-navigation/native';
import {EmptyState, Screen, SearchBar, Segmented} from '../../components/ui';
import {colors} from '../../theme';
import {POP, POP_DAY, fd, popList, spanName} from './rtat';
import {CountLine, HoldRow, LONG_LIST, TrackerWaiting, VisitCard, holdItems, styles} from './TrackerParts';
import {useTracker} from './useTracker';

/** Narrow a long list to one state (only the states it has are offered). */
const STATES: [string, string][] = [
  ['od', 'Overdue'],
  ['due', 'Due today'],
  ['pend', 'In process'],
  ['hold', 'On hold'],
  ['late', 'Released late'],
  ['rel', 'On time'],
  ['ns', 'No sample'],
  ['cx', 'Cancelled'],
];

/**
 * The visits behind one count (route 'ReportTrackerList', params {key, client?, who?, day? (from–to)}): a tile, a client's
 * tile or a day's count. Its own screen, with search and a state filter, so a long list stays easy to go through.
 * "On hold" lists the tests on hold now and those resumed today, as the website's On hold view.
 */
export default function ReportTrackerListScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const {key = 'sched', client = null, who = '', day = null} = route.params || {};
  const {m, error, isLoading, isFetching, refetch} = useTracker();
  const [q, setQ] = useState('');
  const [state, setState] = useState('');
  const query = q.trim().toLowerCase();

  const {rows, tabs} = useMemo(() => {
    if (!m) {
      return {rows: [] as any[], tabs: []};
    }
    const scope = m.scope({client, who});
    if (key === 'hold') {
      return {rows: holdItems(m.clock, scope, m.cname, query) as any[], tabs: []};
    }
    const found = popList(m.clock, key, scope, day).filter(
      x => !query || (x.r.pt + ' ' + x.r.id + ' ' + x.r.all + ' ' + m.cname(x.r.cl)).toLowerCase().includes(query),
    );
    const count: Record<string, number> = {};
    found.forEach(x => (count[x.s.k] = (count[x.s.k] || 0) + 1));
    const options = STATES.filter(([k]) => count[k]).map(([k, label]) => ({key: k, label, count: count[k]}));
    return {
      rows: found.filter(x => !state || x.s.k === state) as any[],
      // Tabs only when there is more than one state to choose between.
      tabs: options.length > 1 ? [{key: '', label: 'All', count: found.length}, ...options] : [],
    };
  }, [m, key, client, who, day, state, query]);

  const title = (POP[key] || POP.sched)[0];
  // A tile of a picked day: "Registered · 3 Dec"; a day's count: "Released late · 3 Dec".
  const heading = (c: any) =>
    day == null ? title : (POP_DAY[key] || title) + ' · ' + (typeof day === 'number' ? fd(c, day) : spanName(c, day));
  if (!m) {
    return <TrackerWaiting title={title} error={error} isLoading={isLoading} onRetry={refetch} onBack={() => navigation.goBack()} />;
  }
  const c = m.clock;
  const where = client ? m.cname(client) : who ? 'Clients of ' + m.sname(who) : 'All clients';
  const hold = key === 'hold';
  const n = hold ? rows.filter(x => x.kind !== 'head').length : rows.length;

  return (
    <Screen
      title={heading(c)}
      subtitle={where}
      back
      onBack={() => navigation.goBack()}
      sample={false}
      scroll={false}>
      <FlatList
        {...LONG_LIST}
        data={rows}
        keyExtractor={(x: any) => (hold ? x.key : x.r.cl + x.r.id)}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={isFetching && !isLoading} onRefresh={() => { refetch(); }} tintColor={colors.green} colors={[colors.green]} />}
        ListHeaderComponent={
          <>
            <SearchBar value={q} onChangeText={setQ} placeholder={client ? 'Patient, order or test' : 'Patient, order, test or client'} />
            {(tabs.length > 0 || !!state) && <Segmented value={state} onChange={setState} options={tabs.length ? tabs : [{key: '', label: 'All'}]} />}
            <CountLine text={`${n} ${hold ? 'test' : 'visit'}${n === 1 ? '' : 's'}${query || state ? ' match' + (n === 1 ? 'es' : '') : ''} · newest first`} />
          </>
        }
        ListEmptyComponent={<EmptyState text={query || state ? 'Nothing matches.' : 'No visits.'} />}
        renderItem={({item}: {item: any}) =>
          hold ? <HoldRow c={c} item={item} cname={m.cname} /> : <VisitCard c={c} r={item.r} st={item.s} client={client ? undefined : m.cname(item.r.cl)} />
        }
      />
    </Screen>
  );
}
