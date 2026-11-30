import React from 'react';
import {Linking, Pressable, StyleSheet, View} from 'react-native';
import {AppText, Button, Icon, Sheet} from '../../components/ui';
import {colors, fs, ms, vs} from '../../theme';
import {Photo, stampOf} from '../field/VisitsScreen';
import {AttendanceRow, CheckInTile, liveStatus, prettyDate, time12} from './helpers';

const DASH = '—';

/** Two-column facts: full detail for a live field visit, a fixed set for seeded records. */
const factsOf = (checkIn: CheckInTile): [string, string][] => {
  const live = checkIn.live;
  if (!live) {
    // Brought over from the previous app: only what it recorded.
    const yesNo = (value: boolean | null | undefined) => (value === null || value === undefined ? DASH : value ? 'Yes' : 'No');
    return [
      ['Time', time12(checkIn.t)],
      ['Status', 'Checked in'],
      ['Meeting', yesNo(checkIn.visit.meeting)],
      ['Follow-up', yesNo(checkIn.visit.followUp)],
      ['Doctor', checkIn.visit.doctor || DASH],
      ['Planned time', checkIn.visit.time ? time12(checkIn.visit.time) : DASH],
    ];
  }
  const checkedIn = live.in!;
  return [
    ['Check-in', time12(checkedIn.t)],
    ['Check-out', live.out ? time12(live.out.t) : 'Not yet'],
    ['Time at client', live.out ? live.out.mins + ' min' : DASH],
    ['Status', liveStatus(live)],
    ['Purpose', live.pur || DASH],
    ['Asked by', live.by || DASH],
    ['Met', [live.role, live.met].filter(Boolean).join(' · ') || DASH],
    ['Outcome', live.outcome || DASH],
    ['Result', (live.res || DASH) + (live.val ? ' · ' + live.val : '')],
    [
      'Given to client',
      (live.gave || DASH) + (live.gaveWhat ? ' · ' + live.gaveWhat : ''),
    ],
    ['Asked for payment', live.ask || DASH],
    ['Follow-up', live.fu ? live.fu.date + ' ' + live.fu.time : 'No'],
    ['GPS accuracy', checkedIn.acc === null ? DASH : '±' + Math.round(checkedIn.acc) + ' m'],
    [
      'Location check',
      checkedIn.range === 'ok'
        ? 'Within range · ' + checkedIn.dist + ' m'
        : checkedIn.range === 'out'
        ? 'Out of range · ' + checkedIn.dist + ' m' + (checkedIn.reason ? ' · ' + checkedIn.reason : '')
        : 'Reference point set',
    ],
  ];
};

/** Full-width rows under the facts grid. */
const rowsOf = (checkIn: CheckInTile): [string, string][] => {
  const live = checkIn.live;
  const rows: [string, string][] = [];
  if (live && live.why) {
    rows.push([
      'Why this visit',
      live.why + (live.again ? ' · Why again: ' + live.again : ''),
    ]);
  }
  rows.push(['Location', checkIn.a]);
  if (checkIn.la !== null && checkIn.lo !== null) {
    rows.push(['GPS at check-in', checkIn.la.toFixed(5) + ', ' + checkIn.lo.toFixed(5)]);
  }
  if (live && live.out && live.out.la !== null && live.out.lo !== null) {
    rows.push([
      'GPS at check-out',
      live.out.la.toFixed(5) +
        ', ' +
        live.out.lo.toFixed(5) +
        ' · ' +
        live.out.moved +
        ' m from check-in',
    ]);
  }
  return rows;
};

type Props = {
  /** The opened check-in with its DCR, or null when the sheet is closed. */
  selected: {dcr: AttendanceRow; checkIn: CheckInTile} | null;
  onClose: () => void;
};

/** Detail sheet for one check-in: photo, facts, location and a Google Maps link. */
export function CheckInSheet({selected, onClose}: Props) {
  const checkIn = selected?.checkIn;
  const dcr = selected?.dcr;
  return (
    <Sheet
      visible={!!selected}
      onClose={onClose}
      title={checkIn ? `Check-in #${checkIn.n} at ${time12(checkIn.t)}` : ''}
      footer={<Button variant="gold" title="Close" onPress={onClose} />}>
      {checkIn && dcr && (
        <>
          <AppText sm muted>
            {dcr.emp + ' · ' + prettyDate(dcr.date)}
          </AppText>
          {checkIn.photo ? (
            <View style={styles.photoWrap}>
              <Photo uri={checkIn.photo} h={330} st={stampOf(checkIn.visit)} />
            </View>
          ) : (
            <View style={styles.placeholder}>
              <Icon name="camera" color="#8A857A" size={48} />
              <AppText sm muted>
                No photo
              </AppText>
            </View>
          )}

          <View style={styles.grid}>
            {factsOf(checkIn).map(([label, value]) => (
              <View key={label} style={styles.cell}>
                <AppText mono sm muted style={styles.label}>
                  {label.toUpperCase()}
                </AppText>
                <AppText bold sm>
                  {value}
                </AppText>
              </View>
            ))}
          </View>

          {rowsOf(checkIn).map(([label, value]) => (
            <View key={label} style={styles.row}>
              <AppText mono sm muted style={styles.label}>
                {label.toUpperCase()}
              </AppText>
              <AppText bold sm>
                {value}
              </AppText>
            </View>
          ))}

          <View style={styles.row}>
            <AppText mono sm muted style={styles.label}>
              NOTE
            </AppText>
            <AppText sm style={styles.italic}>
              {checkIn.note}
            </AppText>
          </View>

          <Pressable
            onPress={() =>
              Linking.openURL(
                `https://www.google.com/maps?q=${checkIn.la},${checkIn.lo}`,
              )
            }
            accessibilityRole="link"
            style={styles.mapsBtn}>
            <AppText bold color={colors.green}>
              Open in Google Maps ↗
            </AppText>
          </Pressable>
        </>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  photoWrap: {marginVertical: vs(10)},
  placeholder: {
    height: vs(170),
    borderRadius: ms(14),
    backgroundColor: '#DCD7C6',
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: vs(10),
  },
  grid: {flexDirection: 'row', flexWrap: 'wrap'},
  cell: {width: '50%', paddingVertical: vs(8)},
  row: {
    paddingVertical: vs(8),
    borderTopWidth: 1,
    borderColor: colors.line,
  },
  label: {fontSize: fs(10.5)},
  italic: {fontStyle: 'italic'},
  mapsBtn: {
    marginTop: vs(10),
    height: vs(46),
    borderRadius: ms(12),
    borderWidth: 1.5,
    borderColor: colors.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
