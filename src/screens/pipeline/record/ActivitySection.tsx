import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {AppText, Button, Card, Icon} from '../../../components/ui';
import {colors, ms, s, vs} from '../../../theme';
import {
  CardHeader,
  SectionProps,
  SubHeader,
  TODAY,
  paymentText,
  reviewSchedule,
} from './helpers';

type Props = SectionProps & {
  /** Opens the Lead screen's "Log activity" sheet. */
  onLogActivity: () => void;
};

/** Half-width cell of the handoff record; flags a missing detail in amber. */
function HandoffCell({label, value}: {label: string; value?: React.ReactNode}) {
  return (
    <View style={styles.handoffCell}>
      <AppText mono sm muted>
        {label.toUpperCase()}
      </AppText>
      {value ? (
        <AppText bold sm>
          {value}
        </AppText>
      ) : (
        <AppText sm color={colors.warn}>
          Not recorded yet
        </AppText>
      )}
    </View>
  );
}

/** "Activity & reviews" tab. */
export function ActivitySection({lead, record, update, onLogActivity}: Props) {
  const park = record && record.park;
  const pricing =
    lead.pp === 'same'
      ? 'L2L Prices'
      : park
      ? park.id + (park.v ? ' v' + park.v : '') + ' · ' + park.avg + ' avg. discount'
      : '';
  const verifiedBy = lead.vby
    ? lead.vby + (lead.vat ? ' on ' + lead.vat : '')
    : '';
  const contact = [lead.c, lead.ph].filter(Boolean).join(' · ');
  const payment = paymentText(lead);
  const stageSince = lead.since || TODAY;
  const handoff = [
    lead.n,
    contact,
    lead.o,
    pricing,
    payment,
    verifiedBy,
    lead.code,
    lead.fs,
    stageSince,
  ];
  const recorded = handoff.filter(Boolean).length;
  const reviews = reviewSchedule(lead);
  const log: any[] = lead.log || [];

  return (
    <Card>
      <CardHeader
        title="Activity & reviews"
        subtitle="Reviews, handoff record and everything logged"
      />
      {lead.st === 'acc' && (
        <>
          <SubHeader title="30 / 60 / 90 day reviews" />
          {reviews.length ? (
            reviews.map(review => (
              <Pressable
                key={review.d}
                onPress={() =>
                  update(
                    {rv: {...(lead.rv || {}), [review.d]: review.done ? 0 : 1}},
                    `${review.d}-day review ${review.done ? 'undone' : 'done'}`,
                  )
                }
                style={styles.review}>
                <Icon
                  name={review.done ? 'checkbox' : 'square-outline'}
                  color={review.done ? colors.green : colors.mute}
                  size={24}
                />
                <AppText style={styles.flex}>
                  {review.d}-day review ·{' '}
                  {review.done
                    ? 'done'
                    : review.late
                    ? 'overdue'
                    : review.due
                    ? 'due now'
                    : 'in ' + review.left + ' days'}
                </AppText>
              </Pressable>
            ))
          ) : (
            <AppText sm muted>
              No reviews to show: either no first-sample date, or the account is
              past its first 120 days.
            </AppText>
          )}
        </>
      )}

      <SubHeader
        title="Handoff record"
        right={`${recorded} of ${handoff.length} details recorded`}
      />
      <View style={styles.track}>
        <View
          style={[styles.fill, {width: `${(recorded / handoff.length) * 100}%`}]}
        />
      </View>
      <AppText bold sm>
        Who
      </AppText>
      <View style={styles.wrapRow}>
        <HandoffCell label="Business" value={lead.n} />
        <HandoffCell label="Contact" value={contact} />
        <HandoffCell label="Owner" value={lead.o} />
      </View>
      <AppText bold sm style={styles.top6}>
        ₹ Commercial terms
      </AppText>
      <View style={styles.wrapRow}>
        <HandoffCell label="Pricing agreed" value={pricing} />
        <HandoffCell label="Payment option" value={payment} />
      </View>
      <AppText bold sm style={styles.top6}>
        ✓ Onboarding
      </AppText>
      <View style={styles.wrapRow}>
        <HandoffCell label="Verified by" value={verifiedBy} />
        <HandoffCell label="Client code" value={lead.code} />
        <HandoffCell label="First sample" value={lead.fs} />
        <HandoffCell label="In this stage since" value={stageSince} />
      </View>

      <SubHeader title="Activity" right={String(log.length)} />
      {log
        .slice()
        .reverse()
        .map((entry, index) => (
          <View
            key={index}
            style={[styles.logRow, {borderTopWidth: index ? 1 : 0}]}>
            <AppText sm muted style={styles.logDate}>
              {entry[1]}
            </AppText>
            <AppText sm style={styles.flex}>
              {entry[0]}
            </AppText>
          </View>
        ))}
      <View style={styles.gap8} />
      <Button
        small
        variant="outline"
        icon="create"
        title="Log activity"
        onPress={onLogActivity}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  wrapRow: {flexDirection: 'row', flexWrap: 'wrap'},
  handoffCell: {width: '50%', paddingVertical: vs(5), paddingRight: s(8)},
  review: {
    flexDirection: 'row',
    gap: ms(10),
    paddingVertical: vs(7),
    alignItems: 'center',
  },
  track: {
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.line,
    marginBottom: vs(8),
  },
  fill: {height: 6, borderRadius: 3, backgroundColor: colors.green},
  top6: {marginTop: vs(6)},
  logRow: {
    flexDirection: 'row',
    gap: ms(10),
    paddingVertical: vs(6),
    borderColor: colors.line,
  },
  logDate: {width: s(82)},
  gap8: {height: vs(8)},
});
