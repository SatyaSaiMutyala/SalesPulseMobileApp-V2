import React from 'react';
import {StyleSheet, View} from 'react-native';
import {AppText, Button, Card, Pill} from '../../components/ui';
import {colors, ms, s, vs} from '../../theme';
import {
  compact,
  eligibleSites,
  primaryContact,
  scoreColor,
  STATUS_TONE,
} from './corpLeadUtils';

type Props = {
  lead: any;
  onEdit: () => void;
  onConvert: () => void;
  /** The convert is on its way. */
  converting?: boolean;
};

/** One corporate lead: score ring, locations, headcount, contact and status. */
export function CorpLeadCard({lead, onEdit, onConvert, converting}: Props) {
  const contact = primaryContact(lead);
  const eligiblePct = lead.hc
    ? Math.min(100, Math.round((lead.ehc / lead.hc) * 100))
    : 0;

  return (
    <Card onPress={onEdit} style={styles.card}>
      <View style={styles.head}>
        <View style={styles.flex}>
          <AppText bold>{lead.name}</AppText>
          <AppText sm muted>
            {lead.ind} · {lead.src}
          </AppText>
        </View>
        <View style={[styles.score, {borderColor: scoreColor(lead.score)}]}>
          <AppText bold sm>
            {lead.score}
          </AppText>
        </View>
      </View>

      <View style={styles.stats}>
        <View style={styles.flex}>
          <AppText sm muted>
            Locations
          </AppText>
          <AppText bold>
            {lead.loc}{' '}
            <AppText sm muted>
              · {eligibleSites(lead)} eligible
            </AppText>
          </AppText>
        </View>
        <View style={styles.flex}>
          <AppText sm muted>
            Headcount
          </AppText>
          <AppText bold>
            {compact(lead.hc)}{' '}
            <AppText sm muted>
              · {compact(lead.ehc)} eligible
            </AppText>
          </AppText>
          <View style={styles.track}>
            <View style={[styles.fill, {width: `${eligiblePct}%`}]} />
          </View>
        </View>
      </View>

      <AppText sm muted style={styles.contact}>
        Contact:{' '}
        <AppText sm bold>
          {contact.name}
        </AppText>
        {contact.desig ? ' · ' + contact.desig : ''}
      </AppText>

      <View style={styles.foot}>
        <Pill label={lead.st} tone={STATUS_TONE[lead.st]} />
        {lead.can_convert ? (
          <View style={styles.convert}>
            <Button small variant="gold" title="Convert →" loading={converting} onPress={onConvert} />
          </View>
        ) : (
          <AppText sm bold color={colors.green}>
            Edit
          </AppText>
        )}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  card: {padding: ms(14)},
  head: {flexDirection: 'row', justifyContent: 'space-between', gap: ms(8)},
  score: {
    width: s(44),
    height: s(44),
    borderRadius: s(22),
    borderWidth: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stats: {flexDirection: 'row', marginTop: vs(10), gap: ms(12)},
  track: {
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.line,
    marginTop: vs(4),
  },
  fill: {height: 4, borderRadius: 2, backgroundColor: colors.green},
  contact: {marginTop: vs(8)},
  foot: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: vs(10),
  },
  convert: {width: s(130)},
});
