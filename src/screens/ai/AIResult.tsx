import React from 'react';
import {DimensionValue, StyleSheet, View} from 'react-native';
import {AppText} from '../../components/ui';
import {aiAnalysis} from '../../data';
import {colors, fs, ms, vs} from '../../theme';

export type AIFilters = {p: string; l: string; m: string};

/** A question row from the data: [title, description, chart spec, glyph]. */
export type AIQuestion = [string, string, string, string];

const PERIOD_FACTOR = aiAnalysis.PM;
const LAB_FACTOR = aiAnalysis.LM;
const MANAGER_FACTOR = aiAnalysis.SM;

/** Company-wide revenue for "This month"; every sample figure scales from it. */
const BASE_MONTH = 426e4;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const money = (value: number) =>
  value >= 1e7
    ? '₹' + (value / 1e7).toFixed(2) + ' Cr'
    : value >= 1e5
    ? '₹' + (value / 1e5).toFixed(1) + ' L'
    : value >= 1e3
    ? '₹' + (value / 1e3).toFixed(1) + ' K'
    : '₹' + Math.round(value);

/**
 * Seeded pseudo-random generator, so a question with the same filters always
 * draws the same sample numbers (and "Re-run" with new filters draws new ones).
 */
function seededRandom(seed: string) {
  let state = 0;
  for (const ch of seed) {
    state = (Math.imul(state, 31) + ch.charCodeAt(0)) >>> 0;
  }
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

type MeterProps = {name: string; width: number; value: string; color?: string};

/** Labelled horizontal bar; `width` is a percentage. */
function Meter({name, width, value, color}: MeterProps) {
  return (
    <View style={styles.meter}>
      <View style={styles.meterHead}>
        <AppText sm>{name}</AppText>
        <AppText sm bold>
          {value}
        </AppText>
      </View>
      <View style={styles.meterTrack}>
        <View
          style={[
            styles.meterFill,
            {backgroundColor: color || colors.green, width: (width + '%') as DimensionValue},
          ]}
        />
      </View>
    </View>
  );
}

type Props = {question: AIQuestion; filters: AIFilters};

/** The answer body for one asked question, drawn from seeded sample numbers. */
export function AIResult({question, filters}: Props) {
  const random = seededRandom(question[0] + filters.p + filters.l + filters.m);
  const spec = question[2];
  const kind = spec.split(':')[0];
  const scoped =
    BASE_MONTH * PERIOD_FACTOR[filters.p] * LAB_FACTOR[filters.l] * MANAGER_FACTOR[filters.m];

  if (kind === 'kpi') {
    const scope = LAB_FACTOR[filters.l] * MANAGER_FACTOR[filters.m];
    const tiles: [string, number][] = [
      ['Today', 191700 * scope],
      ['This month', BASE_MONTH * scope],
      ['This quarter', 13206e3 * scope],
      ['This financial year', 40044e3 * scope],
    ];
    return (
      <>
        <View style={styles.tiles}>
          {tiles.map(([label, amount], index) => (
            <View key={label} style={[styles.tile, {backgroundColor: colors.tint[index % 4]}]}>
              <AppText sm muted>
                {label}
              </AppText>
              <AppText bold lg>
                {money(amount * (0.96 + 0.08 * random()))}
              </AppText>
            </View>
          ))}
        </View>
        <AppText sm muted style={styles.note}>
          Always full financial year, whatever the period filter says.
        </AppText>
      </>
    );
  }

  if (kind === 'line' || kind === 'bars') {
    const isLine = kind === 'line';
    const count = isLine
      ? filters.p === 'Today'
        ? 12
        : filters.p === 'This week'
        ? 7
        : filters.p === 'This month'
        ? 23
        : 30
      : 11;
    const points = Array.from({length: count}, (_, i) =>
      isLine
        ? 1 + 0.25 * Math.sin(i / 2) + 0.35 * random() + 0.012 * i
        : 0.7 + 0.03 * i + 0.3 * random(),
    );
    const max = Math.max(...points);
    const floor = isLine ? 0.85 * Math.min(...points) : 0;
    return (
      <>
        <View style={[styles.chart, {gap: ms(isLine ? 1 : 4)}]}>
          {points.map((point, i) => (
            <View key={i} style={styles.chartColumn}>
              {isLine ? (
                <View
                  style={[
                    styles.linePoint,
                    {height: vs(Math.max(3, ((point - floor) / (max - floor)) * 112))},
                  ]}>
                  <View style={styles.lineCap} />
                  <View style={styles.lineFill} />
                </View>
              ) : (
                <View
                  style={[
                    styles.bar,
                    {
                      height: vs((point / max) * 104),
                      backgroundColor: i === count - 1 ? colors.gold : colors.green,
                    },
                  ]}
                />
              )}
              {!isLine && (
                <AppText sm muted style={styles.barLabel}>
                  {MONTHS[i]}
                </AppText>
              )}
            </View>
          ))}
        </View>
        <AppText sm muted style={styles.note}>
          {isLine
            ? `Sample trend over ${count} points, ending ${
                points[count - 1] > points[0] ? 'higher' : 'lower'
              } than it started.`
            : 'Latest month highlighted in gold.'}
        </AppText>
      </>
    );
  }

  if (kind === 'pace') {
    const pace = Math.round(0.72 * (0.96 + 0.1 * random()) * 100);
    return (
      <>
        <Meter name="Month elapsed" width={72} value="72%" color="#C9D6CE" />
        <Meter
          name="Target pace reached"
          width={pace}
          value={pace + '%'}
          color={pace >= 72 ? '#2A6A4E' : '#C0392B'}
        />
        <AppText sm muted>
          {pace >= 72
            ? 'Ahead of the run rate needed to finish the month.'
            : 'Behind the run rate needed to finish the month.'}
        </AppText>
      </>
    );
  }

  if (kind === 'cmp') {
    const selected = scoped;
    const comparison = scoped * (0.9 + 0.2 * random());
    const change = 100 * (selected / comparison - 1);
    return (
      <>
        <Meter
          name="Selected period"
          width={selected >= comparison ? 100 : (selected / comparison) * 100}
          value={money(selected)}
        />
        <Meter
          name="Comparison"
          width={comparison >= selected ? 100 : (comparison / selected) * 100}
          value={money(comparison)}
          color="#9BB5A7"
        />
        <AppText sm>
          <AppText sm bold color={change >= 0 ? colors.ok : colors.bad}>
            {change >= 0 ? '▲' : '▼'} {Math.abs(change).toFixed(1)}%
          </AppText>
          {' against the comparison.'}
        </AppText>
      </>
    );
  }

  // Everything else is a ranked breakdown: "<kind>:Name A|Name B|...".
  const names = spec.split(':')[1].split('|');
  const weights = names.map((_, i) => (names.length - i) * (0.7 + 0.6 * random()));
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  const top = Math.max(...weights);
  return (
    <>
      {names.map((name, i) => (
        <Meter
          key={name}
          name={name}
          width={(weights[i] / top) * 100}
          value={money((scoped * weights[i]) / total)}
        />
      ))}
      <AppText sm muted>
        {names[weights.indexOf(top)]} leads with {((top / total) * 100).toFixed(0)}% of the total.
      </AppText>
    </>
  );
}

const styles = StyleSheet.create({
  meter: {marginBottom: vs(7)},
  meterHead: {flexDirection: 'row', justifyContent: 'space-between'},
  meterTrack: {height: vs(7), borderRadius: ms(4), backgroundColor: colors.line},
  meterFill: {height: vs(7), borderRadius: ms(4)},
  tiles: {flexDirection: 'row', flexWrap: 'wrap', gap: ms(8)},
  tile: {width: '47%', borderRadius: ms(12), padding: ms(10)},
  note: {marginTop: vs(8)},
  chart: {flexDirection: 'row', alignItems: 'flex-end', height: vs(120)},
  chartColumn: {flex: 1, height: vs(120), justifyContent: 'flex-end'},
  linePoint: {justifyContent: 'flex-start'},
  lineCap: {height: vs(5), borderRadius: ms(3), backgroundColor: colors.green},
  lineFill: {flex: 1, backgroundColor: colors.okBg},
  bar: {borderRadius: ms(4)},
  barLabel: {fontSize: fs(8), textAlign: 'center'},
});
