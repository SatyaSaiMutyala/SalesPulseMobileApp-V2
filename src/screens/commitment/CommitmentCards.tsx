import React from 'react';
import {StyleSheet, View} from 'react-native';
import {AppText, Card, Pill} from '../../components/ui';
import {colors, ms, vs} from '../../theme';
import {
  money,
  Recommendation,
  ValueTotals,
  VolumeCommitment,
} from './commitmentCalc';
import {STATUS_COLOR, STATUS_LABEL, STATUS_TONE} from './commitmentData';

/** One test-volume commitment: prices, target vs actual, pace bar and projection. */
export function VolumeCommitmentCard({
  item,
  showCustomer,
}: {
  item: VolumeCommitment;
  showCustomer: boolean;
}) {
  const stats: [string, string][] = [
    ['Target', item.target.toLocaleString('en-IN')],
    ['Actual', item.actual.toLocaleString('en-IN')],
    ['Run-rate', item.runRate.toFixed(1) + '/day'],
    ['Needed', item.needed.toFixed(1) + '/day'],
  ];
  return (
    <Card style={styles.pad12}>
      <View style={styles.headRow}>
        <View style={styles.flex}>
          <AppText bold>{item.name}</AppText>
          {showCustomer && (
            <AppText sm muted>
              {item.customer.name}
            </AppText>
          )}
        </View>
        <Pill label={STATUS_LABEL[item.status]} tone={STATUS_TONE[item.status]} />
      </View>
      <AppText sm muted style={styles.mt4}>
        L2L ₹{item.l2l} · special ₹{item.special} ·{' '}
        {Math.round(100 * (1 - item.special / item.l2l))}% off · commit{' '}
        {item.monthly.toLocaleString('en-IN')}/mo
      </AppText>
      <View style={styles.statRow}>
        {stats.map(([label, value]) => (
          <View key={label} style={styles.flex}>
            <AppText sm muted>
              {label}
            </AppText>
            <AppText sm bold>
              {value}
            </AppText>
          </View>
        ))}
      </View>
      <View style={styles.track}>
        <View
          style={[
            styles.fill,
            {
              backgroundColor: STATUS_COLOR[item.status],
              width: `${Math.min(100 * item.pct, 100)}%`,
            },
          ]}
        />
      </View>
      <AppText sm style={styles.mt4}>
        Projected {Math.round(item.projected).toLocaleString('en-IN')} (
        {Math.round(100 * item.pct)}%) · billed {money(item.billed)} · discount
        given {money(item.discount)}
      </AppText>
    </Card>
  );
}

/** Combined business-value commitment with the tolerance bar and billing split. */
export function BusinessValueCard({
  totals,
  hasCommitments,
  tolerancePct,
  empty,
}: {
  totals: ValueTotals;
  hasCommitments: boolean;
  tolerancePct: number;
  empty: boolean;
}) {
  if (!hasCommitments) {
    return (
      <Card>
        <AppText sm muted>
          No business-value commitment{empty ? 's yet' : ' for this customer'}.
        </AppText>
      </Card>
    );
  }
  const figures: [string, string][] = [
    ['Committed', money(totals.committed)],
    ['Billed to date', money(totals.billed)],
    ['Run-rate', money(totals.runRate) + '/day'],
    ['Needed from now', money(totals.needed) + '/day'],
  ];
  return (
    <Card>
      <View style={styles.pillRow}>
        <Pill
          label={STATUS_LABEL[totals.status]}
          tone={STATUS_TONE[totals.status]}
        />
      </View>
      <AppText sm muted>
        {money(totals.committed)} for this period against the agreed rate card.
        Counts net billed value after discount; excludes cancellations, refunds
        and HLM billing. Billing for tests with their own volume commitment
        counts here too.
      </AppText>
      <View style={styles.figureGrid}>
        {figures.map(([label, value]) => (
          <View key={label} style={styles.figure}>
            <AppText sm muted>
              {label}
            </AppText>
            <AppText bold>{value}</AppText>
          </View>
        ))}
      </View>
      <View style={styles.spread}>
        <AppText sm>Projected period-end {money(totals.projected)}</AppText>
        <AppText sm bold>
          {Math.round(100 * totals.pct)}% of commitment
        </AppText>
      </View>
      <View style={styles.bigTrack}>
        <View
          style={[
            styles.bigFill,
            {
              backgroundColor: STATUS_COLOR[totals.status],
              width: `${Math.min(100 * totals.pct, 100)}%`,
            },
          ]}
        />
        <View style={[styles.toleranceMark, {left: `${tolerancePct}%`}]} />
      </View>
      <View style={styles.spread}>
        <AppText sm muted>
          ₹0
        </AppText>
        <AppText sm muted>
          Tolerance {tolerancePct}%
        </AppText>
        <AppText sm muted>
          {money(totals.committed)}
        </AppText>
      </View>
      <AppText mono sm muted bold style={styles.sourceLabel}>
        WHERE THE BILLING CAME FROM
      </AppText>
      <View style={styles.sourceBar}>
        <View
          style={[
            styles.sourceTests,
            {
              width: `${
                totals.billed ? (totals.testBilled / totals.billed) * 100 : 0
              }%`,
            },
          ]}
        />
        <View style={styles.sourceOther} />
      </View>
      <AppText sm style={styles.mt4}>
        Tests with own volume commitment {money(totals.testBilled)}
      </AppText>
      <AppText sm>Other tests {money(totals.billed - totals.testBilled)}</AppText>
    </Card>
  );
}

/** Bar per closed period, coloured against 100% and the tolerance. */
export function CommitmentHistoryCard({
  history,
  tolerancePct,
}: {
  history: [string, number][];
  tolerancePct: number;
}) {
  return (
    <Card>
      {history.length ? (
        <>
          <View style={styles.chart}>
            {history.map(([label, pct]) => (
              <View key={label} style={styles.chartCol}>
                <AppText sm bold>
                  {Math.round(pct)}%
                </AppText>
                <View
                  style={[
                    styles.chartBar,
                    {
                      height: vs((Math.min(pct, 130) / 130) * 130),
                      backgroundColor:
                        pct >= 100
                          ? STATUS_COLOR.g
                          : pct >= tolerancePct
                          ? STATUS_COLOR.w
                          : STATUS_COLOR.r,
                    },
                  ]}
                />
                <AppText sm muted>
                  {label}
                </AppText>
              </View>
            ))}
          </View>
          <AppText sm muted style={styles.mt6}>
            Tolerance line at {tolerancePct}%. Green ≥ 100%, amber inside
            tolerance, red below.
          </AppText>
        </>
      ) : (
        <AppText sm muted>
          No closed periods yet.
        </AppText>
      )}
    </Card>
  );
}

export function RecommendationsCard({items}: {items: Recommendation[]}) {
  return (
    <Card>
      {items.length ? (
        items.slice(0, 6).map(([status, heading, body], index) => (
          <View
            key={index}
            style={[styles.recRow, {borderTopWidth: index ? 1 : 0}]}>
            <Pill
              label={
                status === 'r' ? 'Act now' : status === 'w' ? 'Watch' : 'On track'
              }
              tone={STATUS_TONE[status]}
            />
            <AppText bold sm style={styles.mt4}>
              {heading}
            </AppText>
            <AppText sm muted>
              {body}
            </AppText>
          </View>
        ))
      ) : (
        <>
          <AppText bold>Nothing to act on</AppText>
          <AppText sm muted>
            Recommendations appear here once a special price is approved with a
            commitment.
          </AppText>
        </>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  pad12: {padding: ms(12)},
  mt4: {marginTop: vs(4)},
  mt6: {marginTop: vs(6)},
  headRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: ms(8),
  },
  statRow: {flexDirection: 'row', gap: ms(8), marginTop: vs(8)},
  track: {
    height: vs(6),
    borderRadius: ms(3),
    backgroundColor: colors.line,
    marginTop: vs(8),
  },
  fill: {height: vs(6), borderRadius: ms(3)},
  pillRow: {flexDirection: 'row', justifyContent: 'flex-end'},
  figureGrid: {flexDirection: 'row', flexWrap: 'wrap', marginTop: vs(8)},
  figure: {width: '50%', marginBottom: vs(6)},
  spread: {flexDirection: 'row', justifyContent: 'space-between'},
  bigTrack: {
    height: vs(10),
    borderRadius: ms(5),
    backgroundColor: colors.line,
    marginVertical: vs(4),
  },
  bigFill: {height: vs(10), borderRadius: ms(5)},
  toleranceMark: {
    position: 'absolute',
    top: vs(-3),
    width: 2,
    height: vs(16),
    backgroundColor: colors.ink,
  },
  sourceLabel: {marginTop: vs(12), marginBottom: vs(4)},
  sourceBar: {
    flexDirection: 'row',
    height: vs(10),
    borderRadius: ms(5),
    overflow: 'hidden',
  },
  sourceTests: {backgroundColor: '#2A6A4E'},
  sourceOther: {flex: 1, backgroundColor: '#E9A23B'},
  chart: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    height: vs(170),
    gap: ms(10),
  },
  chartCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    height: vs(170),
  },
  chartBar: {width: '100%', borderRadius: ms(6)},
  recRow: {paddingVertical: vs(8), borderColor: colors.line},
});
