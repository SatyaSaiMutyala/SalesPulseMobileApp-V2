import React from 'react';
import {Pressable, ScrollView, StyleSheet, View} from 'react-native';
import {AppText, Card} from '../../components/ui';
import {colors, fs, ms, s} from '../../theme';
import {Avatar} from './TourParts';
import {
  WEEKDAYS,
  dateParts,
  formatDate,
  travelAllowance,
} from './tourHelpers';

const CALL_SLOTS = 10;

const HEADERS = [
  'Date',
  'Day',
  'Employee',
  ...Array.from({length: CALL_SLOTS}, (_, i) => 'Call ' + (i + 1)),
  'Total',
  'Travel allowance',
];

const headerWidth = (index: number): number =>
  index === 0
    ? s(104)
    : index === 1
    ? s(56)
    : index === 2
    ? s(170)
    : index === 13
    ? s(64)
    : index === 14
    ? s(130)
    : s(150);

type Props = {plans: any[]; onOpen: (plan: any) => void};

/** Spreadsheet-style view of the tour plans; scrolls sideways. */
export function TourGrid({plans, onOpen}: Props) {
  return (
    <Card style={styles.card}>
      <ScrollView horizontal>
        <View>
          <View style={styles.headRow}>
            {HEADERS.map((header, index) => (
              <AppText
                key={header}
                sm
                bold
                color={colors.white}
                style={[styles.cell, {width: headerWidth(index)}]}>
                {header}
              </AppText>
            ))}
          </View>
          {plans.map((plan, index) => {
            const parts = dateParts(plan.date);
            return (
              <Pressable
                key={plan.id}
                onPress={() => onOpen(plan)}
                accessibilityLabel={
                  'Plan ' + formatDate(plan.date) + ' ' + plan.emp
                }
                style={[
                  styles.row,
                  {backgroundColor: index % 2 ? '#FAF8F1' : colors.white},
                ]}>
                <AppText sm mono bold style={[styles.cell, styles.dateCol]}>
                  {formatDate(plan.date)}
                </AppText>
                <AppText sm muted bold style={[styles.cell, styles.dayCol]}>
                  {WEEKDAYS[parts.w]}
                </AppText>
                <View style={[styles.cell, styles.empCol]}>
                  <Avatar name={plan.emp} size={32} />
                  <AppText sm bold style={styles.flex}>
                    {plan.emp}
                  </AppText>
                </View>
                {Array.from({length: CALL_SLOTS}, (_, slot) => (
                  <AppText
                    key={slot}
                    sm
                    color={plan.calls[slot] ? colors.ink : colors.mute}
                    style={[styles.cell, styles.callCol]}>
                    {plan.calls[slot] || '—'}
                  </AppText>
                ))}
                <View style={[styles.cell, styles.totalCol]}>
                  <View style={styles.totalDot}>
                    <AppText sm bold color={colors.green}>
                      {plan.total}
                    </AppText>
                  </View>
                </View>
                <AppText sm bold style={[styles.cell, styles.taCol]}>
                  {travelAllowance(plan)}
                </AppText>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  card: {padding: 0, overflow: 'hidden'},
  headRow: {flexDirection: 'row', backgroundColor: colors.deep},
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    borderColor: colors.line,
  },
  cell: {padding: ms(9)},
  dateCol: {width: s(104)},
  dayCol: {width: s(56), fontSize: fs(11.5)},
  empCol: {
    width: s(170),
    flexDirection: 'row',
    alignItems: 'center',
    gap: ms(8),
  },
  callCol: {width: s(150)},
  totalCol: {width: s(64)},
  totalDot: {
    width: s(32),
    height: s(32),
    borderRadius: 99,
    backgroundColor: '#EAF4EE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  taCol: {width: s(130)},
});
