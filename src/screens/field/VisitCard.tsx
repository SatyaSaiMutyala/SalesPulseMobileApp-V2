import React from 'react';
import {ActivityIndicator, Pressable, StyleSheet, View} from 'react-native';
import {AppText, Button, Card, Icon} from '../../components/ui';
import {colors, fs, ms, s, vs} from '../../theme';
import {NORES, flagsOf, mins, nowHM, reportFlags, t12} from '../../services/visits';
import {Photo} from './VisitPhoto';
import {Tag, dayLabel} from './visitBits';

type Props = {
  visit: any;
  /** Position in today's list (0-based); shown as the step number. */
  index: number;
  /** All visits, for the report flags (repeat visits and the like). */
  visits: any[];
  /** True while this visit's check-out is fetching the location. */
  checkingOut: boolean;
  onCheckIn: () => void;
  onCheckOut: () => void;
  onAddNotes: () => void;
  onViewPhoto: () => void;
};

/** One of today's visits: status, check-in proof, flags, report and the next action. */
export function VisitCard({
  visit,
  index,
  visits,
  checkingOut,
  onCheckIn,
  onCheckOut,
  onAddNotes,
  onViewPhoto,
}: Props) {
  const flags = [...flagsOf(visit), ...reportFlags(visits, visit)];
  const inMeeting = visit.st === 'in';
  const done = visit.st === 'done';

  const sourceTag =
    visit.src === 'followup' ? (
      <Tag
        label={'Follow-up' + (visit.time ? ' · ' + t12(visit.time) : '')}
        bg="#EDE7F8"
        fg="#4A2F86"
      />
    ) : visit.src === 'unplanned' ? (
      <Tag label="Unplanned" bg="#FCEBC8" fg="#6B4200" />
    ) : (
      <Tag label="Planned" bg={colors.neutralPill} fg={colors.ink} />
    );

  return (
    <Card
      style={[
        styles.card,
        {
          borderWidth: inMeeting ? 2 : 1,
          borderColor: inMeeting ? colors.green : colors.line,
        },
      ]}>
      <View style={styles.head}>
        <View
          style={[
            styles.step,
            {
              backgroundColor: done
                ? '#DDF1E6'
                : inMeeting
                ? colors.green
                : colors.neutralPill,
            },
          ]}>
          {done ? (
            <Icon name="checkmark" color={colors.ok} size={18} />
          ) : (
            <AppText sm bold color={inMeeting ? colors.white : colors.ink}>
              {index + 1}
            </AppText>
          )}
        </View>
        <View style={styles.flex}>
          <AppText bold>{visit.client}</AppText>
          <View style={styles.tags}>
            {sourceTag}
            {visit.sample && <Tag label="SAMPLE" bg="#FFF3D6" fg="#7A4800" />}
            {done && <Tag label="Completed" bg="#DDF1E6" fg={colors.ok} />}
            {inMeeting && (
              <Tag label="In meeting" bg={colors.green} fg={colors.white} />
            )}
            {visit.st === 'out' && (
              <Tag label="Notes pending" bg="#FCEBC8" fg="#6B4200" />
            )}
          </View>
          {!!visit.purpose && (
            <AppText sm muted style={styles.purpose}>
              Purpose: {visit.purpose}
            </AppText>
          )}
        </View>
      </View>

      {visit.in && (
        <View style={styles.proof}>
          <Pressable
            onPress={onViewPhoto}
            accessibilityLabel={'View photo ' + visit.client}
            style={styles.thumb}>
            <Photo uri={visit.in.photo} sample={visit.in.photoSample} h={64} />
          </Pressable>
          <View style={styles.flex}>
            <AppText sm bold>
              {'In ' +
                t12(visit.in.t) +
                (visit.out
                  ? '  →  Out ' + t12(visit.out.t) + ' · ' + visit.out.mins + ' min'
                  : ' · ' + mins(visit.in.t, nowHM()) + ' min so far')}
            </AppText>
            <AppText sm mono muted style={styles.fine}>
              {visit.in.la.toFixed(5) +
                ', ' +
                visit.in.lo.toFixed(5) +
                ' · ±' +
                Math.round(visit.in.acc) +
                ' m'}
            </AppText>
            {!!visit.in.addr && (
              <AppText sm muted style={styles.fine}>
                {visit.in.addr}
              </AppText>
            )}
            <AppText
              sm
              bold
              color={visit.in.range === 'out' ? '#8A1F12' : colors.ok}
              style={styles.fine}>
              {visit.in.range === 'ref'
                ? 'Reference point set for this client'
                : visit.in.range === 'ok'
                ? 'Within range · ' + visit.in.dist + ' m'
                : visit.in.range === 'out'
                ? 'Out of range · ' + visit.in.dist + ' m'
                : 'Not verified'}
            </AppText>
          </View>
        </View>
      )}

      {flags.length > 0 && (
        <View style={styles.flags}>
          {flags.map(flag => (
            <Tag key={flag} label={'⚠ ' + flag} bg="#FCEBC8" fg="#6B4200" />
          ))}
        </View>
      )}

      {done && (
        <View style={styles.report}>
          <AppText sm bold>
            {visit.pur || 'Purpose not recorded'}
          </AppText>
          {!!visit.why && (
            <AppText sm muted>
              Why: {visit.why}
            </AppText>
          )}
          <AppText sm style={styles.gapTop}>
            {[visit.outcome, visit.role, visit.met].filter(Boolean).join(' · ')}
          </AppText>
          <AppText
            sm
            bold
            color={visit.res && !NORES.includes(visit.res) ? colors.ok : '#6B4200'}>
            {'Result: ' +
              (visit.res || 'Not recorded') +
              (visit.val ? ' · ' + visit.val : '')}
          </AppText>
          <AppText sm style={styles.italic}>
            {visit.note}
          </AppText>
          <AppText sm muted style={styles.gapTop}>
            {visit.fu
              ? `Follow-up: ${dayLabel(visit.fu.date)} at ${t12(visit.fu.time)}${
                  visit.fu.purpose ? ' · ' + visit.fu.purpose : ''
                }`
              : 'Follow-up: none planned'}
          </AppText>
        </View>
      )}

      {visit.st === 'planned' && (
        <View style={styles.action}>
          <Button variant="gold" icon="camera" title="Check in" onPress={onCheckIn} />
        </View>
      )}
      {inMeeting && (
        <View style={styles.action}>
          {checkingOut ? (
            <ActivityIndicator color={colors.green} />
          ) : (
            <Button
              variant="danger"
              icon="log-out"
              title="Check out"
              onPress={onCheckOut}
            />
          )}
        </View>
      )}
      {visit.st === 'out' && (
        <View style={styles.action}>
          <Button
            variant="gold"
            icon="create"
            title="Add meeting notes"
            onPress={onAddNotes}
          />
        </View>
      )}
    </Card>
  );
}

type UpcomingProps = {visit: any};

/** A future visit already in the DCR (tour plan or booked follow-up). */
export function UpcomingVisitCard({visit}: UpcomingProps) {
  return (
    <Card style={styles.card}>
      <View style={styles.upcoming}>
        <Icon name="calendar" color={colors.green} size={22} />
        <View style={styles.flex}>
          <AppText sm bold>
            {dayLabel(visit.date) + (visit.time ? ' · ' + t12(visit.time) : '')}
          </AppText>
          <AppText bold>{visit.client}</AppText>
          {!!visit.purpose && (
            <AppText sm muted>
              {visit.purpose}
            </AppText>
          )}
        </View>
        {visit.src === 'followup' ? (
          <Tag label="Follow-up" bg="#EDE7F8" fg="#4A2F86" />
        ) : (
          <Tag label="Planned" bg={colors.neutralPill} fg={colors.ink} />
        )}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  card: {padding: ms(12)},
  head: {flexDirection: 'row', gap: ms(10), alignItems: 'flex-start'},
  step: {
    width: s(30),
    height: s(30),
    borderRadius: s(15),
    alignItems: 'center',
    justifyContent: 'center',
  },
  tags: {flexDirection: 'row', gap: ms(6), flexWrap: 'wrap', marginTop: vs(4)},
  purpose: {marginTop: vs(4)},
  proof: {flexDirection: 'row', gap: ms(10), marginTop: vs(10)},
  thumb: {width: s(64)},
  fine: {fontSize: fs(11.5)},
  flags: {flexDirection: 'row', gap: ms(6), flexWrap: 'wrap', marginTop: vs(8)},
  report: {
    marginTop: vs(8),
    paddingTop: vs(8),
    borderTopWidth: 1,
    borderColor: colors.line,
  },
  gapTop: {marginTop: vs(2)},
  italic: {fontStyle: 'italic'},
  action: {marginTop: vs(10)},
  upcoming: {flexDirection: 'row', gap: ms(10), alignItems: 'center'},
});
