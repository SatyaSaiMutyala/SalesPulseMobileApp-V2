import React from 'react';
import {Linking, Pressable, StyleSheet, View} from 'react-native';
import {AppText, Button, Icon, Sheet} from '../../components/ui';
import {colors, fs, ms, vs} from '../../theme';
import {Photo, stampOf} from '../field/VisitsScreen';
import {liveStatus, prettyDate, time12} from './helpers';

const DASH = '—';

/** Two-column facts: full detail for a live field visit, a fixed set for seeded records. */
const factsOf = (checkIn: any): [string, string][] => {
  const live = checkIn.live;
  if (!live) {
    return [
      ['Time', time12(checkIn.t)],
      ['Status', 'Checked in · Completed'],
      ['Meeting', 'Yes'],
      ['Follow-up', 'No'],
    ];
  }
  return [
    ['Check-in', time12(live.in.t)],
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
    ['GPS accuracy', '±' + Math.round(live.in.acc) + ' m'],
    [
      'Location check',
      live.in.range === 'ok'
        ? 'Within range · ' + live.in.dist + ' m'
        : live.in.range === 'out'
        ? 'Out of range · ' + live.in.dist + ' m'
        : 'Reference point set',
    ],
  ];
};

/** Full-width rows under the facts grid. */
const rowsOf = (checkIn: any): [string, string][] => {
  const live = checkIn.live;
  const rows: [string, string][] = [];
  if (live && live.why) {
    rows.push([
      'Why this visit',
      live.why + (live.again ? ' · Why again: ' + live.again : ''),
    ]);
  }
  rows.push(['Location', checkIn.a]);
  rows.push(['GPS at check-in', checkIn.la.toFixed(5) + ', ' + checkIn.lo.toFixed(5)]);
  if (live && live.out) {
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
  selected: {dcr: any; checkIn: any} | null;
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
      title={selected ? `Check-in #${checkIn.n} at ${time12(checkIn.t)}` : ''}
      footer={<Button variant="gold" title="Close" onPress={onClose} />}>
      {selected && (
        <>
          <AppText sm muted>
            {dcr.emp} {'·'} {prettyDate(dcr.date)}
          </AppText>
          {checkIn.live ? (
            <View style={styles.photoWrap}>
              <Photo
                uri={checkIn.live.in.photo}
                sample={checkIn.live.in.photoSample}
                h={330}
                st={stampOf(checkIn.live)}
                burned={checkIn.live.in.stamped}
              />
            </View>
          ) : (
            <View style={styles.placeholder}>
              <Icon name="camera" color="#8A857A" size={48} />
              <AppText sm muted>
                Photo placeholder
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
