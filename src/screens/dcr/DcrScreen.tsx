import React, {useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {
  AppText,
  Button,
  Card,
  EmptyState,
  Grid,
  Icon,
  Kpi,
  Screen,
  SearchBar,
  Segmented,
  Skeleton,
} from '../../components/ui';
import {
  dcrApi,
  useDcrClientsInfiniteQuery,
  useDcrReportsInfiniteQuery,
} from '../../features/dcr/dcrApi';
import type {DcrClient, DcrReport, DcrStats} from '../../features/dcr/dcrApi';
import {useDebounced} from '../../hooks/useDebounced';
import {usePagedList} from '../../hooks/usePagedList';
import {selectIsManagement} from '../../features/auth/authSlice';
import {useAppDispatch, useAppSelector} from '../../store/hooks';
import {colors, ms, s, vs} from '../../theme';
import {todayISO} from '../../utils/dates';
import VisitsScreen from '../field/VisitsScreen';
import {CreateDcrSheet} from './CreateDcrSheet';
import {DcrDetailSheet} from './DcrDetailSheet';
import {DcrCards, DcrClients, DcrGrid} from './DcrReportViews';

const TABS: [string, string][] = [
  ['v', "Today's visits"],
  ['r', 'Reports'],
];

const RANGES: [string, string][] = [
  ['7', 'Last 7 days'],
  ['m', 'This month'],
  ['', 'Reset'],
];
const PAGE_SIZE = 20;
const NO_STATS: DcrStats = {reports: 0, employees: 0, calls: 0, busiest: 0, look: 0, checkins: 0, photos: 0, duplicates: 0};

/** YYYY-MM-DD `days` days before a date. */
const daysBefore = (date: string, days: number): string => {
  const [y, m, d] = date.split('-').map(Number);
  const moved = new Date(Date.UTC(y, m - 1, d - days));
  return moved.toISOString().slice(0, 10);
};

/**
 * My Daily Call Reports: today's visits plus the report history.
 * "Create DCR" adds the day's calls (as the previous app did); each call is then checked in
 * to from Today's visits. The history is read from the server, with its search and filters run there.
 */
export default function DcrScreen() {
  const navigation = useNavigation<any>();
  const dispatch = useAppDispatch();

  const [tab, setTab] = useState('v');
  const [view, setView] = useState('a');
  const [query, setQuery] = useState('');
  const [range, setRange] = useState('');
  const [lookOnly, setLookOnly] = useState(false);
  const [openReport, setOpenReport] = useState<DcrReport | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [creating, setCreating] = useState(false);
  const isAdmin = useAppSelector(selectIsManagement);

  const today = todayISO();
  const search = useDebounced(query.trim(), 400);
  const args = {
    per_page: PAGE_SIZE,
    search,
    filter: {
      from: range === '7' ? daysBefore(today, 6) : range === 'm' ? today.slice(0, 8) + '01' : undefined,
      to: range ? today : undefined,
      look: lookOnly ? 1 : undefined,
    },
  };
  const onReports = tab === 'r';
  const list = usePagedList<DcrReport>(useDcrReportsInfiniteQuery as any, args, {skip: !onReports});
  const clients = usePagedList<DcrClient>(useDcrClientsInfiniteQuery as any, args, {skip: !onReports || view !== 'c'});

  const shown = list.rows;
  const stats = (list.stats as DcrStats | undefined) || NO_STATS;
  const paged = view === 'c' ? clients : list;
  const left = Math.max(0, paged.total - paged.rows.length);

  // Pull to refresh fetches everything on the screen again: the day, the history and the tiles.
  const refresh = () => {
    setRefreshing(true);
    dispatch(dcrApi.util.invalidateTags(['Dcr']));
    setTimeout(() => setRefreshing(false), 700);
  };

  return (
    <Screen
      title="My Daily Call Reports"
      subtitle={onReports ? `${stats.reports.toLocaleString('en-IN')} reports` : 'Check in, check out and report each visit'}
      back
      // Real data from the server, so no "SAMPLE DATA" marker.
      sample={false}
      onRefresh={refresh}
      refreshing={refreshing}
      onBack={() => navigation.goBack()}
      right={
        <Pressable onPress={() => setCreating(true)} accessibilityLabel="Create DCR">
          <View style={styles.newBtn}>
            <Icon name="add" size={18} color={colors.goldInk} />
            <AppText sm bold color={colors.goldInk}>
              Create DCR
            </AppText>
          </View>
        </Pressable>
      }>
      <View style={styles.tabs}>
        {TABS.map(([key, label]) => (
          <Pressable
            key={key}
            onPress={() => setTab(key)}
            accessibilityLabel={label}
            style={[
              styles.tab,
              {backgroundColor: tab === key ? colors.white : 'transparent'},
            ]}>
            <AppText sm bold color={colors.goldInk}>
              {label}
            </AppText>
          </Pressable>
        ))}
      </View>

      {tab === 'v' ? (
        <VisitsScreen />
      ) : (
        <>
          <Grid>
            <Kpi
              label="Reports"
              value={list.isLoading ? '…' : String(stats.reports)}
              sub={stats.employees + ' employees'}
              tint={0}
            />
            <Kpi
              label="Calls made"
              value={String(stats.calls)}
              sub={stats.reports ? 'busiest: ' + stats.busiest + ' in a day' : ''}
              tint={2}
            />
            <Kpi
              label="Avg calls / report"
              value={stats.reports ? (stats.calls / stats.reports).toFixed(1) : '0'}
              sub="target 8 a day"
              tint={1}
            />
            <Kpi
              label="Needs a look"
              value={String(stats.look)}
              sub="repeat visits or blank calls"
              tint={3}
            />
          </Grid>

          {stats.look > 0 && (
            <Pressable onPress={() => setLookOnly(!lookOnly)} accessibilityLabel="Needs a look">
              <Card tint={1} style={styles.lookCard}>
                <AppText bold color={colors.warn}>
                  {`NEEDS A LOOK · ${stats.look}`}
                </AppText>
                <AppText sm muted>
                  {lookOnly
                    ? 'Showing only these. Tap to clear.'
                    : 'Repeat visits or blank calls. Tap to show only these.'}
                </AppText>
              </Card>
            </Pressable>
          )}

          <Segmented
            value={view}
            onChange={setView}
            options={[
              {key: 'a', label: 'Cards'},
              {key: 'g', label: 'Grid'},
              {key: 'c', label: 'Clients'},
            ]}
          />
          <SearchBar
            value={query}
            onChangeText={setQuery}
            placeholder="Search employee or place…"
          />
          <View style={styles.ranges}>
            {RANGES.map(([key, label]) => {
              const on = range === key && !!key;
              return (
                <Pressable
                  key={label}
                  onPress={() => {
                    setRange(key);
                    // "Reset" also clears the search and the needs-a-look filter.
                    if (!key) {
                      setQuery('');
                      setLookOnly(false);
                    }
                  }}
                  style={[
                    styles.range,
                    {backgroundColor: on ? colors.green : colors.white},
                  ]}>
                  <AppText sm bold color={on ? colors.white : colors.ink}>
                    {label}
                  </AppText>
                </Pressable>
              );
            })}
          </View>

          {paged.isLoading ? (
            <Skeleton kind={view === 'c' ? 'rows' : 'cards'} />
          ) : paged.error && !paged.rows.length ? (
            <EmptyState text={paged.error.message} />
          ) : !paged.rows.length ? (
            <EmptyState text="No reports match. Try changing the search or the dates." />
          ) : view === 'a' ? (
            <DcrCards reports={shown} onOpen={setOpenReport} />
          ) : view === 'g' ? (
            <DcrGrid reports={shown} onOpen={setOpenReport} />
          ) : (
            <DcrClients clients={clients.rows} />
          )}

          {left > 0 && (
            <View style={styles.more}>
              <Button
                variant="outline"
                title={paged.isLoadingMore ? 'Loading…' : `Show more (${left.toLocaleString('en-IN')} left)`}
                disabled={paged.isLoadingMore}
                onPress={paged.loadMore}
              />
            </View>
          )}

          <AppText sm muted style={styles.count}>
            {view === 'c'
              ? `Showing ${clients.rows.length} of ${clients.total} places visited.`
              : `Showing ${shown.length} of ${list.total} reports.`}
          </AppText>
        </>
      )}

      <DcrDetailSheet report={openReport} onClose={() => setOpenReport(null)} />
      <CreateDcrSheet visible={creating} onClose={() => setCreating(false)} anyDate={isAdmin} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  newBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.gold,
    paddingHorizontal: s(12),
    height: vs(36),
    borderRadius: ms(12),
    gap: ms(4),
  },
  tabs: {
    flexDirection: 'row',
    backgroundColor: colors.gold,
    borderRadius: ms(14),
    padding: ms(4),
    marginBottom: vs(12),
  },
  tab: {
    flex: 1,
    height: vs(40),
    borderRadius: ms(10),
    alignItems: 'center',
    justifyContent: 'center',
  },
  lookCard: {padding: ms(12)},
  ranges: {flexDirection: 'row', gap: ms(6), marginBottom: vs(12)},
  range: {
    paddingHorizontal: s(12),
    height: vs(34),
    borderRadius: ms(10),
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.line,
  },
  count: {marginTop: vs(6)},
  loading: {paddingVertical: vs(40)},
  more: {flexDirection: 'row', marginTop: vs(6)},
});
