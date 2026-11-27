import React from 'react';
import {StyleSheet, View} from 'react-native';
import {AppText, Card, Pill} from '../../components/ui';
import {INR} from '../../services/pricing';
import {colors, ms, vs} from '../../theme';
import {BASIS_LABEL, STATUS_TONE} from './pricingHelpers';

/** One pricing request on the list: customer, status, approved / pending split and monthly value. */
export function QuoteListCard({quote, onPress}: {quote: any; onPress: () => void}) {
  const decided = quote.appr + quote.pend;
  return (
    <Card onPress={onPress} style={styles.card}>
      <View style={styles.top}>
        <AppText bold style={styles.flex}>
          {quote.cust}
        </AppText>
        <Pill label={quote.st} tone={STATUS_TONE[quote.st]} />
      </View>
      <AppText sm muted>
        {quote.id}
        {quote.old ? ' · OLD' : ''} · {quote.code}
      </AppText>
      <AppText sm muted>
        {quote.reqFor}
        {quote.sub ? ' · ' + quote.sub : ''} · Basis: {quote.basis ? BASIS_LABEL[quote.basis] : '—'}
      </AppText>
      <View style={styles.bar}>
        <View style={[styles.approved, {width: `${decided ? (quote.appr / decided) * 100 : 0}%`}]} />
        <View style={[styles.pending, {width: `${decided ? (quote.pend / decided) * 100 : 0}%`}]} />
      </View>
      <AppText sm style={styles.counts}>
        {quote.lines} line{quote.lines === 1 ? '' : 's'} · {quote.appr} approved · {quote.pend} pending ·{' '}
        <AppText sm bold>
          {INR(quote.val)}
        </AppText>{' '}
        monthly
      </AppText>
      <AppText sm muted>
        Raised by {quote.by}
        {quote.note ? ' · ' + quote.note : ''}
      </AppText>
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  card: {padding: ms(14)},
  top: {flexDirection: 'row', justifyContent: 'space-between', gap: ms(8)},
  bar: {
    flexDirection: 'row',
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.line,
    overflow: 'hidden',
    marginTop: vs(8),
  },
  approved: {backgroundColor: '#2E9E6B'},
  pending: {backgroundColor: '#E9A23B'},
  counts: {marginTop: vs(6)},
});
