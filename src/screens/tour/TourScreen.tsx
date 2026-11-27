import React, {useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {
  AppText,
  Button,
  Card,
  Field,
  Screen,
  SearchBar,
  useToast,
} from '../../components/ui';
import {useAppStore} from '../../store/AppStore';
import {colors, fs, ms, vs} from '../../theme';
import {PublishDialog} from './PublishDialog';
import {TourAgenda} from './TourAgenda';
import {TourGrid} from './TourGrid';
import {Chip, StatTile} from './TourParts';
import {TourPlanSheet} from './TourPlanSheet';
import {
  EMPLOYEES,
  TODAY,
  TourDraft,
  isValidDate,
  needsAttention,
} from './tourHelpers';

const VIEWS: [string, string][] = [
  ['agenda', 'Agenda'],
  ['grid', 'Grid'],
];

/** Tour plan: plan, schedule and publish daily field visits. */
export default function TourScreen() {
  const navigation = useNavigation<any>();
  const {toast} = useToast();
  const {tours, setTours, setVisits} = useAppStore();

  const [view, setView] = useState('agenda');
  const [employee, setEmployee] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [query, setQuery] = useState('');
  const [quickRange, setQuickRange] = useState('');
  const [attentionOnly, setAttentionOnly] = useState(false);
  const [draft, setDraft] = useState<TourDraft | null>(null);
  const [draftError, setDraftError] = useState('');
  const [confirmPublish, setConfirmPublish] = useState(false);
  const [activeCall, setActiveCall] = useState<number | null>(null);

  // A half-typed date is ignored rather than filtering everything out.
  const from = isValidDate(fromDate) ? fromDate : '';
  const to = isValidDate(toDate) ? toDate : '';
  const needle = query.trim().toLowerCase();

  const shown = tours
    .filter(
      plan =>
        (!employee || plan.emp === employee) &&
        (!from || plan.date >= from) &&
        (!to || plan.date <= to) &&
        (!needle ||
          (plan.emp + ' ' + plan.calls.join(' '))
            .toLowerCase()
            .includes(needle)) &&
        (!attentionOnly || needsAttention(plan)),
    )
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.id - b.id));

  const pickQuickRange = (range: string) => {
    if (quickRange === range) {
      setQuickRange('');
      setFromDate('');
      setToDate('');
    } else {
      setQuickRange(range);
      if (range === 'today') {
        setFromDate(TODAY);
        setToDate(TODAY);
      } else {
        setFromDate(TODAY.slice(0, 8) + '01');
        setToDate(TODAY.slice(0, 8) + '31');
      }
    }
  };

  const openPlan = (plan?: any) => {
    setDraftError('');
    setActiveCall(null);
    setDraft(
      plan
        ? {
            id: plan.id,
            emp: plan.emp,
            date: plan.date,
            calls: plan.calls.length ? [...plan.calls] : [''],
            ta: String(plan.ta || ''),
          }
        : {id: 0, emp: EMPLOYEES[0], date: TODAY, calls: [''], ta: ''},
    );
  };

  const unpublished = shown.filter(plan => !plan.pub);
  const unpublishedAttention = unpublished.filter(needsAttention).length;
  const knownCalls: string[] = [
    ...new Set<string>(tours.flatMap(plan => plan.calls)),
  ];

  const resetFilters = () => {
    setEmployee('');
    setFromDate('');
    setToDate('');
    setQuery('');
    setQuickRange('');
    setAttentionOnly(false);
  };

  const publish = () => {
    const ids = unpublished.map(plan => plan.id);
    setTours(list =>
      list.map(plan => (ids.includes(plan.id) ? {...plan, pub: true} : plan)),
    );
    // Each named call becomes a planned field visit, unless it is already there.
    setVisits(visits => {
      const added: any[] = [];
      unpublished.forEach(plan =>
        plan.calls.forEach((client: string, index: number) => {
          if (
            !visits.some(
              visit => visit.planId === plan.id && visit.client === client,
            )
          ) {
            added.push({
              id: 'V-' + plan.id + '-' + (index + 1),
              emp: plan.emp,
              date: plan.date,
              client,
              src: 'plan',
              planId: plan.id,
              st: 'planned',
            });
          }
        }),
      );
      return [...visits, ...added];
    });
    setConfirmPublish(false);
    toast(ids.length + ' plan' + (ids.length > 1 ? 's' : '') + ' published to DCR');
  };

  return (
    <Screen
      title="Tour plan"
      subtitle="Plan, schedule and publish your daily field visits"
      back
      onBack={() => navigation.goBack()}>
      <View style={styles.actions}>
        <Button
          variant="outline"
          icon="send"
          title="Publish to DCR"
          onPress={() => {
            if (unpublished.length) {
              setConfirmPublish(true);
            } else {
              toast('Nothing to publish in this view');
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
          value={String(tours.length)}
          sub={tours.filter(plan => !plan.pub).length + ' not yet published'}
        />
        <StatTile
          label="Calls planned"
          value={String(tours.reduce((sum, plan) => sum + plan.total, 0))}
          sub="across all plans"
        />
        <StatTile
          label="Employees"
          value={String(new Set(tours.map(plan => plan.emp)).size)}
          sub="with a plan"
        />
        <StatTile
          hot
          on={attentionOnly}
          label="Needs attention"
          value={String(tours.filter(needsAttention).length)}
          sub="calls not named"
          onPress={() => setAttentionOnly(!attentionOnly)}
        />
      </View>

      <Card style={styles.filters}>
        <AppText bold style={styles.label}>
          Employee
        </AppText>
        <View style={[styles.chips, styles.chipsWrap]}>
          {['', ...EMPLOYEES].map(emp => (
            <Chip
              key={emp}
              on={employee === emp}
              label={emp || 'All employees'}
              onPress={() => setEmployee(emp)}
            />
          ))}
        </View>
        <View style={styles.dates}>
          <View style={styles.flex}>
            <Field
              label="From"
              value={fromDate}
              onChangeText={text => {
                setFromDate(text);
                setQuickRange('');
              }}
              placeholder="YYYY-MM-DD"
              error={isValidDate(fromDate) ? undefined : 'Use YYYY-MM-DD'}
            />
          </View>
          <View style={styles.flex}>
            <Field
              label="To"
              value={toDate}
              onChangeText={text => {
                setToDate(text);
                setQuickRange('');
              }}
              placeholder="YYYY-MM-DD"
              error={isValidDate(toDate) ? undefined : 'Use YYYY-MM-DD'}
            />
          </View>
        </View>
        <AppText bold style={styles.label}>
          Quick range
        </AppText>
        <View style={styles.chips}>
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
        <AppText bold style={styles.label}>
          Search
        </AppText>
        <SearchBar
          value={query}
          onChangeText={setQuery}
          placeholder="Employee or call location"
        />
        <Button variant="outline" title="Reset" onPress={resetFilters} />
      </Card>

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

      {shown.length ? (
        view === 'grid' ? (
          <TourGrid plans={shown} onOpen={openPlan} />
        ) : (
          <TourAgenda plans={shown} onOpen={openPlan} />
        )
      ) : (
        <Card style={styles.empty}>
          <AppText bold>No tour plans match.</AppText>
          <AppText sm muted>
            Reset the filters or create a new plan.
          </AppText>
        </Card>
      )}

      <AppText sm muted style={styles.count}>
        {shown.length} of {tours.length} plans
        {attentionOnly ? ' · showing plans that need attention' : ''} · tap a
        plan to edit
      </AppText>

      <TourPlanSheet
        draft={draft}
        setDraft={setDraft}
        error={draftError}
        setError={setDraftError}
        activeCall={activeCall}
        setActiveCall={setActiveCall}
        tours={tours}
        setTours={setTours}
        knownCalls={knownCalls}
        toast={toast}
      />

      <PublishDialog
        visible={confirmPublish}
        count={unpublished.length}
        attentionCount={unpublishedAttention}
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
  filters: {padding: ms(12)},
  label: {fontSize: fs(14), marginBottom: vs(6)},
  chips: {flexDirection: 'row', gap: ms(6), marginBottom: vs(12)},
  chipsWrap: {flexWrap: 'wrap'},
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
  empty: {alignItems: 'center', padding: ms(26)},
  count: {textAlign: 'center', marginTop: vs(4)},
});
