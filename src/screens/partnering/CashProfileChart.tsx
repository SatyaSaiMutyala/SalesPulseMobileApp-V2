import React from 'react';
import {StyleSheet, View} from 'react-native';
import {AppText, Card} from '../../components/ui';
import {inrL} from '../../services/partnering';
import {colors, fs, ms, s, vs} from '../../theme';

const CHART_HEIGHT = vs(170);
/** Tallest EBITDA bar, as in the prototype (37.4 of a 170 chart). */
const MAX_BAR = CHART_HEIGHT * 0.22;
const DOT = s(4);
const PAYBACK_DOT = s(10);

const POSITIVE = '#9CC9B2';
const NEGATIVE = '#DDA9A3';
const PAYBACK = '#E9A23B';

const LEGEND: [string, string][] = [
  [POSITIVE, 'Monthly EBITDA positive'],
  [NEGATIVE, 'Monthly EBITDA negative'],
  [colors.deep, 'Cumulative cash'],
  [PAYBACK, 'Payback point'],
];

/** 36-month cash profile: monthly EBITDA bars around the zero line, cumulative cash as dots. */
export default function CashProfileChart({result}: {result: any}) {
  const months: any[] = result.mon;
  const cumulative = months.map(month => month.cum);
  const low = Math.min(0, ...cumulative, -result.inv);
  const high = Math.max(0, ...cumulative);
  const maxEbitda = Math.max(1, ...months.map(month => Math.abs(month.e)));
  const yOf = (value: number) => ((high - value) / (high - low || 1)) * CHART_HEIGHT;
  const zeroY = yOf(0);

  return (
    <Card style={styles.card}>
      <View style={styles.row}>
        <View style={styles.axis}>
          {[high, low + (2 * (high - low)) / 3, low + (high - low) / 3, low].map((value, index) => (
            <AppText key={index} sm muted style={styles.axisLabel}>
              {inrL(value).replace('₹', '')}
            </AppText>
          ))}
        </View>
        <View style={styles.plot}>
          <View style={[styles.zeroLine, {top: zeroY}]} />
          <View style={styles.columns}>
            {months.map(month => {
              const barHeight = Math.max(1, (Math.abs(month.e) / maxEbitda) * MAX_BAR);
              const isPayback = result.pay === month.k;
              const dot = isPayback ? PAYBACK_DOT : DOT;
              return (
                <View key={month.k} style={styles.column}>
                  <View
                    style={[
                      styles.bar,
                      {
                        height: barHeight,
                        top: month.e >= 0 ? zeroY - barHeight : zeroY,
                        backgroundColor: month.e >= 0 ? POSITIVE : NEGATIVE,
                      },
                    ]}
                  />
                  <View
                    style={[
                      styles.dot,
                      {
                        width: dot,
                        height: dot,
                        backgroundColor: isPayback ? PAYBACK : colors.deep,
                        borderWidth: isPayback ? 1.5 : 0,
                        top: yOf(month.cum) - dot / 2,
                      },
                    ]}
                  />
                </View>
              );
            })}
          </View>
        </View>
      </View>
      <View style={styles.monthsRow}>
        {['M1', 'M6', 'M12', 'M18', 'M24', 'M30', 'M36'].map(label => (
          <AppText key={label} sm muted style={styles.monthLabel}>
            {label}
          </AppText>
        ))}
      </View>
      <View style={styles.legend}>
        {LEGEND.map(([color, label]) => (
          <View key={label} style={styles.legendItem}>
            <View style={[styles.swatch, {backgroundColor: color}]} />
            <AppText sm muted style={styles.legendLabel}>
              {label}
            </AppText>
          </View>
        ))}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {padding: ms(10)},
  row: {flexDirection: 'row'},
  axis: {width: s(54), height: CHART_HEIGHT, justifyContent: 'space-between'},
  axisLabel: {fontSize: fs(10), textAlign: 'right', paddingRight: s(4)},
  plot: {flex: 1, height: CHART_HEIGHT},
  zeroLine: {position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: '#C9C3AE'},
  columns: {flexDirection: 'row', height: CHART_HEIGHT},
  column: {flex: 1, height: CHART_HEIGHT},
  bar: {position: 'absolute', left: '19%', right: '19%'},
  dot: {position: 'absolute', alignSelf: 'center', borderRadius: 99, borderColor: colors.white},
  monthsRow: {flexDirection: 'row', marginLeft: s(54), justifyContent: 'space-between'},
  monthLabel: {fontSize: fs(10)},
  legend: {flexDirection: 'row', flexWrap: 'wrap', gap: ms(10), marginTop: vs(8)},
  legendItem: {flexDirection: 'row', alignItems: 'center', gap: ms(4)},
  swatch: {width: s(10), height: s(10), borderRadius: 2},
  legendLabel: {fontSize: fs(11)},
});
