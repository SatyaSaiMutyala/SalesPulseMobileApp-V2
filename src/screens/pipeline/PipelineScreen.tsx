import React, {useMemo, useState} from 'react';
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
  useToast,
} from '../../components/ui';
import {pipelineCounts} from '../../data';
import {useAppStore} from '../../store/AppStore';
import {colors, ms, s, vs} from '../../theme';
import {LeadCard} from './LeadCard';
import {NewLeadSheet} from './NewLeadSheet';
import {PipelineFilterSheet, PipelineFilters} from './PipelineFilterSheet';
import {
  ACCOUNT_STAGES,
  CLOSE_DATE_STAGES,
  ST,
  STAGE_LIMITS,
  TODAY,
  daysInStage,
  health,
  isQuiet,
  nextActionOverdue,
  readyToMove,
  reviewDue,
  shortINR,
} from './pipelineHelpers';

export {ST, TODAY, health} from './pipelineHelpers';

const SORTS: [string, string][] = [
  ['', 'Default'],
  ['n', 'Name'],
  ['v', 'Value'],
  ['c', 'Close date'],
  ['a', 'Days in stage'],
];

const DORMANT_OPTIONS = [30, 45, 60, 90];
const PAGE_SIZE = 10;

/**
 * Pipeline list, one stage at a time. Also serves the Accounts list (opens on
 * "My Accounts") and, with `corp`, the corporate pipeline and accounts.
 */
export function PipelineScreen({corp}: {corp?: boolean}) {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const {pl} = useAppStore();
  const {toast} = useToast();

  const blankFilters: PipelineFilters = {ft: corp ? 'Corporate' : '', fs: '', fo: '', fh: ''};
  const [stage, setStage] = useState<string>(
    (route.params && route.params.st) ||
      (route.name === 'AccountsList' || route.name === 'CorpAccounts' ? 'acc' : 'opp'),
  );
  const [view, setView] = useState('list');
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<PipelineFilters>(blankFilters);
  const [sort, setSort] = useState('');
  const [pages, setPages] = useState(1);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [newLeadOpen, setNewLeadOpen] = useState(false);
  const [dormantAfter, setDormantAfter] = useState(45);

  const all = useMemo(() => pl.filter(lead => !corp || lead.t === 'Corporate'), [pl, corp]);

  const matchesHealth = (lead: any, flag: string): boolean =>
    flag === 'nd'
      ? nextActionOverdue(lead)
      : flag === 'rv'
      ? reviewDue(lead)
      : flag === 'quiet'
      ? isQuiet(lead, dormantAfter)
      : health(lead) === flag;

  const filtered = all.filter(
    lead =>
      lead.st === stage &&
      (!filters.ft || lead.t === filters.ft) &&
      (!filters.fs || lead.s === filters.fs) &&
      (!filters.fo || lead.o === filters.fo) &&
      (!filters.fh || matchesHealth(lead, filters.fh)) &&
      (!query || (lead.n + lead.c + lead.id + lead.city).toLowerCase().includes(query.toLowerCase())),
  );

  const rows = sort
    ? [...filtered].sort((a, b) =>
        sort === 'n'
          ? a.n.localeCompare(b.n)
          : sort === 'v'
          ? b.val - a.val
          : sort === 'c'
          ? (a.close || '9999').localeCompare(b.close || '9999')
          : daysInStage(b) - daysInStage(a),
      )
    : filtered;

  // "Needs attention" counts run over every stage, not just the one on screen.
  const attention = {st: 0, nd: 0, sm: 0, rv: 0, qu: 0};
  all.forEach(lead => {
    if (ACCOUNT_STAGES.includes(lead.st)) {
      if (isQuiet(lead, dormantAfter)) {
        attention.qu++;
      }
      if (reviewDue(lead)) {
        attention.rv++;
      }
      return;
    }
    if (health(lead) === 'stalled') {
      attention.st++;
    }
    if (nextActionOverdue(lead)) {
      attention.nd++;
    }
    if (lead.st === 'smp' && daysInStage(lead) >= STAGE_LIMITS.smp[1]) {
      attention.sm++;
    }
  });

  const valued = rows.filter(lead => lead.val);
  const totalValue = valued.reduce((sum, lead) => sum + lead.val, 0);
  const weightedValue = valued.reduce((sum, lead) => sum + (lead.val * lead.wp) / 100, 0);
  const readyCount = rows.filter(readyToMove).length;
  const stalledCount = rows.filter(lead => health(lead) === 'stalled').length;
  const closePassedCount = rows.filter(
    lead => lead.close && lead.close < TODAY && CLOSE_DATE_STAGES.includes(lead.st),
  ).length;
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
      subtitle={`${ST.find(entry => entry[0] === stage)![1]} · ${pipelineCounts[stage]?.toLocaleString(
        'en-IN',
      )} in total`}
      back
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
        onChange={key => {
          setStage(key);
          setPages(1);
        }}
        options={ST.map(([key, label]) => ({
          key,
          label,
          // The corporate view counts its own rows; the full pipeline shows the headline totals.
          count: corp ? all.filter(lead => lead.st === key).length : pipelineCounts[key],
        }))}
      />

      <Card tint={1} style={styles.attention}>
        <AppText mono sm muted bold>
          NEEDS ATTENTION
        </AppText>
        <View style={styles.attentionRow}>
          {attentionChip('⚠ # stalled', attention.st, 'stalled')}
          {attentionChip('⏰ # next actions overdue', attention.nd, 'nd')}
          {attentionChip('🧪 # first samples overdue', attention.sm, 'risk')}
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
          value={String(rows.length)}
          sub={activeFilters ? 'matching your filters' : 'loaded'}
          tint={0}
        />
        <Kpi
          label="Value set"
          value={shortINR(totalValue) || '—'}
          sub={`${valued.length} with value · weighted ${shortINR(weightedValue) || '—'}`}
          tint={1}
        />
        <Kpi
          label="Ready for next stage"
          value={accountStage || stage === 'cli' ? '—' : String(readyCount)}
          sub={accountStage ? 'no next stage' : stage === 'cli' ? 'moves when client signs' : 'meet every rule'}
          tint={2}
        />
        {!accountStage && <Kpi label="Stalled" value={String(stalledCount)} sub="too long in stage" tint={3} />}
        {CLOSE_DATE_STAGES.includes(stage) && (
          <Kpi label="Close date passed" value={String(closePassedCount)} sub="need a new date" tint={3} />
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

      <ScrollView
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
        rows.length ? (
          <>
            {rows.slice(0, PAGE_SIZE * pages).map(lead => (
              <LeadCard key={lead.id} lead={lead} onPress={() => openLead(lead.id)} />
            ))}
            {rows.length > PAGE_SIZE * pages && (
              <Button
                variant="outline"
                title={`Show more (${rows.length - PAGE_SIZE * pages} left)`}
                onPress={() => setPages(pages + 1)}
              />
            )}
          </>
        ) : (
          <EmptyState text="No businesses match your filters." />
        )
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.board}>
          {ST.map(([key, label]) => {
            // The board ignores the filters and shows the first six of each stage.
            const column = all.filter(lead => lead.st === key);
            return (
              <View key={key} style={styles.column}>
                <AppText bold style={styles.columnHead}>
                  {label}{' '}
                  <AppText sm muted>
                    {pipelineCounts[key]}
                  </AppText>
                </AppText>
                {column.slice(0, 6).map(lead => (
                  <Card key={lead.id} onPress={() => openLead(lead.id)} style={styles.boardCard}>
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
          })}
        </ScrollView>
      )}

      <PipelineFilterSheet
        visible={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        corp={corp}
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
        onDone={id => {
          toast('Lead created');
          openLead(id);
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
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
