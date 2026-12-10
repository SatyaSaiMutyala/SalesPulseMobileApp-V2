import React, {useState} from 'react';
import {Linking, Pressable, ScrollView, Share, StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {
  AppText,
  Button,
  Card,
  DateField,
  Pill,
  Screen,
  SectionHeader,
  Segmented,
  SelectField,
  useToast,
} from '../../components/ui';
import {selectUser} from '../../features/auth/authSlice';
import {
  type HubKey,
  type ReportParams,
  type ReportVital,
  useLazyTrustReportQuery,
  useReportFiltersQuery,
  useReportLinksMutation,
  useTrustReportQuery,
} from '../../features/reports/reportsApi';
import {useAppStore} from '../../store/AppStore';
import {useAppSelector} from '../../store/hooks';
import {colors, ms, s, vs} from '../../theme';
import {
  type BasketRow,
  LENSES,
  LINKED_REPORTS,
  PERIODS,
  type VitalRow,
  VITALS,
  BASKET,
} from './reportData';

/** The period chips, as the server knows them. */
const PERIOD_KEYS: Record<string, ReportParams['period']> = {
  Today: 'day',
  'This week': 'week',
  'This month': 'month',
  'This quarter': 'quarter',
  'This financial year': 'year',
  'Custom range': 'custom',
};

/** Each lens card, as the server knows it. */
const LENS_TABS: Record<string, NonNullable<ReportParams['tab']>> = {
  'Company View': 'all',
  'Locality (PIN)': 'locality',
  'Customer Wise': 'customer',
  'Sales Manager Wise': 'manager',
  'Lab Wise': 'lab',
};

/** The Reports cards open the website's dashboards in the app. */
const HUB_KEYS: Record<string, HubKey> = {
  'Accounts Analysis': 'accounts',
  'DCR Analysis': 'dcr',
  'Outsource Dashboard': 'outsource',
};

const ymd = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** The glyph in front of each figure, by the server's key. */
const GLYPHS: Record<string, string> = {
  revenue: '₹',
  b2c: '%',
  recurring: '↻',
  runrate: '◔',
  new: '★',
  arpp: '☺',
  arpt: '✎',
  tpr: '⛁',
  rpp: '⟳',
  rpv: '▤',
};

const toVitalRow = (v: ReportVital): VitalRow => [
  GLYPHS[v.key] || '•',
  v.label,
  v.value,
  v.tag,
  v.rows.map(r => [r.label, r.value] as [string, string]),
  v.note,
];
const toBasketRow = (v: ReportVital): BasketRow => [GLYPHS[v.key] || '•', v.label, v.value, v.tag];

/** Until the report arrives: the same cards, with a dash for every figure. */
const WAITING_VITALS: VitalRow[] = VITALS.map(v => [
  v[0],
  v[1],
  '–',
  '',
  v[4].map(([label]) => [label, '–'] as [string, string]),
  v[5],
]);
const WAITING_BASKET: BasketRow[] = BASKET.map(b => [b[0], b[1], '–', '']);

const trendColor = (text: string) =>
  text.startsWith('▲') ? colors.ok : text.startsWith('▼') ? colors.bad : colors.ink;

/**
 * My Trust Reports: the website's headline vitals and price & basket figures (GET /reports, worked
 * out by the website's own report engine). Management sees the whole company; anyone else only the
 * accounts they own — the server decides.
 */
export default function ReportsScreen() {
  const navigation = useNavigation<any>();
  const {toast} = useToast();
  const isEmployee = useAppStore().role === 'sales';
  const user = useAppSelector(selectUser);
  const [period, setPeriod] = useState('This month');
  const [camps, setCamps] = useState('in');
  const [pickedLens, setPickedLens] = useState('Company View');
  // Custom range: this month to today until changed.
  const [from, setFrom] = useState(() => {
    const d = new Date();
    return ymd(new Date(d.getFullYear(), d.getMonth(), 1));
  });
  const [to, setTo] = useState(() => ymd(new Date()));
  // The value picked for the lens (customer code, sales manager, lab), or state / region for locality.
  const [lensValue, setLensValue] = useState('');
  const [lensState, setLensState] = useState('');
  const [lensRegion, setLensRegion] = useState('');

  const pickLens = (name: string) => {
    setPickedLens(name);
    setLensValue('');
    setLensState('');
    setLensRegion('');
  };

  const isCustom = period === 'Custom range';
  const pickedTab = LENS_TABS[pickedLens] || 'all';
  const args: ReportParams = {
    period: PERIOD_KEYS[period] || 'month',
    camps: camps === 'ex' ? 'ex' : 'in',
    ...(isCustom ? {from, to} : {}),
    // Only management narrows by a lens; the server keeps everyone else to their own accounts anyway.
    ...(!isEmployee && pickedTab !== 'all'
      ? pickedTab === 'locality'
        ? {tab: pickedTab, state: lensState, region: lensRegion}
        : {tab: pickedTab, value: lensValue}
      : {}),
  };
  const filters = useReportFiltersQuery(undefined, {skip: isEmployee || pickedTab === 'all'});
  const [makeLinks, links] = useReportLinksMutation();
  const live = useTrustReportQuery(args);
  // Refresh asks the server to work the report out again; its answer replaces the cached one.
  const [runFresh, fresh] = useLazyTrustReportQuery();
  const freshFits =
    !!fresh.originalArgs &&
    JSON.stringify({...fresh.originalArgs, refresh: undefined}) ===
      JSON.stringify({...args, refresh: undefined});
  const report = (freshFits && fresh.data) || live.data;
  const ownerName = report?.owner || user?.name || '';
  const VITAL_ROWS = report ? report.vitals.map(toVitalRow) : WAITING_VITALS;
  const BASKET_ROWS = report ? report.basket.map(toBasketRow) : WAITING_BASKET;

  const refresh = () =>
    runFresh({...args, refresh: true})
      .unwrap()
      .then(() => toast('Refreshed'))
      .catch(() => {});

  // Employees are pinned to the sales-manager lens, whatever was picked.
  const lens = isEmployee ? 'Sales Manager Wise' : pickedLens;
  const lensRow = (LENSES.find(row => row[1] === lens) ||
    LINKED_REPORTS.find(row => row[1] === lens))!;
  const isCompany = lens === 'Company View';

  /** Export records and Print open a short-lived link in the phone's browser (CSV download / print page). */
  const openLink = (which: 'records_url' | 'print_url') => {
    if (links.isLoading) {
      return;
    }
    makeLinks(args)
      .unwrap()
      .then(made => Linking.openURL(made[which]))
      .catch(() => {});
  };
  const exportRecords = () => openLink('records_url');

  const exportSummaryCsv = () =>
    Share.share({
      message:
        'Metric,Value\n' +
        VITAL_ROWS.map(row => row[1] + ',' + row[2])
          .concat(BASKET_ROWS.map(row => row[1] + ',' + row[2]))
          .join('\n'),
    }).catch(() => {});

  return (
    <Screen
      title={isEmployee ? 'My Reports' : 'My Trust Reports'}
      subtitle={
        isEmployee
          ? `${ownerName} · your accounts only`
          : 'Commercial · Growth & Revenue — reality check'
      }
      back
      // Real figures from the server, so no "SAMPLE DATA" marker.
      sample={false}
      onBack={() => navigation.goBack()}>
      <Card tint={1} style={styles.introCard}>
        <AppText mono sm muted bold>
          SRC-SP · {report?.period.heading || ''}
        </AppText>
        <AppText sm style={styles.introText}>
          Actuals against the previous period, the same period a year ago, and published industry
          benchmarks — the real picture behind the headline. Every figure is computed from the
          billdate in the sales files for the range you choose.
        </AppText>
      </Card>

      <ScrollView bounces={false} overScrollMode="never"
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.strip}
        contentContainerStyle={styles.periods}>
        {PERIODS.map(item => (
          <Pressable
            key={item}
            onPress={() => setPeriod(item)}
            style={[styles.periodChip, period === item && styles.periodChipOn]}>
            <AppText sm bold color={period === item ? colors.white : colors.ink}>
              {item.toUpperCase()}
            </AppText>
          </Pressable>
        ))}
      </ScrollView>

      {isCustom && (
        <View style={styles.range}>
          <View style={styles.flex}>
            <DateField label="From" value={from} max={to} onChange={setFrom} />
          </View>
          <View style={styles.flex}>
            <DateField label="To" value={to} min={from} max={ymd(new Date())} onChange={setTo} />
          </View>
        </View>
      )}

      <Segmented
        value={camps}
        onChange={setCamps}
        options={[
          {key: 'in', label: 'Incl. camps'},
          {key: 'ex', label: 'Excl. camps'},
        ]}
      />

      <View style={styles.actions}>
        <Button small variant="outline" title="Export records" onPress={exportRecords} />
        <Button small variant="outline" title="Summary CSV" onPress={exportSummaryCsv} />
      </View>
      <View style={[styles.actions, styles.actionsLast]}>
        <Button
          small
          variant="outline"
          title="Print"
          onPress={() => openLink('print_url')}
        />
        <Button small variant="outline" title="Refresh" onPress={refresh} />
      </View>

      {isEmployee && (
        <Card style={styles.ownOnlyCard}>
          <AppText bold>Your reports only</AppText>
          <AppText sm muted style={styles.ownOnlyText}>
            You see the accounts you own. Company, other sales managers, lab and locality views are
            not available to employees.
          </AppText>
        </Card>
      )}

      {!isEmployee && (
        <>
          <SectionHeader title="Report lens" />
          <ScrollView bounces={false} overScrollMode="never"
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.strip}
            contentContainerStyle={styles.lensList}>
            {LENSES.map(row => (
              <Pressable
                key={row[1]}
                onPress={() => pickLens(row[1])}
                style={[styles.lensCard, lens === row[1] && styles.lensCardOn]}>
                <AppText bold>
                  {row[0]}
                  {'  '}
                  {row[1]}
                </AppText>
                <AppText sm muted>
                  {row[2]}
                </AppText>
              </Pressable>
            ))}
          </ScrollView>
          {pickedTab === 'locality' && (
            <>
              <SelectField
                label="State"
                value={lensState}
                options={filters.data?.states || []}
                loading={filters.isLoading}
                searchable
                clearable
                placeholder="All states"
                onChange={value => {
                  setLensState(value);
                  setLensRegion('');
                }}
              />
              <SelectField
                label="Region"
                value={lensRegion}
                options={(filters.data?.regions || []).filter(
                  r => !lensState || r.state === lensState,
                )}
                loading={filters.isLoading}
                searchable
                clearable
                placeholder="All regions"
                onChange={setLensRegion}
              />
            </>
          )}
          {(pickedTab === 'customer' || pickedTab === 'manager' || pickedTab === 'lab') && (
            <SelectField
              label={
                pickedTab === 'customer' ? 'Customer' : pickedTab === 'manager' ? 'Sales manager' : 'Lab'
              }
              value={lensValue}
              options={
                (pickedTab === 'customer'
                  ? filters.data?.customers
                  : pickedTab === 'manager'
                  ? filters.data?.managers
                  : filters.data?.labs) || []
              }
              loading={filters.isLoading}
              searchable
              clearable
              placeholder="Choose a value to narrow the report"
              onChange={setLensValue}
            />
          )}
          <SectionHeader title="Reports" />
          <ScrollView bounces={false} overScrollMode="never"
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.strip}
            contentContainerStyle={styles.lensList}>
            {LINKED_REPORTS.map(row => (
              <Pressable
                key={row[1]}
                onPress={() => navigation.navigate('ReportHub', {key: HUB_KEYS[row[1]], title: row[1]})}
                style={styles.lensCard}>
                <AppText bold>
                  {row[0]}
                  {'  '}
                  {row[1]}
                </AppText>
                <AppText sm muted>
                  {row[2]}
                </AppText>
              </Pressable>
            ))}
          </ScrollView>
        </>
      )}

      <Card>
        <AppText bold lg>
          {lensRow[0]}
          {'  '}
          {isEmployee ? ownerName.toUpperCase() : lens.toUpperCase()}
        </AppText>
        <AppText sm muted style={styles.lensNote}>
          {isEmployee
            ? 'Every figure below is limited to your own accounts.'
            : isCompany
            ? 'Every figure below is the whole company. Pick a lens above to narrow the report.'
            : 'Figures below are grouped by this lens. Choose a value to narrow the report.'}
        </AppText>
        <AppText sm>
          {isEmployee
            ? `Showing accounts owned by ${ownerName}.`
            : isCompany
            ? 'Showing the whole company.'
            : `Lens: ${lens} — ${lensRow[2]}.`}
        </AppText>
        <AppText sm muted style={styles.coverage}>
          {report?.coverage.line || ''}
        </AppText>
      </Card>

      <SectionHeader title="Headline vitals" />
      <AppText mono sm muted bold style={styles.groupLabel}>
        THE MONEY · REVENUE · CHANNEL · REPEAT BUSINESS · RUN-RATE · NEW WINS
      </AppText>
      {VITAL_ROWS.map((vital, index) => (
        <Card key={vital[1]} tint={index} style={styles.vitalCard}>
          <View style={styles.vitalHead}>
            <AppText sm bold>
              {vital[0]}
              {'  '}
              {vital[1]}
            </AppText>
            <Pill label={vital[3]} tone="neutral" />
          </View>
          <AppText xl>{vital[2]}</AppText>
          <View style={styles.vitalStats}>
            {vital[4].map(([label, value]) => (
              <View key={label} style={styles.flex}>
                <AppText sm muted>
                  {label}
                </AppText>
                <AppText sm bold color={trendColor(value)}>
                  {value}
                </AppText>
              </View>
            ))}
          </View>
          <AppText sm muted>
            {vital[5]}
          </AppText>
        </Card>
      ))}

      <AppText mono sm muted bold style={styles.basketLabel}>
        PRICE & BASKET · PER PATIENT · PER TEST · PER REGISTRATION · REPEAT REGISTRATIONS
      </AppText>
      <View style={styles.basketGrid}>
        {BASKET_ROWS.map((item, index) => (
          <View
            key={item[1]}
            style={[styles.basketTile, {backgroundColor: colors.tint[index % 4]}]}>
            <AppText sm bold>
              {item[0]}
              {'  '}
              {item[1]}
            </AppText>
            <AppText xl>{item[2]}</AppText>
            <AppText mono sm muted>
              {item[3]}
            </AppText>
          </View>
        ))}
      </View>

    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  introCard: {padding: ms(12)},
  introText: {marginTop: vs(4)},
  strip: {flexGrow: 0, marginBottom: vs(10)},
  periods: {gap: ms(6)},
  periodChip: {
    paddingHorizontal: s(12),
    height: vs(34),
    borderRadius: ms(10),
    justifyContent: 'center',
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
  },
  periodChipOn: {backgroundColor: colors.green},
  actions: {flexDirection: 'row', gap: ms(8), marginBottom: vs(8)},
  range: {flexDirection: 'row', gap: ms(10)},
  actionsLast: {marginBottom: vs(12)},
  ownOnlyCard: {padding: ms(12), borderWidth: 1.5, borderColor: colors.green},
  ownOnlyText: {marginTop: vs(2)},
  lensList: {gap: ms(8)},
  lensCard: {
    width: s(150),
    padding: ms(10),
    borderRadius: ms(14),
    backgroundColor: colors.white,
    borderWidth: 1.5,
    borderColor: colors.line,
  },
  lensCardOn: {backgroundColor: colors.goldSoft, borderColor: colors.gold},
  lensNote: {marginVertical: vs(4)},
  coverage: {marginTop: vs(6)},
  groupLabel: {marginBottom: vs(6)},
  vitalCard: {padding: ms(14)},
  vitalHead: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'},
  vitalStats: {flexDirection: 'row', gap: ms(10), marginVertical: vs(6)},
  basketLabel: {marginVertical: vs(6)},
  basketGrid: {flexDirection: 'row', flexWrap: 'wrap', gap: ms(8)},
  basketTile: {
    width: '48%',
    borderRadius: ms(16),
    padding: ms(12),
    borderWidth: 1,
    borderColor: colors.line,
  },
});
