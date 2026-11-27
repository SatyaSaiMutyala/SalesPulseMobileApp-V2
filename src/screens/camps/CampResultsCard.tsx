import React from 'react';
import {StyleSheet, View} from 'react-native';
import {AppText, Pill} from '../../components/ui';
import {aCalc, fmt, INR, NUM, PAYM, tn} from '../../services/camps';
import {colors, s, vs} from '../../theme';
import {ActionButton, SectionCard, StatTile} from './CampParts';

/** Difference between expected and actual, e.g. "+12 (+8%)"; a dash when both are zero. */
function Delta({expected, actual, money}: {expected: number; actual: number; money?: boolean}) {
  const diff = actual - expected;
  if (!expected && !diff) {
    return (
      <AppText sm muted>
        –
      </AppText>
    );
  }
  const pct = expected ? Math.round((diff / expected) * 100) : 0;
  return (
    <AppText sm bold color={diff >= 0 ? colors.ok : colors.bad}>
      {diff >= 0 ? '+' : '−'}
      {money ? INR(Math.abs(diff)) : NUM(Math.abs(diff))}
      {expected ? ' (' + (diff >= 0 ? '+' : '−') + Math.abs(pct) + '%)' : ''}
    </AppText>
  );
}

type CompareRowProps = {label: string; expected: number; actual: number; money?: boolean; bold?: boolean};

function CompareRow({label, expected, actual, money, bold}: CompareRowProps) {
  return (
    <View style={styles.compare}>
      <AppText sm bold={bold}>
        {label}
      </AppText>
      <View style={styles.compareFigures}>
        <AppText sm muted style={styles.flex}>
          Expected {money ? INR(expected) : NUM(expected)}
        </AppText>
        <AppText sm bold style={styles.flex}>
          Actual {money ? INR(actual) : NUM(actual)}
        </AppText>
        <Delta expected={expected} actual={actual} money={money} />
      </View>
    </View>
  );
}

type Props = {
  camp: any;
  /** Expected figures from the camps service */
  fin: any;
  isApprover: boolean;
  onEdit: () => void;
};

/** Recorded results of a held camp against what was expected, with the settlement by payment method. */
export function CampResultsCard({camp, fin, isApprover, onEdit}: Props) {
  const actuals = camp.act;
  const totals = actuals ? aCalc(actuals) : null;
  if (!actuals || !totals) {
    return null;
  }
  const expectedTests = camp.lines.reduce((sum: number, line: any) => sum + (+line.vol || 0), 0);
  const amountDiff = totals.amt - fin.cv;
  const amountSign = amountDiff >= 0 ? '+' : '−';

  return (
    <SectionCard title="Camp results: expected and actual" icon="stats-chart">
      <View style={styles.held}>
        <Pill label={'Held ' + fmt(actuals.held)} tone="ok" />
      </View>
      <View style={styles.tiles}>
        <StatTile
          label="Camp amount"
          value={INR(totals.amt)}
          sub={
            amountSign +
            INR(Math.abs(amountDiff)) +
            (fin.cv ? ' (' + amountSign + Math.abs(Math.round((amountDiff / fin.cv) * 100)) + '%)' : '') +
            ' vs expected'
          }
        />
        <StatTile
          label="Received"
          value={INR(totals.rc)}
          sub={(totals.amt ? Math.round((totals.rc / totals.amt) * 100) : 0) + '% of the amount'}
        />
        <StatTile
          hot={totals.out > 0}
          neg={totals.out > 0}
          label="Outstanding"
          value={INR(totals.out)}
          sub={totals.out > 0 ? 'still to collect' : 'fully collected'}
        />
      </View>
      <CompareRow label="Footfall" expected={camp.footfall} actual={+actuals.footfall || 0} />
      <CompareRow label="Samples collected" expected={camp.samples} actual={+actuals.samples || 0} />
      {actuals.lines.map((line: any) => {
        const planned = camp.lines.find((campLine: any) => campLine.n === line.n) || {vol: 0};
        return (
          <CompareRow
            key={line.n}
            label={'Tests: ' + tn(line.n)}
            expected={+planned.vol || 0}
            actual={+line.vol || 0}
          />
        );
      })}
      <CompareRow bold label="Total tests" expected={expectedTests} actual={totals.tv} />
      <CompareRow bold money label="Total camp amount" expected={fin.cv} actual={totals.amt} />
      <AppText bold style={styles.methodsTitle}>
        Received by method
      </AppText>
      {PAYM.map(method => {
        const amount = +(actuals.recv || {})[method] || 0;
        return (
          <View key={method} style={styles.method}>
            <AppText sm style={styles.flex}>
              {method}
            </AppText>
            <AppText sm bold style={styles.methodAmount}>
              {INR(amount)}
            </AppText>
            <AppText sm muted style={styles.methodShare}>
              {totals.rc ? Math.round((amount / totals.rc) * 100) : 0}%
            </AppText>
          </View>
        );
      })}
      <View style={styles.method}>
        <AppText sm bold style={styles.flex}>
          Total received
        </AppText>
        <AppText sm bold style={styles.methodAmount}>
          {INR(totals.rc)}
        </AppText>
        <View style={styles.methodSpacer} />
      </View>
      {!!actuals.note && (
        <AppText sm style={styles.footnote}>
          <AppText sm bold>
            Note:
          </AppText>{' '}
          {actuals.note}
        </AppText>
      )}
      <AppText sm muted style={styles.footnote}>
        Recorded by {actuals.by}, {actuals.at}.
      </AppText>
      {!isApprover && (
        <View style={styles.edit}>
          <ActionButton title="Edit results" onPress={onEdit} />
        </View>
      )}
    </SectionCard>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  held: {marginBottom: vs(8)},
  tiles: {flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between'},
  compare: {paddingVertical: vs(8), borderTopWidth: 1, borderColor: colors.line},
  compareFigures: {flexDirection: 'row', marginTop: vs(2)},
  methodsTitle: {marginTop: vs(14), marginBottom: vs(4)},
  method: {flexDirection: 'row', paddingVertical: vs(6), borderTopWidth: 1, borderColor: colors.line},
  methodAmount: {width: s(90), textAlign: 'right'},
  methodShare: {width: s(50), textAlign: 'right'},
  methodSpacer: {width: s(50)},
  footnote: {marginTop: vs(10)},
  edit: {marginTop: vs(8), alignItems: 'flex-start'},
});
