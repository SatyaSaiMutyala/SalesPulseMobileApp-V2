import React, {useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {
  AppText,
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
import {dcrReports} from '../../data';
import {useAppStore} from '../../store/AppStore';
import {colors, ms, s, vs} from '../../theme';
import VisitsScreen from '../field/VisitsScreen';
import {DcrDetailSheet} from './DcrDetailSheet';
import {ClientRow, DcrCards, DcrClients, DcrGrid} from './DcrReportViews';
import {DcrDraft, NewDcrSheet} from './NewDcrSheet';
import {
  EMPLOYEES,
  TODAY,
  clientInfo,
  namedCalls,
  needsLook,
  placeKey,
} from './dcrHelpers';

const TABS: [string, string][] = [
  ['v', "Today's visits"],
  ['r', 'Reports'],
];

const RANGES: [string, string][] = [
  ['7', 'Last 7 days'],
  ['m', 'This month'],
  ['', 'Reset'],
];

/** My Daily Call Reports: today's visits plus the report history. */
export default function DcrScreen() {
  const navigation = useNavigation<any>();
  const {toast} = useToast();
  const {visits} = useAppStore();

  const [tab, setTab] = useState('v');
  const [reports, setReports] = useState<any[]>(dcrReports.reps);

  // Visits already checked in / out become a "live" report for that employee
  // and day, unless a filed report exists for it.
  const liveReports: any[] = [];
  visits
    .filter(
      visit => visit.st === 'done' || visit.st === 'out' || visit.st === 'in',
    )
    .forEach(visit => {
      if (
        reports.some(
          report => report.emp === visit.emp && report.date === visit.date,
        )
      ) {
        return;
      }
      let live = liveReports.find(
        report => report.emp === visit.emp && report.date === visit.date,
      );
      if (!live) {
        live = {
          id: 'live' + visit.date + visit.emp,
          date: visit.date,
          emp: visit.emp,
          calls: [],
          live: true,
        };
        liveReports.push(live);
      }
      live.calls.push(visit.client);
    });
  const allReports = [...liveReports, ...reports];

  const [view, setView] = useState('a');
  const [query, setQuery] = useState('');
  const [range, setRange] = useState('');
  const [lookOnly, setLookOnly] = useState(false);
  const [openReport, setOpenReport] = useState<any | null>(null);
  const [draft, setDraft] = useState<DcrDraft | null>(null);
  const [draftError, setDraftError] = useState('');

  const rangeStart = range === '7' ? '2026-11-17' : range === 'm' ? '2026-11-01' : '';
  const matching = allReports
    .filter(
      report =>
        (!query ||
          report.emp.toLowerCase().includes(query.trim().toLowerCase())) &&
        (!rangeStart || (report.date >= rangeStart && report.date <= TODAY)),
    )
    .sort((a, b) => b.date.localeCompare(a.date));
  const shown = lookOnly ? matching.filter(needsLook) : matching;
  const totalCalls = matching.reduce(
    (sum, report) => sum + namedCalls(report).length,
    0,
  );
  const lookCount = matching.filter(needsLook).length;

  const infoFor = (call: string) => clientInfo(allReports, call);

  const clients: ClientRow[] = [
    ...new Set<string>(shown.flatMap(namedCalls).map(placeKey)),
  ]
    .map(name => ({n: name, ...infoFor(name)}))
    .sort((a, b) => b.v.length - a.v.length || a.n.localeCompare(b.n));

  const saveDraft = () => {
    if (!draft) {
      return;
    }
    const calls = draft.calls.map(call => call.trim()).filter(Boolean);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.date)) {
      setDraftError('Pick a date as YYYY-MM-DD.');
    } else if (!calls.length) {
      setDraftError('Add at least one call location.');
    } else if (
      allReports.some(
        report => report.emp === draft.emp && report.date === draft.date,
      )
    ) {
      setDraftError('A report for this employee and date already exists.');
    } else {
      setReports(list => [
        {id: draft.date + draft.emp, date: draft.date, emp: draft.emp, calls},
        ...list,
      ]);
      setDraft(null);
      toast('DCR created');
    }
  };

  return (
    <Screen
      title="My Daily Call Reports"
      subtitle={`${matching.length} reports`}
      back
      onBack={() => navigation.goBack()}
      right={
        <Pressable
          onPress={() => {
            setDraftError('');
            setDraft({emp: EMPLOYEES[0], date: TODAY, calls: ['']});
          }}
          accessibilityLabel="Create new DCR">
          <View style={styles.newBtn}>
            <Icon name="add" size={18} color={colors.goldInk} />
            <AppText sm bold color={colors.goldInk}>
              New DCR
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
        <VisitsScreen toast={toast} />
      ) : (
        <>
          <Grid>
            <Kpi
              label="Reports"
              value={String(matching.length)}
              sub={new Set(matching.map(report => report.emp)).size + ' employees'}
              tint={0}
            />
            <Kpi
              label="Calls made"
              value={String(totalCalls)}
              sub={
                matching.length
                  ? 'busiest: ' +
                    Math.max(
                      ...matching.map(report => namedCalls(report).length),
                    ) +
                    ' in a day'
                  : ''
              }
              tint={2}
            />
            <Kpi
              label="Avg calls / report"
              value={
                matching.length ? (totalCalls / matching.length).toFixed(1) : '0'
              }
              sub="target 8 a day"
              tint={1}
            />
            <Kpi
              label="Needs a look"
              value={String(lookCount)}
              sub="repeat visits or blank calls"
              tint={3}
            />
          </Grid>

          {lookCount > 0 && (
            <Pressable onPress={() => setLookOnly(!lookOnly)}>
              <Card tint={1} style={styles.lookCard}>
                <AppText bold color={colors.warn}>
                  NEEDS A LOOK · {lookCount}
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
            placeholder="Search by employee name…"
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

          {shown.length ? (
            view === 'a' ? (
              <DcrCards reports={shown} onOpen={setOpenReport} />
            ) : view === 'g' ? (
              <DcrGrid reports={shown} onOpen={setOpenReport} />
            ) : (
              <DcrClients clients={clients} />
            )
          ) : (
            <EmptyState text="No reports match. Try changing the employee or dates." />
          )}

          <AppText sm muted style={styles.count}>
            {`Showing ${shown.length} of ${allReports.length} reports. Pipeline stages and account dates in Clients are demo values.`}
          </AppText>
        </>
      )}

      <DcrDetailSheet
        report={openReport}
        onClose={() => setOpenReport(null)}
        infoFor={infoFor}
      />
      <NewDcrSheet
        draft={draft}
        setDraft={setDraft}
        error={draftError}
        onSave={saveDraft}
      />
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
});
