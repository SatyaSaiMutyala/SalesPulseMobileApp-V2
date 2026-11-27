import React from 'react';
import {StyleSheet, View} from 'react-native';
import {AppText, Card, Pill} from '../../../components/ui';
import {colors, fs, ms, s, vs} from '../../../theme';
import {
  CardHeader,
  Cell,
  FyChips,
  NoFigures,
  SectionProps,
  SubHeader,
  TODAY,
  fyLabel,
  rupees,
} from './helpers';

type Props = SectionProps & {fy: number; setFy: (fy: number) => void};

/** Tallest bar of the monthly chart, in design px. */
const BAR_MAX = 96;

/**
 * "Sales" tab.
 * `record.sal[]` = {fy, tot, m: [month, year, billed, 'YYYY-MM'][], tests: [name, billed, share %, samples][]}
 */
export function SalesSection({record, fy, setFy}: Props) {
  if (!record) {
    return <NoFigures />;
  }
  const year = record.sal.find((y: any) => y.fy === fy);
  const billedMonths: any[] = year.m.filter((m: any) => m[2] > 0);
  const monthlyAverage = billedMonths.length ? year.tot / billedMonths.length : 0;
  const peak = Math.max(1, ...year.m.map((m: any) => m[2]));
  const bestMonth = billedMonths.slice().sort((a, b) => b[2] - a[2])[0];
  const thisMonth = year.m.find((m: any) => m[3] === TODAY.slice(0, 7));

  return (
    <Card>
      <CardHeader
        title="Sales"
        subtitle="Monthly billing for the financial year chosen (April to March)"
        right={<Pill label="SAMPLE FIGURES" tone="warn" />}
      />
      <FyChips value={fy} onChange={setFy} />
      <View style={styles.wrapRow}>
        <Cell label={fyLabel(fy) + ' total'} value={rupees(year.tot)} />
        <Cell label="Monthly average" value={rupees(monthlyAverage)} />
        {thisMonth ? (
          <Cell label="This month so far" value={rupees(thisMonth[2])} />
        ) : (
          <Cell
            label="Best month"
            value={
              bestMonth
                ? bestMonth[0] + ' ' + bestMonth[1] + ' · ' + rupees(bestMonth[2])
                : ''
            }
          />
        )}
        <Cell label="Billing months" value={billedMonths.length + ' of 12'} />
      </View>

      <SubHeader title="Monthly billing" right={fyLabel(fy)} />
      <View style={styles.chart}>
        {year.m.map((m: any) => (
          <View key={m[3]} style={styles.chartColumn}>
            <AppText sm muted style={styles.chartValue}>
              {m[2] ? Math.round(m[2] / 1e3) + 'K' : ''}
            </AppText>
            <View
              style={[
                styles.chartBar,
                {
                  height: vs(Math.max(2, (m[2] / peak) * BAR_MAX)),
                  backgroundColor: m[2] ? colors.green : colors.line,
                },
              ]}
            />
            <AppText sm muted style={styles.chartMonth}>
              {m[0]}
            </AppText>
          </View>
        ))}
      </View>

      <SubHeader title="Where the billing comes from" right={fyLabel(fy)} />
      {year.tot ? (
        year.tests.map((test: any) => (
          <View key={test[0]} style={styles.test}>
            <View style={styles.between}>
              <AppText sm>{test[0]}</AppText>
              <AppText sm bold>
                {rupees(test[1])}
              </AppText>
            </View>
            <View style={styles.shareRow}>
              <View style={styles.track}>
                <View style={[styles.fill, {width: `${test[2]}%`}]} />
              </View>
              <AppText sm muted style={styles.shareText}>
                {test[2]}% · {test[3].toLocaleString('en-IN')} samples
              </AppText>
            </View>
          </View>
        ))
      ) : (
        <AppText sm muted>
          No billing in this financial year.
        </AppText>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  wrapRow: {flexDirection: 'row', flexWrap: 'wrap'},
  between: {flexDirection: 'row', justifyContent: 'space-between'},
  chart: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    height: vs(130),
    gap: ms(3),
  },
  chartColumn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    height: vs(130),
  },
  chartValue: {fontSize: fs(8)},
  chartBar: {width: '100%', borderRadius: ms(4)},
  chartMonth: {fontSize: fs(9)},
  test: {marginBottom: vs(8)},
  shareRow: {flexDirection: 'row', alignItems: 'center', gap: ms(8)},
  track: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.line,
  },
  fill: {height: 6, borderRadius: 3, backgroundColor: colors.green},
  shareText: {width: s(110), textAlign: 'right'},
});
