import React from 'react';
import {StyleSheet, View} from 'react-native';
import {AppText, Button, Card, Icon, Sheet} from '../../components/ui';
import {colors, fs, ms, vs} from '../../theme';
import {INR} from '../../utils/format';
import {achievementChipColors, pctText} from './incentiveHelpers';
import {Chip} from './IncentiveParts';
import {TransactionRow} from './ProductTable';

type MonthCardProps = {
  month: any;
  target: number;
  onPress: () => void;
};

/** "Month by month" card. Upcoming months show dashes and cannot be opened. */
export function MonthCard({month, target, onPress}: MonthCardProps) {
  const upcoming = month.st === 'u';
  return (
    <Card onPress={upcoming ? undefined : onPress} style={styles.card}>
      <View style={styles.head}>
        <AppText bold style={styles.flex}>
          {month.label}
        </AppText>
        {month.st === 'l' && <Chip label="In progress" bg="#FCEBC8" fg="#6B4200" />}
        {upcoming && <Chip label="Upcoming" bg="#ECEBE4" fg="#5A665F" />}
        {!upcoming && <Icon name="chevron-forward" size={18} color={colors.mute} />}
      </View>
      <View style={styles.row}>
        {[
          ['Target', INR(target)],
          ['Achieved', upcoming ? '—' : INR(month.ach)],
        ].map(([label, value]) => (
          <View key={label} style={styles.flex}>
            <AppText mono sm muted style={styles.capLabel}>
              {label.toUpperCase()}
            </AppText>
            <AppText sm bold>
              {value}
            </AppText>
          </View>
        ))}
        <View style={styles.flex}>
          <AppText mono sm muted style={styles.capLabelGap}>
            ACHIEVEMENT
          </AppText>
          {upcoming ? (
            <AppText sm>—</AppText>
          ) : (
            <Chip
              label={pctText(month.pct)}
              bg={achievementChipColors(month.pct)[0]}
              fg={achievementChipColors(month.pct)[1]}
            />
          )}
        </View>
      </View>
      <View style={styles.row}>
        {[
          ['Target incentive', upcoming ? '—' : INR(month.tinc)],
          ['Product incentive', upcoming ? '—' : INR(month.pinc)],
          ['Month total', upcoming ? '—' : INR(month.tinc + month.pinc)],
        ].map(([label, value], index) => (
          <View key={label} style={styles.flex}>
            <AppText mono sm muted style={styles.capLabel}>
              {label.toUpperCase()}
            </AppText>
            <AppText sm bold style={{fontSize: fs(index === 2 ? 16 : 14)}}>
              {value}
            </AppText>
          </View>
        ))}
      </View>
    </Card>
  );
}

type MonthSheetProps = {
  /** Month record, or null when the sheet is closed. */
  month: any | null;
  /** That month's matched sales. */
  sales: any[];
  q: any;
  target: number;
  onClose: () => void;
};

export function MonthSheet({month, sales, q, target, onClose}: MonthSheetProps) {
  return (
    <Sheet
      visible={!!month}
      onClose={onClose}
      title={month ? month.label + (month.st === 'l' ? ' (in progress)' : '') : ''}
      footer={<Button variant="outline" title="Close" onPress={onClose} />}>
      {month && (
        <>
          <AppText sm muted style={styles.sheetNote}>
            {month.st === 'l'
              ? 'Counted up to 23 Nov — this month is still open'
              : 'Month closed'}
          </AppText>
          <View style={styles.summary}>
            {[
              ['Target', INR(target), colors.ink],
              ['Achieved', INR(month.ach) + ' · ' + pctText(month.pct), colors.ink],
              ['Target incentive', INR(month.tinc), colors.ink],
              ['Product incentive', INR(month.pinc), '#6B4FB8'],
            ].map(([label, value, color]) => (
              <View key={label} style={styles.summaryCell}>
                <AppText mono sm muted style={styles.capLabel}>
                  {label.toUpperCase()}
                </AppText>
                <AppText bold color={color}>
                  {value}
                </AppText>
              </View>
            ))}
          </View>
          {sales.length ? (
            sales.map((sale, index) => (
              <TransactionRow key={index} sale={sale} index={index} q={q} />
            ))
          ) : (
            <AppText sm muted>
              No matched sales yet.
            </AppText>
          )}
        </>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  card: {padding: ms(12)},
  head: {flexDirection: 'row', alignItems: 'center', gap: ms(8)},
  row: {flexDirection: 'row', marginTop: vs(8)},
  capLabel: {fontSize: fs(10)},
  capLabelGap: {fontSize: fs(10), marginBottom: vs(2)},
  sheetNote: {marginBottom: vs(10)},
  summary: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    backgroundColor: '#F7F4EA',
    borderRadius: ms(14),
    padding: ms(8),
    marginBottom: vs(12),
  },
  summaryCell: {width: '50%', padding: ms(6)},
});
