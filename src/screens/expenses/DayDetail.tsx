import React from 'react';
import {StyleSheet, View} from 'react-native';
import {AppText} from '../../components/ui';
import {colors, fs, ms, s, vs} from '../../theme';
import {Skeleton} from '../../components/ui';
import type {ExpenseDay} from '../../features/expenses/expensesApi';
import {DOW_LONG, callsColor, clock, prettyDay, rupees} from './helpers';

/** The selected day inside the employee sheet: headline, three stats, call-by-call list. */
export function DayDetail({day}: {day: ExpenseDay}) {
  // The calls of the day arrive with the person's detail; until then only the totals are known.
  const list = day.list;
  const first = list && list.find(call => call.inn !== null);
  const last = list && [...list].reverse().find(call => call.inn !== null);
  const stats: [string, string, string][] = [
    ['Calls', day.calls + ' / 8', callsColor(day.calls)],
    ['Allowance', day.earn ? rupees(day.earn) : '—', colors.ink],
    [
      'Of daily rate',
      day.calls >= 8
        ? '100%'
        : day.calls >= 6
        ? '75%'
        : day.calls >= 4
        ? '50%'
        : 'Not eligible',
      colors.ink,
    ],
  ];

  return (
    <>
      <AppText bold style={styles.title}>
        {DOW_LONG[day.dow] + ', ' + prettyDay(day.date)}
      </AppText>
      <AppText sm muted>
        {day.hq ? 'Headquarters day' : 'Ex-HQ day'} · {day.calls}{' '}
        {day.calls === 1 ? 'call' : 'calls'} logged
        {first && last ? ' · first visit ' + clock(first.inn) + ', last ' + clock(last.inn) : ''}
      </AppText>

      <View style={styles.stats}>
        {stats.map(([label, value, color]) => (
          <View key={label} style={styles.stat}>
            <AppText mono sm muted style={styles.caps}>
              {label.toUpperCase()}
            </AppText>
            <AppText sm bold color={color}>
              {value}
            </AppText>
          </View>
        ))}
      </View>

      {!list ? (
        <Skeleton kind="lines" count={4} />
      ) : list.length ? (
        list.map((call, index) => {
          // Minutes between the planned time and the actual check-in, when both are known.
          const late = call.inn !== null && call.pl !== null ? call.inn - call.pl : null;
          return (
            <View key={index} style={styles.callRow}>
              <View style={styles.callNo}>
                <AppText sm bold color="#fff">
                  {index + 1}
                </AppText>
              </View>
              <View style={styles.callCard}>
                <View style={styles.callHead}>
                  <View style={styles.flex}>
                    <AppText bold sm>
                      {call.biz}
                    </AppText>
                    <AppText sm muted style={styles.small}>
                      {call.doctor ? 'Dr. ' + call.doctor.replace(/^dr\.?\s*/i, '') : 'Doctor not recorded'}
                    </AppText>
                  </View>
                  <AppText sm bold color={call.inn !== null ? '#17603B' : '#6B4200'} style={styles.small}>
                    {call.inn !== null ? '✓ Checked in' : 'No check-in'}
                  </AppText>
                </View>
                {!!(call.from || call.to) && (
                  <AppText sm muted style={styles.route}>
                    {'📍 ' + [call.from, call.to && call.to !== call.from ? call.to : ''].filter(Boolean).join(' → ')}
                  </AppText>
                )}
                {!!call.addr && (
                  <AppText sm muted>
                    {'📍 ' + call.addr}
                  </AppText>
                )}
                <View style={styles.tags}>
                  <View style={[styles.tag, styles.tagPlanned]}>
                    <AppText sm bold style={styles.small}>
                      {call.pl !== null ? 'Planned ' + clock(call.pl) : 'No planned time'}
                    </AppText>
                  </View>
                  <View
                    style={[
                      styles.tag,
                      {backgroundColor: late !== null && late > 0 ? '#FCEBC8' : '#DDF1E6'},
                    ]}>
                    <AppText
                      sm
                      bold
                      color={late !== null && late > 0 ? '#6B4200' : '#17603B'}
                      style={styles.small}>
                      {call.inn === null
                        ? 'Not checked in'
                        : 'Checked in ' + clock(call.inn) + (late === null ? '' : late > 0 ? ' (+' + late + ' min)' : ' · on time')}
                    </AppText>
                  </View>
                </View>
              </View>
            </View>
          );
        })
      ) : (
        <AppText sm bold>
          No calls recorded
        </AppText>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  title: {fontSize: fs(17)},
  caps: {fontSize: fs(10)},
  small: {fontSize: fs(11.5)},
  stats: {flexDirection: 'row', gap: ms(6), marginVertical: vs(10)},
  stat: {
    flex: 1,
    backgroundColor: '#F7F4EA',
    borderRadius: ms(10),
    padding: ms(8),
  },
  callRow: {flexDirection: 'row', gap: ms(10), marginBottom: vs(8)},
  callNo: {
    width: s(28),
    height: s(28),
    borderRadius: s(28) / 2,
    backgroundColor: colors.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
  callCard: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: ms(14),
    padding: ms(10),
    backgroundColor: '#fff',
  },
  callHead: {flexDirection: 'row', gap: ms(8)},
  route: {marginTop: vs(6)},
  tags: {flexDirection: 'row', flexWrap: 'wrap', gap: ms(6), marginTop: vs(8)},
  tag: {paddingHorizontal: s(8), paddingVertical: vs(3), borderRadius: ms(6)},
  tagPlanned: {backgroundColor: '#EEE9DA'},
});
