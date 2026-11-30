import React, {useState} from 'react';
import {Pressable, ScrollView, Share, StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {
  AppText,
  Button,
  Card,
  Pill,
  Screen,
  SectionHeader,
  Segmented,
  useToast,
} from '../../components/ui';
import {useAppStore} from '../../store/AppStore';
import {colors, ms, s, vs} from '../../theme';
import {BASKET, EMPLOYEE_NAME, LENSES, LINKED_REPORTS, PERIODS, VITALS} from './reportData';

const trendColor = (text: string) =>
  text.startsWith('▲') ? colors.ok : text.startsWith('▼') ? colors.bad : colors.ink;

/** My Trust Reports: headline vitals with a report lens; employees see only their own accounts. */
export default function ReportsScreen() {
  const navigation = useNavigation<any>();
  const {toast} = useToast();
  const isEmployee = useAppStore().role === 'sales';
  const [period, setPeriod] = useState('This month');
  const [camps, setCamps] = useState('in');
  const [pickedLens, setPickedLens] = useState('Company View');

  // Employees are pinned to the sales-manager lens, whatever was picked.
  const lens = isEmployee ? 'Sales Manager Wise' : pickedLens;
  const lensRow = (LENSES.find(row => row[1] === lens) ||
    LINKED_REPORTS.find(row => row[1] === lens))!;
  const isCompany = lens === 'Company View';

  const exportRecords = () =>
    Share.share({message: 'Sales Pulse records export (' + period + ')'}).catch(() => {});

  const exportSummaryCsv = () =>
    Share.share({
      message:
        'Metric,Value\n' +
        VITALS.map(row => row[1] + ',' + row[2])
          .concat(BASKET.map(row => row[1] + ',' + row[2]))
          .join('\n'),
    }).catch(() => {});

  return (
    <Screen
      title={isEmployee ? 'My Reports' : 'My Trust Reports'}
      subtitle={
        isEmployee
          ? 'Gururaja P Devadiga · your accounts only'
          : 'Commercial · Growth & Revenue — reality check'
      }
      back
      onBack={() => navigation.goBack()}>
      <Card tint={1} style={styles.introCard}>
        <AppText mono sm muted bold>
          SRC-SP · NOVEMBER 2026 TO DATE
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
          onPress={() => toast('Sent to the print dialog')}
        />
        <Button small variant="outline" title="Refresh" onPress={() => toast('Refreshed')} />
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
                onPress={() => setPickedLens(row[1])}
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
          <SectionHeader title="Reports" />
          <ScrollView bounces={false} overScrollMode="never"
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.strip}
            contentContainerStyle={styles.lensList}>
            {LINKED_REPORTS.map(row => (
              <Pressable
                key={row[1]}
                onPress={() => toast(row[1] + ' opens from the web version')}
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
          {isEmployee ? EMPLOYEE_NAME.toUpperCase() : lens.toUpperCase()}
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
            ? `Showing accounts owned by ${EMPLOYEE_NAME}.`
            : isCompany
            ? 'Showing the whole company.'
            : `Lens: ${lens} — ${lensRow[2]}.`}
        </AppText>
        <AppText sm muted style={styles.coverage}>
          Sales files cover Feb 2025 — 23 Nov 2026 · 2,98,579 billed lines across 21 months · served
          from cache · 24 month file(s) not read yet: Aug '22 … Jan '25
        </AppText>
      </Card>

      <SectionHeader title="Headline vitals" />
      <AppText mono sm muted bold style={styles.groupLabel}>
        THE MONEY · REVENUE · CHANNEL · REPEAT BUSINESS · RUN-RATE · NEW WINS
      </AppText>
      {VITALS.map((vital, index) => (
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
        {BASKET.map((item, index) => (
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

      <Card tint={1} style={styles.demoCard}>
        <AppText sm>
          Demo: figures are copied from your screenshot to show the layout. Only the headline values
          were visible for the Price & basket row, so those cards carry no detail rows. Nothing here
          is live, and the lenses and periods only change the labels.
          {isEmployee
            ? ' In this employee preview the figures are still the company demo values; they will be cut to the employee once real sales data and login are connected.'
            : ''}
        </AppText>
      </Card>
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
  demoCard: {padding: ms(10), marginTop: vs(12)},
});
