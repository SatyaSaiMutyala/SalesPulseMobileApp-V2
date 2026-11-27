import React, {useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {AppText, Card, Icon, Pill} from '../../components/ui';
import {inr, inrL, pctF, POL} from '../../services/partnering';
import {colors, fs, ms, vs} from '../../theme';

type Props = {result: any; scored: any; format: any[]};

/** Viability score, shown above every step, with the numbers, gates and score composition on demand. */
export default function ViabilityCard({result, scored, format}: Props) {
  const [showNumbers, setShowNumbers] = useState(false);

  // [label, value, basis, gate passed — null when the figure has no gate]
  const figures: [string, string, string, boolean | null][] = [
    ['Total investment', inrL(result.inv), 'capex + deposit + pre-op', null],
    ['Steady EBITDA / mo', inr(result.steadyE), 'at 100% ramp', result.steadyE >= 0],
    [
      'Cash payback',
      result.pay === null ? 'Never' : result.pay + ' mo',
      'policy ≤ ' + format[3] + ' mo',
      scored.gate[0][1],
    ],
    [
      'EBITDA breakeven',
      result.be === null ? 'Never' : 'Month ' + result.be,
      'policy ≤ ' + format[4] + ' mo',
      scored.gate[1][1],
    ],
    ['IRR (36 mo)', pctF(result.irr), 'hurdle 25%', scored.gate[2][1]],
    ['NPV @ 18%', inrL(result.npv), '36-month horizon', scored.gate[3][1]],
  ];
  const composition: [string, number, number][] = [
    ['Financial', scored.fin, 40],
    ['Market & catchment', scored.mk, 25],
    ['Strategic fit', scored.st, 20],
    ['Risk & execution', scored.rk, 15],
  ];

  return (
    <Card style={styles.card}>
      <View style={styles.head}>
        <AppText mono sm muted bold>
          VIABILITY SCORE
        </AppText>
        <Pill
          label={scored.verdict}
          tone={scored.verdict === 'Within policy' || scored.verdict === 'Strong case' ? 'ok' : 'bad'}
        />
      </View>
      <View style={styles.totalRow}>
        <AppText xl style={styles.total}>
          {scored.tot}
        </AppText>
        <AppText muted style={styles.outOf}>
          /100
        </AppText>
      </View>
      <View style={styles.track}>
        <View
          style={[
            styles.trackFill,
            {
              backgroundColor: scored.tot >= 75 ? colors.ok : scored.tot >= POL.min ? colors.gold : colors.bad,
              width: `${scored.tot}%`,
            },
          ]}
        />
      </View>
      <AppText sm muted>
        {scored.msg}
      </AppText>
      <Pressable onPress={() => setShowNumbers(!showNumbers)} style={styles.toggle}>
        <AppText sm bold color={colors.green}>
          {showNumbers ? 'Hide the numbers' : 'Show the numbers, gates and score composition'}
        </AppText>
        <Icon name={showNumbers ? 'chevron-up' : 'chevron-down'} size={16} color={colors.green} />
      </Pressable>
      {showNumbers && (
        <>
          <View style={styles.figures}>
            {figures.map(([label, value, basis, passed]) => (
              <View key={label} style={styles.figure}>
                <AppText mono sm muted style={styles.figureLabel}>
                  {String(label).toUpperCase()}
                </AppText>
                <AppText bold color={passed === null ? colors.ink : passed ? colors.ok : colors.bad}>
                  {value}
                </AppText>
                <AppText sm muted style={styles.small}>
                  {basis}
                </AppText>
              </View>
            ))}
          </View>
          <View style={styles.gates}>
            {scored.gate.map((gate: any[]) => (
              <View key={gate[0]} style={styles.gateRow}>
                <Icon
                  name={gate[1] ? 'checkmark-circle' : 'close-circle'}
                  color={gate[1] ? colors.ok : colors.bad}
                  size={18}
                />
                <AppText sm style={styles.flex}>
                  {gate[0]}
                </AppText>
                <AppText sm bold>
                  {gate[2]}
                </AppText>
              </View>
            ))}
          </View>
          <AppText mono sm muted bold style={styles.compositionTitle}>
            SCORE COMPOSITION
          </AppText>
          {composition.map(([label, points, max]) => (
            <View key={label} style={styles.part}>
              <View style={styles.between}>
                <AppText sm>{label}</AppText>
                <AppText sm bold>
                  {points} / {max}
                </AppText>
              </View>
              <View style={styles.partTrack}>
                <View style={[styles.partFill, {width: `${(points / max) * 100}%`}]} />
              </View>
            </View>
          ))}
          <AppText sm muted style={styles.small}>
            Scoring weights are placeholders until Finance confirms them.
          </AppText>
          <View style={styles.breakeven}>
            <AppText sm>
              <AppText sm bold>
                Volume needed to break even:
              </AppText>{' '}
              {result.bePpd === null ? 'not reachable' : result.bePpd + ' patients/day'} against{' '}
              {Math.round(result.ppd)} in the plan. Contribution is {inr(result.con)} per patient (
              {result.rpp > 0 ? Math.round((result.con / result.rpp) * 100) : 0}% of realised revenue).
            </AppText>
          </View>
        </>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  card: {padding: ms(12)},
  head: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'},
  totalRow: {flexDirection: 'row', alignItems: 'flex-end', gap: ms(4)},
  total: {fontSize: fs(34)},
  outOf: {marginBottom: vs(6)},
  track: {height: 8, borderRadius: 4, backgroundColor: colors.line, marginVertical: vs(6)},
  trackFill: {height: 8, borderRadius: 4},
  toggle: {flexDirection: 'row', alignItems: 'center', gap: ms(6), marginTop: vs(8)},
  figures: {flexDirection: 'row', flexWrap: 'wrap', marginTop: vs(8)},
  figure: {width: '50%', paddingVertical: vs(6)},
  figureLabel: {fontSize: fs(10.5)},
  small: {fontSize: fs(11.5)},
  gates: {borderTopWidth: 1, borderColor: colors.line, paddingTop: vs(6)},
  gateRow: {flexDirection: 'row', gap: ms(8), paddingVertical: vs(4), alignItems: 'center'},
  compositionTitle: {marginTop: vs(8), marginBottom: vs(4)},
  part: {marginBottom: vs(6)},
  between: {flexDirection: 'row', justifyContent: 'space-between'},
  partTrack: {height: 6, borderRadius: 3, backgroundColor: colors.line},
  partFill: {height: 6, borderRadius: 3, backgroundColor: colors.green},
  breakeven: {backgroundColor: '#F7F4EA', borderRadius: ms(10), padding: ms(10), marginTop: vs(8)},
});
