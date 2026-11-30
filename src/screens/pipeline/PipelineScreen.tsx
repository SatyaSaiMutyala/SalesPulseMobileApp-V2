import React, {useState} from 'react';
import {Pressable, ScrollView, Share, StyleSheet, View} from 'react-native';
import {useNavigation, useRoute} from '@react-navigation/native';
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
  useLeadAttentionQuery,
  useLeadOptionsQuery,
  useLeadsInfiniteQuery,
} from '../../features/leads/leadsApi';
import type {Lead, LeadStats} from '../../features/leads/types';
import {useDebounced} from '../../hooks/useDebounced';
import {usePagedList} from '../../hooks/usePagedList';
import {colors, ms, s, vs} from '../../theme';
import {LeadCard} from './LeadCard';
import {NewLeadSheet} from './NewLeadSheet';
import {PipelineFilterSheet, PipelineFilters} from './PipelineFilterSheet';
import {ACCOUNT_STAGES, CLOSE_DATE_STAGES, ST, shortINR} from './pipelineHelpers';

export {ST, TODAY, health} from './pipelineHelpers';

/** [key, label, what the server is asked to sort by] */
const SORTS: [string, string, string][] = [
  ['', 'Default', ''],
  ['n', 'Name', 'name'],
  ['v', 'Value', '-value'],
  ['c', 'Close date', 'close'],
  // Oldest in the stage first = most days in the stage.
  ['a', 'Days in stage', 'since'],
];

const DORMANT_OPTIONS = [30, 45, 60, 90];
const PAGE_SIZE = 20;
const NO_STATS: LeadStats = {total: 0, valued: 0, value: 0, weighted: 0, stalled: 0, close_passed: 0, ready: null};

/** One column of the board: the first six leads of a stage. */
function BoardColumn({
  stage,
  label,
  corp,
  onOpen,
}: {
  stage: string;
  label: string;
  corp?: boolean;
  onOpen: (id: string) => void;
}) {
  const list = usePagedList<Lead>(useLeadsInfiniteQuery as any, {
    per_page: 6,
    filter: {stage, corp: corp || undefined},
  });
  return (
    <View style={styles.column}>
      <AppText bold style={styles.columnHead}>
        {label}{' '}
        <AppText sm muted>
          {list.isLoading ? '…' : list.total}
        </AppText>
      </AppText>
      {list.rows.slice(0, 6).map(lead => (
        <Card key={lead.id} onPress={() => onOpen(lead.id)} style={styles.boardCard}>
          <AppText bold sm>
            {lead.n}
          </AppText>
          <AppText sm muted>
            {lead.o}
          </AppText>
          <AppText sm>{shortINR(lead.val) || '—'}</AppText>
        </Card>
      ))}
    </View>
  );
}

/**
 * Pipeline list, one stage at a time. Also serves the Accounts list (opens on
 * "My Accounts") and, with `corp`, the corporate pipeline and accounts.
 */
export function PipelineScreen({corp}: {corp?: boolean}) {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const blankFilters: PipelineFilters = {ft: corp ? 'Corporate' : '', fs: '', fo: '', fh: ''};
  const [stage, setStage] = useState<string>(
    (route.params && route.params.st) ||
      (route.name === 'AccountsList' || route.name === 'CorpAccounts' ? 'acc' : 'opp'),
  );
  const [view, setView] = useState('list');
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<PipelineFilters>(blankFilters);
  const [sort, setSort] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [newLeadOpen, setNewLeadOpen] = useState(false);
  const [dormantAfter, setDormantAfter] = useState(45);

  // The server is asked once typing pauses; it searches every lead, not only the ones loaded.
  const search = useDebounced(query.trim(), 400);
  const list = usePagedList<Lead>(useLeadsInfiniteQuery as any, {
    per_page: PAGE_SIZE,
    search,
    sort: SORTS.find(entry => entry[0] === sort)![2] || undefined,
    filter: {
      stage,
      type: corp ? undefined : filters.ft || undefined,
      state: filters.fs || undefined,
      owner: filters.fo || undefined,
      health: filters.fh || undefined,
      corp: corp || undefined,
      dormant_days: filters.fh === 'quiet' ? dormantAfter : undefined,
    },
  });
  const {data: attentionData} = useLeadAttentionQuery({corp: corp || undefined, dormant_days: dormantAfter});
  const {data: options} = useLeadOptionsQuery();

  const rows = list.rows;
  const counts = list.counts || {};
  const stats = (list.stats as LeadStats | undefined) || NO_STATS;
  // "Needs attention" counts run over every stage, not just the one on screen.
  const attention = {
    st: attentionData?.stalled || 0,
    nd: attentionData?.next_action_overdue || 0,
    sm: attentionData?.first_sample_overdue || 0,
    rv: attentionData?.review_due || 0,
    qu: attentionData?.quiet || 0,
  };
  const left = Math.max(0, list.total - rows.length);

  const accountStage = ACCOUNT_STAGES.includes(stage);
  const activeFilters = [query, filters.fs, filters.fo, filters.fh, corp ? '' : filters.ft].filter(Boolean).length;

  const attentionChip = (label: string, count: number, flag: string) =>
    count ? (
      <Pressable key={flag} onPress={() => setFilters({...filters, fh: flag})} style={styles.attentionChip}>
        <AppText sm bold color={colors.warn}>
          {label.replace('#', String(count))}
        </AppText>
      </Pressable>
    ) : null;

  const openLead = (id: string) => navigation.navigate('Lead', {id});

  return (
    <Screen
      title={
        route.name === 'CorpAccounts'
          ? 'Corporate Accounts'
          : corp
          ? 'Corporate Pipeline'
          : route.name === 'AccountsList'
          ? 'Accounts'
          : 'Customer Pipeline'
      }
      subtitle={`${ST.find(entry => entry[0] === stage)![1]} · ${(counts[stage] ?? 0).toLocaleString(
        'en-IN',
      )} in total`}
      back
      // Real data from the server, so no "SAMPLE DATA" marker.
      sample={false}
      // Pull down to fetch the list again.
      onRefresh={list.refresh}
      refreshing={list.isRefreshing}
      onBack={() => navigation.goBack()}
      right={
        <Pressable onPress={() => setNewLeadOpen(true)} hitSlop={8} accessibilityLabel="New lead">
          <View style={styles.newLead}>
            <Icon name="add" size={18} color={colors.goldInk} />
            <AppText sm bold color={colors.goldInk}>
              New lead
            </AppText>
          </View>
        </Pressable>
      }>
      <Segmented
        value={stage}
        onChange={setStage}
        // Counts follow the search and filters, so each tab shows what it will list.
        options={ST.map(([key, label]) => ({key, label, count: counts[key] ?? 0}))}
      />

      <Card tint={1} style={styles.attention}>
        <AppText mono sm muted bold>
          NEEDS ATTENTION
        </AppText>
        <View style={styles.attentionRow}>
          {attentionChip('⚠ # stalled', attention.st, 'stalled')}
          {attentionChip('⏰ # next actions overdue', attention.nd, 'nd')}
          {attentionChip('🧪 # first samples overdue', attention.sm, 'sm')}
          {attentionChip('📋 # reviews due', attention.rv, 'rv')}
          {attentionChip('💤 # quiet accounts', attention.qu, 'quiet')}
          {!attention.st && !attention.nd && !attention.sm && !attention.rv && !attention.qu && (
            <AppText sm muted>
              Nothing needs attention.
            </AppText>
          )}
        </View>
        <View style={styles.dormantRow}>
          <AppText sm muted>
            Dormant after
          </AppText>
          {DORMANT_OPTIONS.map(days => {
            const on = dormantAfter === days;
            return (
              <Pressable
                key={days}
                onPress={() => setDormantAfter(days)}
                style={[styles.dormantChip, on && styles.chipOn]}>
                <AppText sm bold color={on ? colors.white : colors.ink}>
                  {days}
                </AppText>
              </Pressable>
            );
          })}
          <AppText sm muted>
            days
          </AppText>
        </View>
      </Card>

      <Grid>
        <Kpi
          label="In this stage"
          value={list.isLoading ? '…' : stats.total.toLocaleString('en-IN')}
          sub={activeFilters ? 'matching your filters' : `${rows.length} loaded`}
          tint={0}
        />
        <Kpi
          label="Value set"
          value={shortINR(stats.value) || '—'}
          sub={`${stats.valued} with value · weighted ${shortINR(Math.round(stats.weighted)) || '—'}`}
          tint={1}
        />
        <Kpi
          label="Ready for next stage"
          value={accountStage || stage === 'cli' || stats.ready === null ? '—' : String(stats.ready)}
          sub={accountStage ? 'no next stage' : stage === 'cli' ? 'moves when client signs' : 'meet every rule'}
          tint={2}
        />
        {!accountStage && <Kpi label="Stalled" value={String(stats.stalled)} sub="too long in stage" tint={3} />}
        {CLOSE_DATE_STAGES.includes(stage) && (
          <Kpi label="Close date passed" value={String(stats.close_passed)} sub="need a new date" tint={3} />
        )}
      </Grid>

      <SearchBar
        value={query}
        onChangeText={setQuery}
        placeholder="Search by name, contact, location or lead number"
      />

      <View style={styles.tools}>
        <Button
          small
          variant="outline"
          icon="options"
          title={activeFilters ? `Filters (${activeFilters})` : 'Filters'}
          onPress={() => setFiltersOpen(true)}
        />
        <Button
          small
          variant="outline"
          icon={view === 'list' ? 'grid' : 'list'}
          title={view === 'list' ? 'Board' : 'List'}
          onPress={() => setView(view === 'list' ? 'board' : 'list')}
        />
        <Button
          small
          variant="outline"
          icon="download"
          title="Export"
          onPress={() =>
            Share.share({
              message:
                'Business,Type,State,Owner,Value,Win%,Close\n' +
                rows.map(lead => [lead.n, lead.t, lead.s, lead.o, lead.val, lead.wp, lead.close].join(',')).join('\n'),
            })
          }
        />
      </View>

      <ScrollView bounces={false} overScrollMode="never"
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.sortScroll}
        contentContainerStyle={styles.sortRow}>
        <AppText sm muted style={styles.sortLabel}>
          Sort:
        </AppText>
        {SORTS.map(([key, label]) => {
          const on = sort === key;
          return (
            <Pressable key={key} onPress={() => setSort(key)} style={[styles.sortChip, on && styles.chipOn]}>
              <AppText sm bold color={on ? colors.white : colors.ink}>
                {label}
              </AppText>
            </Pressable>
          );
        })}
      </ScrollView>

      {view === 'list' ? (
        list.isLoading ? (
          <Skeleton kind="cards" />
        ) : list.error && !rows.length ? (
          <Card style={styles.failed}>
            <Icon name="cloud-offline-outline" size={30} color={colors.mute} />
            <AppText bold style={styles.failedText}>
              {list.error.message}
            </AppText>
            <View style={styles.retry}>
              <Button small variant="outline" icon="refresh" title="Try again" onPress={list.refresh} />
            </View>
          </Card>
        ) : rows.length ? (
          // Dimmed while a new search or filter is on its way.
          <View style={list.isSearching && styles.dimmed}>
            {rows.map(lead => (
              <LeadCard key={lead.id} lead={lead} onPress={() => openLead(lead.id)} />
            ))}
            {list.hasMore && (
              <View style={styles.more}>
                <Button
                  variant="outline"
                  title={list.isLoadingMore ? 'Loading…' : `Show more (${left.toLocaleString('en-IN')} left)`}
                  loading={list.isLoadingMore}
                  onPress={list.loadMore}
                />
              </View>
            )}
          </View>
        ) : (
          <EmptyState text={activeFilters ? 'No businesses match your filters.' : 'No businesses in this stage.'} />
        )
      ) : (
        <ScrollView bounces={false} overScrollMode="never" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.board}>
          {/* The board ignores the filters and shows the first six of each stage. */}
          {ST.map(([key, label]) => (
            <BoardColumn key={key} stage={key} label={label} corp={corp} onOpen={openLead} />
          ))}
        </ScrollView>
      )}

      <PipelineFilterSheet
        visible={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        corp={corp}
        options={options}
        filters={filters}
        onChange={setFilters}
        onReset={() => {
          setFilters(blankFilters);
          setQuery('');
        }}
      />
      <NewLeadSheet
        visible={newLeadOpen}
        onClose={() => setNewLeadOpen(false)}
        corp={corp}
        // The server's own message ("Lead LEAD-1234 created.") is shown by the sheet.
        onDone={openLead}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  loading: {paddingVertical: vs(40)},
  failed: {alignItems: 'center', padding: ms(24), gap: ms(6)},
  failedText: {textAlign: 'center'},
  // Button stretches with flex: 1, so it needs a row to size against.
  retry: {flexDirection: 'row', width: s(170), marginTop: vs(8)},
  dimmed: {opacity: 0.5},
  more: {flexDirection: 'row'},
  newLead: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.gold,
    paddingHorizontal: s(12),
    height: vs(36),
    borderRadius: ms(12),
    gap: ms(4),
  },
  attention: {padding: ms(12)},
  attentionRow: {flexDirection: 'row', flexWrap: 'wrap', gap: ms(8), marginTop: vs(8)},
  attentionChip: {
    backgroundColor: colors.goldSoft,
    borderWidth: 1,
    borderColor: '#EBC77C',
    borderRadius: 99,
    paddingHorizontal: s(12),
    height: vs(36),
    justifyContent: 'center',
  },
  dormantRow: {flexDirection: 'row', alignItems: 'center', gap: ms(8), marginTop: vs(10)},
  dormantChip: {
    paddingHorizontal: s(10),
    height: vs(30),
    borderRadius: ms(8),
    justifyContent: 'center',
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
  },
  chipOn: {backgroundColor: colors.green},
  tools: {flexDirection: 'row', gap: ms(8), marginBottom: vs(12)},
  sortScroll: {flexGrow: 0, marginBottom: vs(12)},
  sortRow: {gap: ms(6)},
  sortLabel: {alignSelf: 'center'},
  sortChip: {
    paddingHorizontal: s(12),
    height: vs(32),
    borderRadius: ms(10),
    justifyContent: 'center',
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
  },
  board: {gap: ms(10)},
  column: {width: s(230)},
  columnHead: {marginBottom: vs(6)},
  boardCard: {padding: ms(10), marginBottom: vs(8)},
});
