import React from 'react';
import {StyleSheet, View} from 'react-native';
import {AppText, Card} from '../../components/ui';
import {colors, ms, vs} from '../../theme';
import {INR} from '../../utils/format';
import {CONSISTENCY_BONUS, PRODUCT_RATES, TIERS} from './incentiveHelpers';
import {Heading} from './IncentiveParts';

/** Rate tables: target tier ladder, per-test amounts and the consistency bonus. */
export default function HowItIsCalculated({target}: {target: number}) {
  const sections: [string, string, string[][]][] = [
    [
      'Monthly target',
      `A share of the month’s sales, set by how much of the ${INR(target)} target is reached.`,
      TIERS.map(tier => [tier[2], tier[3].replace(' of sales', '')]),
    ],
    [
      'Product based',
      'A fixed amount for every test sold from the focus list.',
      PRODUCT_RATES.map(rate => [rate[0], INR(rate[1])]),
    ],
    [
      'Consistency',
      'A flat bonus when all three months of the quarter reach 100% of the monthly target.',
      [
        ['Bonus', INR(CONSISTENCY_BONUS)],
        ['Condition', '3 of 3 months'],
      ],
    ],
  ];
  return (
    <>
      <Heading title="How it is calculated" sub="Paid once a quarter" />
      <View style={styles.warning}>
        <AppText sm color="#7A4800">
          <AppText sm bold color="#7A4800">
            Assumed rates.
          </AppText>{' '}
          The target tiers, per-test amounts and consistency bonus below are placeholders for
          this layout. Replace them with the approved incentive policy.
        </AppText>
      </View>
      {sections.map(([title, description, rows]) => (
        <Card key={title} style={styles.card}>
          <AppText bold>{title}</AppText>
          <AppText sm muted style={styles.description}>
            {description}
          </AppText>
          {rows.map(row => (
            <View key={row[0]} style={styles.row}>
              <AppText sm style={styles.flex}>
                {row[0]}
              </AppText>
              <AppText sm bold>
                {row[1]}
              </AppText>
            </View>
          ))}
        </Card>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  warning: {
    backgroundColor: '#FFF3D9',
    borderWidth: 1,
    borderColor: '#F0C46E',
    borderRadius: ms(12),
    padding: ms(12),
    marginBottom: vs(10),
  },
  card: {padding: ms(12)},
  description: {marginBottom: vs(6)},
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: vs(6),
    borderTopWidth: 1,
    borderColor: colors.line,
  },
});
