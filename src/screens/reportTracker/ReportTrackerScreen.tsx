import React, {useMemo, useRef, useState} from 'react';
import {FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {AppText, DateField, EmptyState, Icon, Pill, Screen, SearchBar, Segmented, SelectField} from '../../components/ui';
import {colors, ms, vs} from '../../theme';
import {dh, fdt, hm, isoOf, offOf, spanName, spanTxt, stats, within} from './rtat';
import type {Span} from './rtat';
import {VisitCard} from './TrackerParts';
import {CountLine, HoldRow, LONG_LIST, Tiles, TrackerWaiting, holdItems, styles as parts} from './TrackerParts';
import {clientRows, useTracker, withState} from './useTracker';

type View3 = 'cl' | 'dt' | 'hold';

/** The states a day's visits can be narrowed to (only those it has are offered). */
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
/** A day's visits, the ones needing action first. */
const RANK: Record<string, number> = {od: 0, due: 1, hold: 2, pend: 3, late: 4, rel: 5, ns: 6, cx: 7};

/**
 * Report Tracker (the website's page rtat): the clients' visits from the LIS — registered, due and released
 * today, on hold, overdue, and on time over 30 days. The From – To dates at the top (any days in the last 31) move
 * the whole page: the six counts become those days', By client their clients, and Visits lists their visits. A count opens its visits on their own screen; a client opens the client. Management sees every client
 * (and may pick a sales person); anyone else their own clients and their team's. Long lists draw as you scroll.
 */
export default function ReportTrackerScreen() {
  const navigation = useNavigation<any>();
  const {m, error, isLoading, isFetching, refetch} = useTracker();
  const [who, setWho] = useState('');
  const [view, setView] = useState<View3>('dt');
  const [q, setQ] = useState('');
  // From – To as YYYY-MM-DD; both empty is today (the website's page as it is).
  const [range, setRange] = useState({from: '', to: ''});
  const [state, setState] = useState('');
  const listRef = useRef<FlatList<any>>(null);
  const query = q.trim().toLowerCase();

  const data = useMemo(() => {
    if (!m) {
      return null;
    }
    const c = m.clock;
    const fromOff = range.from ? offOf(c, range.from) : 0;
    const toOff = range.to ? offOf(c, range.to) : 0;
    // Today alone is the website's page as it is; any other days are their counts.
    const d: Span | null = fromOff === 0 && toOff === 0 ? null : {from: Math.min(fromOff, toOff), to: Math.max(fromOff, toOff)};
    const all = m.scope({who});
    const o = stats(c, all, d);
    const clients = clientRows(m, who, d);
    const records = withState(c, all)
      .filter(x => within(x.r.rg, d))
      .filter(x => !query || (x.r.pt + ' ' + x.r.id + ' ' + x.r.all + ' ' + m.cname(x.r.cl)).toLowerCase().includes(query));
    const count: Record<string, number> = {};
    records.forEach(x => (count[x.s.k] = (count[x.s.k] || 0) + 1));
    const options = STATES.filter(([k]) => count[k]).map(([k, label]) => ({key: k, label, count: count[k]}));
    const stateTabs = options.length > 1 ? [{key: '', label: 'All', count: records.length}, ...options] : [];
    let rows: any[];
    if (view === 'cl') {
      rows = clients.filter(x => !query || (x.cl.n + ' ' + x.cl.id + ' ' + m.sname(x.cl.o)).toLowerCase().includes(query));
    } else if (view === 'hold') {
      rows = holdItems(c, d == null ? all : all.filter(r => within(r.rg, d)), m.cname, query);
    } else {
      rows = records
        .filter(x => !state || x.s.k === state)
        .sort((a, b) => (RANK[a.s.k] ?? 9) - (RANK[b.s.k] ?? 9) || (a.r.sd ?? 99) - (b.r.sd ?? 99) || (a.r.sh ?? 0) - (b.r.sh ?? 0));
    }
    const dayCount = all.filter(r => within(r.rg, d)).length;
    return {o, all, clients, rows, d, stateTabs, dayCount};
  }, [m, who, view, query, range, state]);

  if (!m || !data) {
    return <TrackerWaiting title="Report Tracker" error={error} isLoading={isLoading} onRetry={refetch} onBack={() => navigation.goBack()} />;
  }

  const c = m.clock;
  const synced = m.synced
    ? (() => {
        const [d, h] = dh(c, m.synced as string);
        return 'LIS read ' + (d === 0 ? hm(h) : fdt(c, d, h));
      })()
    : 'LIS not read yet';
  const {d} = data;
  const today = isoOf(c, 0);
  const fromIso = range.from || today;
  const toIso = range.to || today;
  const dayName = d == null ? undefined : spanName(c, d);
  const open = (params: Record<string, unknown>) => navigation.navigate('ReportTrackerList', {who, ...params});
  const setDays = (from: string, to: string) => {
    // "To" before "From" is turned round.
    const [f, t] = from <= to ? [from, to] : [to, from];
    setRange(f === today && t === today ? {from: '', to: ''} : {from: f, to: t});
    setState('');
    setView('dt');
  };
  const QUICK: [string, number, number][] = [
    ['Today', 0, 0],
    ['Yesterday', -1, -1],
    ['Last 7 days', -6, 0],
    ['Last 15 days', -14, 0],
    ['Last 30 days', -30, 0],
  ];

  const header = (
    <>
      {m.sales.length > 1 && (
        <SelectField
          label="Sales person"
          value={who}
          options={[{label: 'All sales people', value: ''}, ...m.sales.map(([value, label]) => ({label, value}))]}
          onChange={setWho}
        />
      )}
      <View style={styles.range}>
        <View style={parts.flex}>
          <DateField label="From" value={fromIso} onChange={v => setDays(v, toIso)} min={isoOf(c, -30)} max={today} clearable={false} />
        </View>
        <View style={parts.flex}>
          <DateField label="To" value={toIso} onChange={v => setDays(fromIso, v)} min={isoOf(c, -30)} max={today} clearable={false} />
        </View>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.days} style={styles.daysWrap}>
        {QUICK.map(([label, f, t]) => {
          const on = fromIso === isoOf(c, f) && toIso === isoOf(c, t);
          return (
            <Pressable
              key={label}
              onPress={() => setDays(isoOf(c, f), isoOf(c, t))}
              accessibilityRole="button"
              accessibilityState={{selected: on}}
              style={[styles.day, on && styles.dayOn]}>
              <AppText sm bold color={on ? colors.white : colors.ink}>
                {label}
              </AppText>
            </Pressable>
          );
        })}
      </ScrollView>
      <View style={styles.clock}>
        <Icon name="time-outline" size={14} color={colors.mute} />
        <AppText sm muted style={parts.flex}>
          {`Clock ${hm(c.nowH)} · ${synced}`}
        </AppText>
      </View>
      <Tiles o={data.o} dayName={dayName} onOpen={key => open(d == null ? {key} : {key, day: d})} />
      <Segmented
        value={view}
        onChange={key => {
          setView(key);
          setQ('');
          setState('');
        }}
        options={[
          {key: 'dt', label: d == null ? 'Today’s visits' : 'Visits', count: data.dayCount},
          {key: 'cl', label: 'By client', count: data.clients.length},
          {key: 'hold', label: 'On hold', count: data.o.hold},
        ]}
      />
      <SearchBar
        value={q}
        onChangeText={setQ}
        placeholder={view === 'cl' ? 'Client name, code or sales person' : 'Client, patient, order or test'}
      />
      {view === 'dt' && (data.stateTabs.length > 0 || !!state) && (
        <Segmented value={state} onChange={setState} options={data.stateTabs.length ? data.stateTabs : [{key: '', label: 'All'}]} />
      )}
      {view === 'dt' && (
        <CountLine
          text={`${data.rows.length} visit${data.rows.length === 1 ? '' : 's'} registered ${d == null ? 'today' : 'on ' + dayName}${query || state ? ' · filtered' : ''} · needing action first`}
        />
      )}
      {view === 'cl' && (
        <CountLine
          text={`${data.rows.length} client${data.rows.length === 1 ? '' : 's'}${d == null ? '' : ' with visits on ' + dayName} · most overdue first`}
        />
      )}
    </>
  );

  const renderItem = ({item}: {item: any}) => {
    if (view === 'hold') {
      return <HoldRow c={c} item={item} cname={m.cname} />;
    }
    if (view === 'dt') {
      return <VisitCard c={c} r={item.r} st={item.s} client={m.cname(item.r.cl)} />;
    }
    const {cl, o: s} = item;
    return (
      <Pressable
        onPress={() => navigation.navigate('ReportTrackerClient', d == null ? {id: cl.id} : {id: cl.id, day: d})}
        accessibilityRole="button"
        accessibilityLabel={cl.n}
        style={({pressed}) => [parts.card, pressed && parts.pressed]}>
        <View style={parts.rowTop}>
          <View style={parts.flex}>
            <AppText bold numberOfLines={1}>
              {cl.n}
            </AppText>
            <AppText sm muted numberOfLines={1}>
              {`${cl.id} · ${cl.ty} · ${cl.ter} · ${m.sname(cl.o)}`}
            </AppText>
          </View>
          {s.od > 0 && <Pill label={s.od + ' OVERDUE'} tone="bad" />}
          <Icon name="chevron-forward" size={16} color={colors.mute} />
        </View>
        <View style={styles.counts}>
          {(
            [
              ['Registered', s.sched, colors.ink],
              ['Due', s.dlv, colors.ink],
              ['Released', s.rel, colors.ok],
              ['Still', s.pendT, s.pendT ? colors.warn : colors.ink],
              ['On hold', s.hold, s.hold ? colors.blue : colors.ink],
            ] as [string, number, string][]
          ).map(([label, value, tone]) => (
            <View key={label} style={styles.countBox}>
              <AppText bold color={tone}>
                {String(value)}
              </AppText>
              <AppText sm muted numberOfLines={1}>
                {label}
              </AppText>
            </View>
          ))}
        </View>
        <AppText sm muted>
          {[
            s.relLate ? s.relLate + ' released late ' + (d == null ? 'today' : 'that day') : '',
            s.hold ? 'longest hold ' + spanTxt(s.holdMax) : '',
            s.od ? 'oldest overdue ' + spanTxt(s.oldest) : '',
            'on time ' + (s.pct == null ? '—' : s.pct + '%'),
          ]
            .filter(Boolean)
            .join(' · ')}
        </AppText>
      </Pressable>
    );
  };

  return (
    <Screen title="Report Tracker" subtitle="Clients’ reports from the LIS" back onBack={() => navigation.goBack()} sample={false} scroll={false}>
      <FlatList
        ref={listRef}
        {...LONG_LIST}
        data={data.rows}
        keyExtractor={(x: any) => (view === 'cl' ? x.cl.id : view === 'dt' ? x.r.cl + x.r.id : x.key)}
        contentContainerStyle={parts.list}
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
        ListHeaderComponent={header}
        ListEmptyComponent={
          view === 'hold' ? undefined : (
            <EmptyState
              text={
                query || state
                  ? 'Nothing matches.'
                  : view === 'dt'
                  ? 'No visits registered ' + (d == null ? 'today.' : 'on ' + dayName + '.')
                  : d == null
                  ? 'No visits yet.'
                  : 'No client has visits on ' + dayName + '.'
              }
            />
          )
        }
        renderItem={renderItem}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  range: {flexDirection: 'row', gap: ms(10)},
  daysWrap: {marginBottom: vs(10), marginTop: -vs(4)},
  days: {gap: ms(8), paddingRight: ms(8)},
  day: {backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: ms(12), paddingHorizontal: ms(12), paddingVertical: vs(6)},
  dayOn: {backgroundColor: colors.green, borderColor: colors.green},
  clock: {flexDirection: 'row', alignItems: 'center', gap: ms(6), marginBottom: vs(10)},
  counts: {flexDirection: 'row', backgroundColor: colors.bg, borderRadius: ms(10), paddingVertical: vs(6), marginVertical: vs(6)},
  countBox: {flex: 1, alignItems: 'center'},
});
