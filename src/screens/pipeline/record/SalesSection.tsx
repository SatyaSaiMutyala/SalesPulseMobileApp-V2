import React from 'react';
import {StyleSheet, View} from 'react-native';
import {AppText, Button, Card, Skeleton} from '../../../components/ui';
import {useAccountSalesQuery} from '../../../features/accounts/accountFiguresApi';
import {colors, fs, ms, s, vs} from '../../../theme';
import {CardHeader, Cell, FyChips, SectionProps, SubHeader, fyLabel, rupees} from './helpers';

type Props = SectionProps & {fy: number; setFy: (fy: number) => void};

/** Tallest bar of the monthly chart, in design px. */
const BAR_MAX = 96;

/**
 * "Sales" tab: the account's monthly billing for a financial year, and the tests it comes from.
 * The figures are the server's (features/accounts/accountFiguresApi.ts → billing feed).
 */
export function SalesSection({lead, fy, setFy}: Props) {
  const {data: year, isFetching, isError, refetch} = useAccountSalesQuery({leadNo: lead.id, fy});
  const peak = year ? Math.max(1, ...year.months.map(month => month.v)) : 1;

  return (
    <Card>
      <CardHeader title="Sales" subtitle="Monthly billing for the financial year chosen (April to March)" />
      <FyChips value={fy} onChange={setFy} />
      {!year || (isFetching && year.fy !== fy) ? (
        isError ? (
          <>
            <AppText sm muted style={styles.gapBelow}>
              The sales figures could not be loaded.
            </AppText>
            <Button small variant="outline" title="Try again" onPress={refetch} />
          </>
        ) : (
          <Skeleton kind="lines" count={5} />
        )
      ) : (
        <>
          {!year.has_data && (
            <AppText sm muted style={styles.gapBelow}>
              No billing has been received for this customer yet.
            </AppText>
          )}
          <View style={styles.wrapRow}>
            <Cell label={fyLabel(fy) + ' total'} value={rupees(year.total)} />
            <Cell label="Monthly average" value={rupees(year.average)} />
            {year.this_month !== null ? (
              <Cell label="This month so far" value={rupees(year.this_month)} />
            ) : (
              <Cell label="Best month" value={year.best ? `${year.best.k} ${year.best.y} · ${rupees(year.best.v)}` : ''} />
            )}
            <Cell label="Billing months" value={year.billing_months + ' of 12'} />
          </View>

          <SubHeader title="Monthly billing" right={fyLabel(fy)} />
          <View style={styles.chart}>
            {year.months.map(month => (
              <View key={month.key} style={styles.chartColumn}>
                <AppText sm muted style={styles.chartValue}>
                  {month.v ? Math.round(month.v / 1e3) + 'K' : ''}
                </AppText>
                <View
                  style={[
                    styles.chartBar,
                    {height: vs(Math.max(2, (month.v / peak) * BAR_MAX)), backgroundColor: month.v ? colors.green : colors.line},
                  ]}
                />
                <AppText sm muted style={styles.chartMonth}>
                  {month.k}
                </AppText>
              </View>
            ))}
          </View>

          <SubHeader title="Where the billing comes from" right={fyLabel(fy)} />
          {year.tests.length ? (
            year.tests.map(test => (
              <View key={test.n} style={styles.test}>
                <View style={styles.between}>
                  <AppText sm style={styles.flex}>
                    {test.n}
                  </AppText>
                  <AppText sm bold>
                    {rupees(test.v)}
                  </AppText>
                </View>
                <View style={styles.shareRow}>
                  <View style={styles.track}>
                    <View style={[styles.fill, {width: `${Math.min(100, test.share)}%`}]} />
                  </View>
                  <AppText sm muted style={styles.shareText}>
                    {`${test.share}% · ${test.c.toLocaleString('en-IN')} samples`}
                  </AppText>
                </View>
              </View>
            ))
          ) : (
            <AppText sm muted>
              No billing in this financial year.
            </AppText>
          )}
        </>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  gapBelow: {marginBottom: vs(8)},
  wrapRow: {flexDirection: 'row', flexWrap: 'wrap'},
  between: {flexDirection: 'row', justifyContent: 'space-between', gap: ms(8)},
  chart: {flexDirection: 'row', alignItems: 'flex-end', height: vs(130), gap: ms(3)},
  chartColumn: {flex: 1, alignItems: 'center', justifyContent: 'flex-end', height: vs(130)},
  chartValue: {fontSize: fs(8)},
  chartBar: {width: '100%', borderRadius: ms(4)},
  chartMonth: {fontSize: fs(9)},
  test: {marginBottom: vs(8)},
  shareRow: {flexDirection: 'row', alignItems: 'center', gap: ms(8)},
  track: {flex: 1, height: 6, borderRadius: 3, backgroundColor: colors.line},
  fill: {height: 6, borderRadius: 3, backgroundColor: colors.green},
  shareText: {width: s(110), textAlign: 'right'},
});
