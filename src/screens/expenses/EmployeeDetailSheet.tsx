import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {AppText, Button, Sheet} from '../../components/ui';
import type {ExpenseRow} from '../../features/expenses/expensesApi';
import {colors, fs, ms, s, vs} from '../../theme';
import {todayISO} from '../../utils/dates';
import {DayDetail} from './DayDetail';
import {HoldSwitch} from './ExpenseParts';
import {DOW_SHORT, MONTHS_LONG, callsColor, initials, rupees} from './helpers';

type Props = {
  /** The employee record, or null when the sheet is closed. */
  emp: ExpenseRow | null;
  /** The month on show, YYYY-MM. */
  month: string;
  monthLabel: string;
  /** Only management can hold a payment. */
  canHold: boolean;
  /** Day of month currently selected (or null). */
  selectedDay: number | null;
  onSelectDay: (day: number) => void;
  onHold: (hold: boolean) => void;
  onClose: () => void;
};

const LEGEND: [string, string][] = [
  ['#2E9E6B', '8+ calls'],
  ['#2E8B7A', '6–7'],
  ['#E9A23B', '4–5'],
  ['#E07B3A', 'Under 4'],
  ['', 'Not filed'],
];

/** Employee month detail: totals, calendar strip, days filed, the picked day and the hold switch. */
export function EmployeeDetailSheet({
  emp,
  month,
  monthLabel,
  canHold,
  selectedDay,
  onSelectDay,
  onHold,
  onClose,
}: Props) {
  const day = emp && emp.dd.find(x => x.d === selectedDay);
  const [year, monthNo] = month.split('-').map(Number);
  const monthIndex = monthNo - 1;
  const daysInMonth = new Date(Date.UTC(year, monthNo, 0)).getUTCDate();
  const monthName = MONTHS_LONG[monthIndex];
  const today = todayISO();
  const totals: [string, string][] = emp
    ? [
        ['Days filed', String(emp.days)],
        ['Paid days', String(emp.paid)],
        ['Total calls', String(emp.calls)],
        ['Avg / day', String(emp.avg)],
        ['Full days', String(emp.full)],
        ['Earned', emp.earned ? rupees(emp.earned) : '—'],
      ]
    : [];

  return (
    <Sheet
      visible={emp != null}
      onClose={onClose}
      title={emp ? emp.name : ''}
      footer={<Button variant="outline" title="Close" onPress={onClose} />}>
      {emp && (
        <>
          <View style={styles.head}>
            <View style={styles.avatar}>
              <AppText bold color="#fff">
                {initials(emp.name)}
              </AppText>
            </View>
            <AppText sm muted style={styles.flex}>
              {emp.code} · {emp.des || 'No designation set'} · {monthLabel}
            </AppText>
          </View>

          <View style={styles.totals}>
            {totals.map(([label, value], index) => (
              <View key={label} style={styles.total}>
                <AppText mono sm muted style={styles.caps}>
                  {label.toUpperCase()}
                </AppText>
                <AppText bold color={index === 5 ? '#17603B' : colors.ink}>
                  {value}
                </AppText>
              </View>
            ))}
          </View>

          <View style={styles.glanceHead}>
            <AppText bold>Month at a glance</AppText>
            <AppText sm muted style={styles.small}>
              Pick a day to see where they went
            </AppText>
          </View>

          <View style={styles.strip}>
            {Array.from({length: daysInMonth}, (_, i) => {
              const date = i + 1;
              const dow = new Date(Date.UTC(year, monthIndex, date)).getUTCDay();
              const filed = emp.dd.find(x => x.d === date);
              const sunday = dow === 0;
              const upcoming = `${month}-${String(date).padStart(2, '0')}` > today;
              const picked = selectedDay === date && filed;
              return (
                <Pressable
                  key={date}
                  disabled={!filed}
                  onPress={() => onSelectDay(date)}
                  accessibilityLabel={
                    filed
                      ? `${date} ${monthName}, ${filed.calls} calls`
                      : `${date} ${monthName}, ${
                          sunday ? 'Sunday' : upcoming ? 'Upcoming' : 'Not filed'
                        }`
                  }
                  style={[
                    styles.dayCell,
                    {
                      backgroundColor: filed
                        ? callsColor(filed.calls)
                        : sunday
                        ? '#F3F1EA'
                        : '#fff',
                      borderWidth: picked ? 2.5 : 1,
                      borderColor: picked
                        ? colors.ink
                        : filed
                        ? 'transparent'
                        : colors.line,
                      borderStyle: filed || sunday || upcoming ? 'solid' : 'dashed',
                      opacity: filed || (!upcoming && !sunday) ? 1 : 0.55,
                    },
                  ]}>
                  <AppText sm bold color={filed ? '#fff' : colors.mute}>
                    {date}
                  </AppText>
                  <AppText
                    sm
                    color={filed ? '#fff' : colors.mute}
                    style={styles.dayDow}>
                    {DOW_SHORT[dow]}
                  </AppText>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.legend}>
            {LEGEND.map(([color, label]) => (
              <View key={label} style={styles.legendItem}>
                <View
                  style={[
                    styles.legendDot,
                    {
                      backgroundColor: color || '#fff',
                      borderWidth: color ? 0 : 1,
                    },
                  ]}
                />
                <AppText sm muted style={styles.legendText}>
                  {label}
                </AppText>
              </View>
            ))}
          </View>

          <AppText mono sm muted bold style={styles.tableTitle}>
            DAYS FILED
          </AppText>
          <View style={styles.table}>
            {emp.dd.map((row, index) => (
              <Pressable
                key={row.d}
                onPress={() => onSelectDay(row.d)}
                accessibilityLabel={`Day ${row.d} November`}
                style={[
                  styles.row,
                  {
                    borderTopWidth: index ? 1 : 0,
                    backgroundColor: selectedDay === row.d ? '#EAF4EE' : '#fff',
                  },
                ]}>
                <View style={styles.rowDate}>
                  <AppText sm bold>
                    {String(row.d).padStart(2, '0')} Nov
                  </AppText>
                  <AppText sm muted style={styles.rowDow}>
                    {DOW_SHORT[row.dow]}
                  </AppText>
                </View>
                <View style={styles.flex}>
                  <View style={styles.rowCalls}>
                    <AppText sm bold>
                      {row.calls}
                      <AppText sm muted>
                        {' / 8'}
                      </AppText>
                    </AppText>
                    <View style={styles.track}>
                      <View
                        style={[
                          styles.fill,
                          {
                            width: `${Math.min(100, (row.calls / 8) * 100)}%`,
                            backgroundColor: callsColor(row.calls),
                          },
                        ]}
                      />
                    </View>
                    <View
                      style={[
                        styles.hqTag,
                        {backgroundColor: row.hq ? '#E3EFE9' : '#FCEBC8'},
                      ]}>
                      <AppText
                        sm
                        bold
                        color={row.hq ? '#17603B' : '#6B4200'}
                        style={styles.caps}>
                        {row.hq ? 'HQ' : 'EX-HQ'}
                      </AppText>
                    </View>
                  </View>
                </View>
                <AppText
                  sm
                  bold
                  color={row.earn ? '#7A4800' : colors.mute}
                  style={styles.rowEarn}>
                  {row.earn ? rupees(row.earn) : 'No allowance'}
                </AppText>
              </Pressable>
            ))}
          </View>

          {day ? (
            <DayDetail day={day} />
          ) : (
            <View style={styles.noDay}>
              <AppText bold>No day selected</AppText>
              <AppText sm muted>
                Pick a day from the list or the calendar strip.
              </AppText>
            </View>
          )}

          <View style={styles.holdRow}>
            <HoldSwitch on={!!emp.hold} onChange={onHold} label="Hold payment" disabled={!canHold || emp.status === 'Paid'} />
            <View style={styles.flex}>
              <AppText bold sm>
                Hold this month's payment
              </AppText>
              <AppText sm muted>
                Withholds {emp.earned ? rupees(emp.earned) : 'the amount'} until
                released
              </AppText>
            </View>
          </View>
          <AppText sm muted style={styles.status}>
            {'Payment status: '}
            <AppText sm bold>
              {emp.status}
            </AppText>
            {canHold ? ' · marking Paid is done by finance' : ' · only management can hold a payment'}
          </AppText>
        </>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  caps: {fontSize: fs(10)},
  small: {fontSize: fs(11.5)},
  head: {
    flexDirection: 'row',
    gap: ms(10),
    alignItems: 'center',
    marginBottom: vs(10),
  },
  avatar: {
    width: s(44),
    height: s(44),
    borderRadius: s(44) / 2,
    backgroundColor: colors.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
  totals: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    backgroundColor: '#F7F4EA',
    borderRadius: ms(14),
    padding: ms(8),
    marginBottom: vs(12),
  },
  total: {width: '33.3%', padding: ms(6)},
  glanceHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  strip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: ms(4),
    marginVertical: vs(8),
  },
  dayCell: {
    width: s(38),
    height: vs(44),
    borderRadius: ms(8),
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayDow: {fontSize: fs(9)},
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: ms(10),
    marginBottom: vs(14),
  },
  legendItem: {flexDirection: 'row', alignItems: 'center', gap: ms(4)},
  legendDot: {
    width: s(11),
    height: s(11),
    borderRadius: ms(3),
    borderStyle: 'dashed',
    borderColor: colors.mute,
  },
  legendText: {fontSize: fs(11)},
  tableTitle: {marginBottom: vs(6)},
  table: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: ms(14),
    overflow: 'hidden',
    marginBottom: vs(14),
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ms(10),
    padding: ms(10),
    borderColor: colors.line,
  },
  rowDate: {width: s(54)},
  rowDow: {fontSize: fs(10.5)},
  rowCalls: {flexDirection: 'row', alignItems: 'center', gap: ms(6)},
  track: {flex: 1, height: 6, borderRadius: 3, backgroundColor: colors.line},
  fill: {height: 6, borderRadius: 3},
  hqTag: {paddingHorizontal: s(6), paddingVertical: vs(2), borderRadius: ms(6)},
  rowEarn: {width: s(86), textAlign: 'right'},
  noDay: {alignItems: 'center', padding: ms(14)},
  holdRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ms(10),
    marginTop: vs(14),
    paddingTop: vs(12),
    borderTopWidth: 1,
    borderColor: colors.line,
  },
  status: {marginTop: vs(8)},
});
