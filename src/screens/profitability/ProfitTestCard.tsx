import React from 'react';
import {StyleSheet, View} from 'react-native';
import {AppText, Card, Pill} from '../../components/ui';
import {colors, ms, vs} from '../../theme';
import {money, ProfitRow} from './profitCalc';
import {PROFIT_STATUS_LABEL, PROFIT_STATUS_TONE} from './profitabilityData';

/** One test's price, cost, margin, volume, revenue and profit. */
export function ProfitTestCard({row}: {row: ProfitRow}) {
  const priceLine: [string, string][] = [
    ['Cust price', money(row.price)],
    ['CPRT', money(row.cprt)],
    ['Margin', money(row.mg) + ' · ' + row.pct.toFixed(1) + '%'],
  ];
  const volumeLine: [string, string][] = [
    ['Vol/mo', row.vol.toLocaleString('en-IN')],
    ['Revenue', money(row.rev)],
    ['Profit', money(row.pro)],
  ];
  return (
    <Card style={styles.pad12}>
      <View style={styles.headRow}>
        <View style={styles.flex}>
          <AppText bold>{row.name}</AppText>
          <AppText sm mono muted>
            {row.code}
          </AppText>
        </View>
        <Pill
          label={PROFIT_STATUS_LABEL[row.st]}
          tone={PROFIT_STATUS_TONE[row.st]}
        />
      </View>
      <View style={styles.line1}>
        {priceLine.map(([label, value], index) => (
          <View key={label} style={index === 2 ? styles.wideCell : styles.flex}>
            <AppText sm muted>
              {label}
            </AppText>
            <AppText
              sm
              bold
              color={
                index === 2 && row.mg < 0
                  ? colors.bad
                  : index === 2 && row.pct >= 10
                  ? colors.ok
                  : colors.ink
              }>
              {value}
            </AppText>
          </View>
        ))}
      </View>
      <View style={styles.line2}>
        {volumeLine.map(([label, value], index) => (
          <View key={label} style={index === 2 ? styles.wideCell : styles.flex}>
            <AppText sm muted>
              {label}
            </AppText>
            <AppText
              sm
              bold
              color={index === 2 && row.pro < 0 ? colors.bad : colors.ink}>
              {value}
            </AppText>
          </View>
        ))}
      </View>
    </Card>
  );
}

/** Totals of the rows currently shown. */
export function ProfitTotalsCard({rows}: {rows: ProfitRow[]}) {
  const total = (key: 'pro' | 'rev' | 'vol') =>
    rows.reduce((sum, row) => sum + row[key], 0);
  return (
    <Card tint={1} style={styles.pad12}>
      <AppText bold>
        {rows.length} tests · margin{' '}
        {((total('pro') / total('rev')) * 100).toFixed(1)}%
      </AppText>
      <AppText sm>
        Volume {total('vol').toLocaleString('en-IN')} · revenue{' '}
        {money(total('rev'))} · profit {money(total('pro'))}
      </AppText>
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  wideCell: {flex: 1.4},
  pad12: {padding: ms(12)},
  headRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: ms(8),
  },
  line1: {flexDirection: 'row', gap: ms(8), marginTop: vs(8)},
  line2: {flexDirection: 'row', gap: ms(8), marginTop: vs(6)},
});
