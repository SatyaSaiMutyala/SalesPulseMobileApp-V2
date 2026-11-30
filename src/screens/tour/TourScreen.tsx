import React, {useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {
  AppText,
  Button,
  Card,
  DateField,
  Screen,
  SearchBar,
  SelectField,
  Sheet,
  showSnack,
  Skeleton,
} from '../../components/ui';
import type {SelectOption} from '../../components/ui';
import {useAppSelector} from '../../store/hooks';
import {selectIsManagement} from '../../features/auth/authSlice';
import {
  usePublishTourPlansMutation,
  useTourPeopleQuery,
  useTourPlansInfiniteQuery,
} from '../../features/tour/tourApi';
import type {TourPlan, TourStats} from '../../features/tour/tourApi';
import {useDebounced} from '../../hooks/useDebounced';
import {usePagedList} from '../../hooks/usePagedList';
import {colors, ms, vs} from '../../theme';
import {todayISO} from '../../utils/dates';
import {PublishDialog} from './PublishDialog';
import {TourAgenda} from './TourAgenda';
import {TourGrid} from './TourGrid';
import {Chip, StatTile} from './TourParts';
import {TourPlanSheet} from './TourPlanSheet';
import {TourDraft, monthEnd} from './tourHelpers';

const VIEWS: [string, string][] = [
  ['agenda', 'Agenda'],
  ['grid', 'Grid'],
];
const PAGE_SIZE = 20;
const NO_STATS: TourStats = {plans: 0, unpublished: 0, calls: 0, employees: 0, attention: 0, attention_unpublished: 0};

/**
 * Tour plan: plan, schedule and publish daily field visits.
 * The plans, the tiles, the people and every rule come from the server
 * (features/tour/tourApi.ts); search and filters run there too.
 */
export default function TourScreen() {
  const navigation = useNavigation<any>();
  const isAdmin = useAppSelector(selectIsManagement);

  const [view, setView] = useState('agenda');
  const [employee, setEmployee] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [query, setQuery] = useState('');
  const [quickRange, setQuickRange] = useState('');
  const [attentionOnly, setAttentionOnly] = useState(false);
  const [draft, setDraft] = useState<TourDraft | null>(null);
  const [confirmPublish, setConfirmPublish] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);

  // The server is asked once typing pauses; it searches every plan, not only the ones loaded.
  const search = useDebounced(query.trim(), 400);
  /** What is being looked at. Publish uses the very same view. */
  const viewArgs = {
    search,
    filter: {
      employee: employee || undefined,
      from: fromDate || undefined,
      to: toDate || undefined,
      attention: attentionOnly ? 1 : undefined,
    },
  };
  const list = usePagedList<TourPlan>(useTourPlansInfiniteQuery as any, {per_page: PAGE_SIZE, ...viewArgs});
  const {data: people = []} = useTourPeopleQuery();
  const [publishPlans, {isLoading: publishing}] = usePublishTourPlansMutation();

  const shown = list.rows;
  const stats = (list.stats as TourStats | undefined) || NO_STATS;
  const left = Math.max(0, list.total - shown.length);
  const unpublished = attentionOnly ? stats.attention_unpublished : stats.unpublished;
  const today = todayISO();
  // A quick range is shown on its own chip, so it is not counted again on the Filters button.
  const activeFilters = (employee ? 1 : 0) + (!quickRange && (fromDate || toDate) ? 1 : 0);

  const employeeOptions: SelectOption[] = people.map(person => ({
    label: person.name,
    value: person.code || person.name,
    note: [person.code, person.role].filter(Boolean).join(' · ') || undefined,
  }));

  const pickQuickRange = (range: string) => {
    if (quickRange === range) {
      setQuickRange('');
      setFromDate('');
      setToDate('');
    } else {
      setQuickRange(range);
      if (range === 'today') {
        setFromDate(today);
        setToDate(today);
      } else {
        setFromDate(today.slice(0, 8) + '01');
        setToDate(monthEnd(today));
      }
    }
  };

  const openPlan = (plan?: TourPlan) => {
    if (!plan) {
      const me = people[0];
      setDraft({
        id: 0,
        who: me ? me.code || me.name : '',
        emp: me ? me.name : '',
        date: today,
        calls: [{name: '', accountId: null}],
        ta: '',
        pub: false,
        canReopen: false,
      });
      return;
    }
    if (!plan.can.edit) {
      // The server would refuse the change; say why instead of opening a form that cannot be saved.
      showSnack(
        plan.pub
          ? 'This plan is published. Ask management to reopen it before changing it.'
          : 'This day is over, so the plan can no longer be changed.',
        'error',
      );
      return;
    }
    setDraft({
      id: plan.id,
      who: plan.code || plan.emp,
      emp: plan.emp,
      date: plan.date || today,
      calls: plan.calls.length
        ? plan.calls.map(call => ({name: call.name, accountId: call.accountId}))
        : [{name: '', accountId: null}],
      ta: plan.ta === null ? '' : String(plan.ta),
      pub: plan.pub,
      canReopen: plan.can.reopen,
    });
  };

  const resetFilters = () => {
    setEmployee('');
    setFromDate('');
    setToDate('');
    setQuery('');
    setQuickRange('');
    setAttentionOnly(false);
  };

  const publish = () => {
    if (publishing) {
      return;
    }
    publishPlans(viewArgs)
      .unwrap()
      .then(result => showSnack(result.message))
      .catch(() => {})
      .finally(() => setConfirmPublish(false));
  };

  return (
    <Screen
      title="Tour plan"
      subtitle="Plan, schedule and publish your daily field visits"
      back
      // Real data from the server, so no "SAMPLE DATA" marker.
      sample={false}
      onRefresh={list.refresh}
      refreshing={list.isRefreshing}
      onBack={() => navigation.goBack()}>
      <View style={styles.actions}>
        <Button
          variant="outline"
          icon="send"
          title="Publish to DCR"
          onPress={() => {
            if (unpublished) {
              setConfirmPublish(true);
            } else {
              showSnack('Nothing to publish in this view');
            }
          }}
        />
        <Button
          variant="gold"
          icon="add"
          title="Create tour plan"
          onPress={() => openPlan()}
        />
      </View>

      <View style={styles.tiles}>
        <StatTile
          label="Plans"
          value={String(stats.plans)}
          sub={stats.unpublished + ' not yet published'}
        />
        <StatTile
          label="Calls planned"
          value={String(stats.calls)}
          sub="across these plans"
        />
        <StatTile
          label="Employees"
          value={String(stats.employees)}
          sub="with a plan"
        />
        <StatTile
          hot
          on={attentionOnly}
          label="Needs attention"
          value={String(stats.attention)}
          sub="calls not named"
          onPress={() => setAttentionOnly(!attentionOnly)}
        />
      </View>

      <SearchBar
        value={query}
        onChangeText={setQuery}
        placeholder="Employee or call location"
      />

      <View style={styles.toolbar}>
        <Button
          small
          variant="outline"
          icon="options"
          title={activeFilters ? `Filters (${activeFilters})` : 'Filters'}
          onPress={() => setFiltersOpen(true)}
        />
        <Chip
          on={quickRange === 'today'}
          label="Today"
          onPress={() => pickQuickRange('today')}
        />
        <Chip
          on={quickRange === 'month'}
          label="This month"
          onPress={() => pickQuickRange('month')}
        />
      </View>

      <View style={styles.viewToggle}>
        {VIEWS.map(([key, label]) => (
          <Pressable
            key={key}
            onPress={() => setView(key)}
            accessibilityLabel={label + ' view'}
            style={[
              styles.viewBtn,
              {backgroundColor: view === key ? colors.white : 'transparent'},
            ]}>
            <AppText sm bold color={colors.goldInk}>
              {label}
            </AppText>
          </Pressable>
        ))}
      </View>

      {list.isLoading ? (
        <Skeleton kind="cards" count={3} />
      ) : shown.length ? (
        view === 'grid' ? (
          <TourGrid plans={shown} onOpen={openPlan} />
        ) : (
          <TourAgenda plans={shown} onOpen={openPlan} />
        )
      ) : list.error ? (
        <Card style={styles.empty}>
          <AppText bold>{list.error.message}</AppText>
          <View style={styles.retry}>
            <Button title="Try again" icon="refresh" small variant="outline" onPress={list.refresh} />
          </View>
        </Card>
      ) : (
        <Card style={styles.empty}>
          <AppText bold>No tour plans match.</AppText>
          <AppText sm muted>
            Reset the filters or create a new plan.
          </AppText>
        </Card>
      )}

      {left > 0 && (
        <View style={styles.more}>
          <Button
            variant="outline"
            title={list.isLoadingMore ? 'Loading…' : `Show more (${left.toLocaleString('en-IN')} left)`}
            disabled={list.isLoadingMore}
            onPress={list.loadMore}
          />
        </View>
      )}

      <AppText sm muted style={styles.count}>
        {`${shown.length} of ${list.total} plans${attentionOnly ? ' · showing plans that need attention' : ''} · tap a plan to edit`}
      </AppText>

      <Sheet
        visible={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        title="Filters"
        footer={
          <>
            <Button variant="outline" title="Reset" onPress={resetFilters} />
            <Button title="Apply" onPress={() => setFiltersOpen(false)} />
          </>
        }>
        {employeeOptions.length > 1 && (
          <SelectField
            label="Employee"
            value={employee}
            options={employeeOptions}
            onChange={setEmployee}
            placeholder="All employees"
          />
        )}
        <View style={styles.dates}>
          <View style={styles.flex}>
            <DateField
              label="From"
              value={fromDate}
              max={toDate || undefined}
              onChange={date => {
                setFromDate(date);
                setQuickRange('');
              }}
              placeholder="Any date"
            />
          </View>
          <View style={styles.flex}>
            <DateField
              label="To"
              value={toDate}
              min={fromDate || undefined}
              onChange={date => {
                setToDate(date);
                setQuickRange('');
              }}
              placeholder="Any date"
            />
          </View>
        </View>
      </Sheet>

      <TourPlanSheet draft={draft} setDraft={setDraft} people={people} anyDate={isAdmin} />

      <PublishDialog
        visible={confirmPublish}
        count={unpublished}
        attentionCount={stats.attention_unpublished}
        busy={publishing}
        onCancel={() => setConfirmPublish(false)}
        onPublish={publish}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  actions: {flexDirection: 'row', gap: ms(10), marginBottom: vs(12)},
  tiles: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  toolbar: {flexDirection: 'row', alignItems: 'center', gap: ms(8), marginBottom: vs(12)},
  dates: {flexDirection: 'row', gap: ms(10)},
  viewToggle: {
    flexDirection: 'row',
    backgroundColor: colors.gold,
    borderRadius: ms(14),
    padding: ms(4),
    marginBottom: vs(12),
  },
  viewBtn: {
    flex: 1,
    height: vs(38),
    borderRadius: ms(10),
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: {alignItems: 'center', padding: ms(26), gap: ms(6)},
  retry: {flexDirection: 'row', width: ms(170), marginTop: vs(8)},
  more: {flexDirection: 'row', marginTop: vs(4), marginBottom: vs(8)},
  count: {textAlign: 'center', marginTop: vs(4)},
});
