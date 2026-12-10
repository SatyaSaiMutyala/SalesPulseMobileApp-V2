import React, {useMemo, useState} from 'react';
import {FlatList, RefreshControl, View} from 'react-native';
import {useNavigation, useRoute} from '@react-navigation/native';
import {AppText, Card, EmptyState, Screen, SearchBar, Segmented} from '../../components/ui';
import {colors} from '../../theme';
import {spanName, stats, within} from './rtat';
import type {Span} from './rtat';
import {CountLine, HoldRow, LONG_LIST, Tiles, TrackerWaiting, VisitCard, holdItems, styles} from './TrackerParts';
import {useTracker, withState} from './useTracker';

const EMPTY: Record<string, string> = {
  today: 'No visits registered today.',
  od: 'No overdue visits from earlier days.',
  late: 'No late releases in the last 15 days.',
  all: 'No visits registered in the last 15 days.',
};
const rank = (k: string) => (k === 'od' ? 0 : k === 'due' ? 1 : k === 'ns' ? 3 : 2);

/**
 * One client in the Report Tracker (route 'ReportTrackerClient', params {id}): its six counts (a tap opens the
 * visits behind one) and its visits by tab — Today / On hold / Overdue / Released late / All · 15 days — as the
 * website's client view.
 */
export default function ReportTrackerClientScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const id: string = route.params?.id || '';
  // The days picked on the tracker (from–to offsets, -1 yesterday); none is today.
  const day: Span | null = route.params?.day ?? null;
  const {m, error, isLoading, isFetching, refetch} = useTracker();
  const [tab, setTab] = useState('today');
  const [q, setQ] = useState('');
  const query = q.trim().toLowerCase();

  const view = useMemo(() => {
    if (!m) {
      return null;
    }
    const c = m.clock;
    const scope = m.byClient.get(id) || [];
    const S = withState(c, scope);
    const T: Record<string, [string, typeof S]> = {
      today: [spanName(c, day), S.filter(x => within(x.r.rg, day))],
      hold: ['On hold', S.filter(x => x.r.hl && x.r.hl.length)],
      od: ['Overdue', S.filter(x => x.s.k === 'od' && x.r.rg < 0)],
      late: ['Released late', S.filter(x => x.s.k === 'late' && x.r.rg < 0)],
      all: ['All · 15 days', S.filter(x => x.r.rg >= -14)],
    };
    const list =
      tab === 'hold'
        ? holdItems(c, scope, m.cname, query)
        : (T[tab] || T.today)[1]
            .filter(x => !query || (x.r.pt + ' ' + x.r.id + ' ' + x.r.all).toLowerCase().includes(query))
            .sort((a, b) =>
              tab === 'od'
                ? a.r.rg - b.r.rg || a.r.sd - b.r.sd || a.r.sh - b.r.sh
                : tab === 'late'
                ? b.r.rg - a.r.rg || b.s.late - a.s.late
                : tab === 'today'
                ? rank(a.s.k) - rank(b.s.k) || (a.r.sd ?? 99) - (b.r.sd ?? 99)
                : b.r.rg - a.r.rg,
            );
    return {o: stats(c, scope, day), T, list: list as any[]};
  }, [m, id, day, tab, query]);

  const current = m?.clients.find(x => x.id === id);
  if (!m || !view) {
    return <TrackerWaiting title="Client" error={error} isLoading={isLoading} onRetry={refetch} onBack={() => navigation.goBack()} />;
  }
  const c = m.clock;
  const hold = tab === 'hold';
  const n = hold ? view.list.filter(x => x.kind !== 'head').length : view.list.length;

  return (
    <Screen title={current?.n || id} subtitle={id} back onBack={() => navigation.goBack()} sample={false} scroll={false}>
      <FlatList
        {...LONG_LIST}
        data={view.list}
        keyExtractor={(x: any) => (hold ? x.key : x.r.cl + x.r.id)}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl
            refreshing={isFetching && !isLoading}
            onRefresh={() => {
              refetch();
            }}
            tintColor={colors.green}
            colors={[colors.green]}
          />
        }
        ListHeaderComponent={
          <>
            {current && (
              <Card>
                <AppText bold>{current.n}</AppText>
                <AppText sm muted>
                  {`${current.ty} · ${current.ter} · ${m.sname(current.o)}`}
                </AppText>
              </Card>
            )}
            <Tiles
              o={view.o}
              dayName={day == null ? undefined : spanName(c, day)}
              onOpen={key => navigation.navigate('ReportTrackerList', day == null ? {key, client: id} : {key, client: id, day})}
            />
            <Segmented
              value={tab}
              onChange={setTab}
              options={Object.keys(view.T).map(key => ({key, label: view.T[key][0], count: view.T[key][1].length}))}
            />
            <SearchBar value={q} onChangeText={setQ} placeholder="Patient, order or test" />
            <View>
              <CountLine text={`${n} ${hold ? 'test' : 'visit'}${n === 1 ? '' : 's'}${query ? ' match' + (n === 1 ? 'es' : '') : ''}`} />
            </View>
          </>
        }
        ListEmptyComponent={
          <EmptyState text={query ? 'Nothing matches.' : tab === 'today' && day != null ? 'No visits registered on ' + spanName(c, day) + '.' : EMPTY[tab] || 'No visits.'} />
        }
        renderItem={({item}: {item: any}) => (hold ? <HoldRow c={c} item={item} cname={m.cname} /> : <VisitCard c={c} r={item.r} st={item.s} />)}
      />
    </Screen>
  );
}
