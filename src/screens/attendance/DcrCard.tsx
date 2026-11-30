import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {AppText, Card, Icon} from '../../components/ui';
import {colors, fs, ms, s, vs} from '../../theme';
import {Photo} from '../field/VisitsScreen';
import {
  AttendanceRow,
  CheckInTile,
  avatarColor,
  WEEKDAYS,
  dayStats,
  duplicateIndexes,
  initials,
  liveStatus,
  prettyDate,
  time12,
} from './helpers';

type ChipProps = {text: string; kind?: 'am' | 'dt'};

/** Rounded summary chip: amber (`am`), green date (`dt`) or neutral. */
function Chip({text, kind}: ChipProps) {
  return (
    <View
      style={[
        styles.chip,
        {
          backgroundColor:
            kind === 'am' ? '#FCEBC8' : kind === 'dt' ? '#E3EFE9' : colors.neutralPill,
        },
      ]}>
      <AppText
        sm
        bold
        color={kind === 'am' ? '#6B4200' : kind === 'dt' ? colors.ok : colors.ink}
        style={styles.chipText}>
        {text}
      </AppText>
    </View>
  );
}

type StampProps = {text: string; ok?: boolean};

/** Small square status stamp under a check-in. */
function Stamp({text, ok}: StampProps) {
  return (
    <View style={[styles.stamp, {backgroundColor: ok ? '#DDF1E6' : colors.neutralPill}]}>
      <AppText sm bold color={ok ? colors.ok : colors.mute} style={styles.stampText}>
        {text}
      </AppText>
    </View>
  );
}

type Props = {
  dcr: AttendanceRow;
  onOpenCheckIn: (dcr: AttendanceRow, checkIn: CheckInTile) => void;
};

/** One employee's day: header, summary chips and a tile per check-in. */
export function DcrCard({dcr, onOpenCheckIn}: Props) {
  const stats = dayStats(dcr);
  const duplicates = duplicateIndexes(dcr);
  const times: string[] = dcr.ci.map(checkIn => checkIn.t).sort();
  const weekday = WEEKDAYS[new Date(dcr.date + 'T00:00:00').getDay()];

  return (
    <Card style={styles.card}>
      <View style={styles.head}>
        <View
          style={[
            styles.avatar,
            {backgroundColor: avatarColor(dcr.emp)},
          ]}>
          <AppText bold color={colors.white}>
            {initials(dcr.emp)}
          </AppText>
        </View>
        <View style={styles.flex}>
          <AppText bold>{dcr.emp}</AppText>
          <AppText sm muted>
            <AppText sm mono bold>
              {dcr.code}
            </AppText>
            {dcr.role ? '  ' + dcr.role : ''}
          </AppText>
        </View>
      </View>

      <View style={styles.chips}>
        <Chip kind="dt" text={prettyDate(dcr.date) + ' · ' + weekday} />
        <Chip kind="am" text={dcr.hq} />
        <Chip text={dcr.ci.length + ' check-in' + (dcr.ci.length > 1 ? 's' : '')} />
        <Chip text={time12(times[0]) + ' → ' + time12(times[times.length - 1])} />
        {stats.span > 0 && (
          <Chip
            text={Math.floor(stats.span / 60) + 'h ' + (stats.span % 60) + 'm in field'}
          />
        )}
        {stats.dist > 0 && <Chip text={'≈ ' + stats.dist.toFixed(1) + ' km route'} />}
        {duplicates.size > 0 && (
          <Chip kind="am" text={'⚠ ' + duplicates.size + ' duplicate'} />
        )}
      </View>

      {dcr.ci.map((checkIn, index) =>
        checkIn.partial ? (
          <View key={index} style={styles.partial}>
            <View style={styles.partialRow}>
              <View style={styles.numberTag}>
                <AppText sm bold color={colors.white}>
                  #{checkIn.n}
                </AppText>
              </View>
              <AppText sm bold>
                {time12(checkIn.t)}
              </AppText>
              <AppText sm muted style={styles.partialText}>
                Details not available
              </AppText>
            </View>
          </View>
        ) : (
          <Pressable
            key={index}
            onPress={() => onOpenCheckIn(dcr, checkIn)}
            accessibilityLabel={`Check-in ${checkIn.n} at ${time12(checkIn.t)}`}
            style={[
              styles.checkIn,
              {borderColor: duplicates.has(index) ? '#E9A23B' : colors.line},
            ]}>
            <View style={styles.photoBand}>
              <View style={styles.numberTag}>
                <AppText sm bold color={colors.white}>
                  #{checkIn.n}
                </AppText>
              </View>
              {duplicates.has(index) && (
                <View style={styles.duplicateTag}>
                  <AppText sm bold color={colors.goldInk} style={styles.stampText}>
                    DUPLICATE
                  </AppText>
                </View>
              )}
              <View style={styles.photoSlot}>
                {checkIn.photo ? (
                  <View style={styles.thumb}>
                    <Photo uri={checkIn.photo} h={58} />
                  </View>
                ) : (
                  <Icon name="camera" color="#8A857A" size={26} />
                )}
              </View>
              <View style={styles.timeTag}>
                <AppText sm bold>
                  {time12(checkIn.t)}
                </AppText>
              </View>
            </View>

            <View style={styles.checkInBody}>
              <AppText sm bold>
                {checkIn.a}
              </AppText>
              <AppText sm mono muted style={styles.coords}>
                {(checkIn.la as number).toFixed(5) + ', ' + (checkIn.lo as number).toFixed(5)}
              </AppText>
              {checkIn.live ? (
                <>
                  <AppText sm bold style={styles.inOut}>
                    {'In ' + time12(checkIn.t)}
                    {checkIn.live.out
                      ? ' → Out ' +
                        time12(checkIn.live.out.t) +
                        ' · ' +
                        checkIn.live.out.mins +
                        ' min'
                      : ' · still in the meeting'}
                  </AppText>
                  <View style={styles.stamps}>
                    <Stamp ok text="Checked in" />
                    <Stamp
                      ok={!!checkIn.live.out}
                      text={checkIn.live.out ? 'Checked out' : 'Not checked out'}
                    />
                    <Stamp
                      ok={!!checkIn.live.fu}
                      text={'Follow-up: ' + (checkIn.live.fu ? checkIn.live.fu.date : 'No')}
                    />
                    <Stamp ok={checkIn.live.st === 'done'} text={liveStatus(checkIn.live)} />
                    {checkIn.live.flags.map(
                      flag => (
                        <View key={flag} style={styles.flag}>
                          <AppText sm bold color="#6B4200" style={styles.stampText}>
                            {'⚠ '}
                            {flag}
                          </AppText>
                        </View>
                      ),
                    )}
                  </View>
                </>
              ) : (
                <View style={styles.stamps}>
                  <Stamp ok text="Checked in" />
                  {checkIn.visit.meeting !== null && checkIn.visit.meeting !== undefined && (
                    <Stamp ok={checkIn.visit.meeting} text={'Meeting: ' + (checkIn.visit.meeting ? 'Yes' : 'No')} />
                  )}
                  {checkIn.visit.followUp !== null && checkIn.visit.followUp !== undefined && (
                    <Stamp ok={checkIn.visit.followUp} text={'Follow-up: ' + (checkIn.visit.followUp ? 'Yes' : 'No')} />
                  )}
                  {!!checkIn.visit.doctor && <Stamp text={checkIn.visit.doctor} />}
                </View>
              )}
              <AppText sm style={styles.italic}>
                {checkIn.live
                  ? [checkIn.live.pur, checkIn.live.res, checkIn.note]
                      .filter(Boolean)
                      .join(' · ')
                  : checkIn.note}
              </AppText>
            </View>
          </Pressable>
        ),
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  card: {padding: ms(12)},
  head: {flexDirection: 'row', gap: ms(10), alignItems: 'center'},
  avatar: {
    width: s(44),
    height: s(44),
    borderRadius: 99,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: ms(6),
    marginVertical: vs(10),
  },
  chip: {
    paddingHorizontal: s(9),
    paddingVertical: vs(4),
    borderRadius: 99,
  },
  chipText: {fontSize: fs(12)},
  stamp: {
    paddingHorizontal: s(7),
    paddingVertical: vs(2),
    borderRadius: ms(6),
  },
  stampText: {fontSize: fs(11)},
  partial: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: ms(14),
    overflow: 'hidden',
    marginBottom: vs(8),
  },
  partialRow: {
    height: vs(64),
    backgroundColor: '#E9E5D8',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: s(12),
    gap: ms(10),
  },
  partialText: {flex: 1, textAlign: 'right'},
  numberTag: {
    backgroundColor: colors.ink,
    paddingHorizontal: s(8),
    paddingVertical: vs(3),
    borderRadius: ms(8),
  },
  checkIn: {
    borderWidth: 1.5,
    borderRadius: ms(14),
    overflow: 'hidden',
    marginBottom: vs(8),
    backgroundColor: colors.white,
  },
  photoBand: {
    height: vs(74),
    backgroundColor: '#DCD7C6',
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: ms(8),
    gap: ms(8),
  },
  duplicateTag: {
    backgroundColor: '#E9A23B',
    paddingHorizontal: s(8),
    paddingVertical: vs(3),
    borderRadius: ms(8),
  },
  photoSlot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    height: vs(58),
  },
  thumb: {width: s(58), height: s(58)},
  timeTag: {
    backgroundColor: colors.white,
    paddingHorizontal: s(8),
    paddingVertical: vs(3),
    borderRadius: ms(8),
  },
  checkInBody: {padding: ms(10)},
  coords: {fontSize: fs(11.5)},
  inOut: {marginTop: vs(4)},
  stamps: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: ms(5),
    marginVertical: vs(6),
  },
  flag: {
    backgroundColor: '#FCEBC8',
    paddingHorizontal: s(7),
    paddingVertical: vs(2),
    borderRadius: ms(6),
  },
  italic: {fontStyle: 'italic'},
});
