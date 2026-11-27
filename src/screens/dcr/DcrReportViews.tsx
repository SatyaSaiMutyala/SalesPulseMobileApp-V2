import React from 'react';
import {Pressable, ScrollView, StyleSheet, View} from 'react-native';
import {AppText, Card, Pill} from '../../components/ui';
import {colors, ms, s, vs} from '../../theme';
import {
  ClientInfo,
  MONTHS,
  TODAY,
  WEEKDAYS,
  avatarColor,
  blankCalls,
  callsColor,
  formatDate,
  initialsOf,
  namedCalls,
  placeKey,
  repeatPlaces,
  stageTone,
  toDate,
} from './dcrHelpers';

type ListProps = {reports: any[]; onOpen: (report: any) => void};

/** "Cards" view: one card per report. */
export function DcrCards({reports, onOpen}: ListProps) {
  return (
    <>
      {reports.map(report => {
        const calls = namedCalls(report);
        const repeats = repeatPlaces(report);
        const blanks = blankCalls(report);
        const date = toDate(report.date);
        return (
          <Card
            key={report.id}
            onPress={() => onOpen(report)}
            style={styles.card}>
            <View style={styles.cardRow}>
              <View
                style={[
                  styles.dateTile,
                  {
                    backgroundColor:
                      report.date === TODAY ? colors.gold : colors.neutralPill,
                  },
                ]}>
                <AppText bold lg>
                  {date.getDate()}
                </AppText>
                <AppText sm muted>
                  {MONTHS[date.getMonth()]}
                </AppText>
              </View>
              <View style={styles.flex}>
                <View style={styles.empRow}>
                  <View
                    style={[
                      styles.avatar,
                      {backgroundColor: avatarColor(report.emp)},
                    ]}>
                    <AppText sm bold color={colors.white}>
                      {initialsOf(report.emp)}
                    </AppText>
                  </View>
                  <AppText bold>{report.emp}</AppText>
                </View>
                <AppText sm muted style={styles.line}>
                  {WEEKDAYS[date.getDay()]}
                </AppText>
                {calls.slice(0, 3).map((call, index) => (
                  <AppText
                    key={index}
                    sm
                    color={repeats.has(placeKey(call)) ? colors.warn : colors.ink}
                    style={styles.line}>
                    {index + 1}. {call}
                  </AppText>
                ))}
                {calls.length > 3 && (
                  <AppText sm muted>
                    +{calls.length - 3} more
                  </AppText>
                )}
                {(repeats.size > 0 || blanks > 0) && (
                  <AppText sm bold color={colors.warn} style={styles.flag}>
                    {'⚠ '}
                    {[
                      repeats.size ? 'repeat visit' : '',
                      blanks ? blanks + ' blank call' : '',
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </AppText>
                )}
                <View style={styles.progressRow}>
                  <View style={styles.track}>
                    <View
                      style={[
                        styles.bar,
                        {
                          width: `${Math.min(100, (calls.length / 8) * 100)}%`,
                          backgroundColor: callsColor(calls.length),
                        },
                      ]}
                    />
                  </View>
                  <AppText bold>{calls.length}</AppText>
                </View>
              </View>
            </View>
          </Card>
        );
      })}
    </>
  );
}

const CALL_SLOTS = [0, 1, 2, 3, 4, 5, 6];
const GRID_HEADERS = [
  'Date',
  'Employee',
  ...CALL_SLOTS.map(slot => 'Call ' + (slot + 1)),
];

/** "Grid" view: a sideways-scrolling table of the first seven calls. */
export function DcrGrid({reports, onOpen}: ListProps) {
  return (
    <ScrollView horizontal>
      <View>
        <View style={styles.gridHead}>
          {GRID_HEADERS.map((header, index) => (
            <AppText
              key={header}
              sm
              bold
              color={colors.white}
              style={index === 0 ? styles.gridDate : styles.gridCell}>
              {header}
            </AppText>
          ))}
        </View>
        {reports.map(report => (
          <Pressable
            key={report.id}
            onPress={() => onOpen(report)}
            style={styles.gridRow}>
            <AppText sm style={styles.gridDate}>
              {formatDate(report.date)}
            </AppText>
            <AppText sm bold style={styles.gridCell}>
              {report.emp}
            </AppText>
            {CALL_SLOTS.map(slot => {
              const call = (report.calls[slot] || '').trim();
              return (
                <AppText key={slot} sm muted={!call} style={styles.gridCell}>
                  {call || '–'}
                </AppText>
              );
            })}
          </Pressable>
        ))}
      </View>
    </ScrollView>
  );
}

export type ClientRow = ClientInfo & {n: string};

/** "Clients" view: every place visited, with before / after account counts. */
export function DcrClients({clients}: {clients: ClientRow[]}) {
  return (
    <>
      {clients.map(client => {
        const lastVisit = client.v
          .map(visit => visit.d)
          .sort()
          .pop();
        return (
          <Card key={client.n} style={styles.card}>
            <View style={styles.clientHead}>
              <AppText bold style={styles.flex}>
                {client.n}
              </AppText>
              <Pill
                label={client.st || 'Not mapped'}
                tone={stageTone(client.st)}
              />
            </View>
            <AppText sm muted style={styles.clientDates}>
              Account since {client.since ? formatDate(client.since) : '—'} ·
              last visit {lastVisit ? formatDate(lastVisit) : '—'}
            </AppText>
            <View style={styles.clientCounts}>
              <AppText sm>
                {'Before account '}
                <AppText sm bold>
                  {client.b}
                </AppText>
              </AppText>
              <AppText sm>
                {'After '}
                <AppText sm bold>
                  {client.a == null ? '—' : client.a}
                </AppText>
              </AppText>
              <AppText sm>
                {'Total '}
                <AppText sm bold>
                  {client.v.length}
                </AppText>
              </AppText>
            </View>
          </Card>
        );
      })}
    </>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  card: {padding: ms(12)},
  cardRow: {flexDirection: 'row', gap: ms(12)},
  dateTile: {
    width: s(48),
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: ms(10),
    paddingVertical: vs(6),
  },
  empRow: {flexDirection: 'row', alignItems: 'center', gap: ms(8)},
  avatar: {
    width: s(26),
    height: s(26),
    borderRadius: 99,
    alignItems: 'center',
    justifyContent: 'center',
  },
  line: {marginTop: vs(2)},
  flag: {marginTop: vs(4)},
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ms(8),
    marginTop: vs(6),
  },
  track: {flex: 1, height: 6, borderRadius: 3, backgroundColor: colors.line},
  bar: {height: 6, borderRadius: 3},
  gridHead: {flexDirection: 'row', backgroundColor: colors.green},
  gridRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
  },
  gridDate: {width: s(92), padding: ms(8)},
  gridCell: {width: s(150), padding: ms(8)},
  clientHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: ms(8),
  },
  clientDates: {marginTop: vs(4)},
  clientCounts: {flexDirection: 'row', gap: ms(16), marginTop: vs(6)},
});
