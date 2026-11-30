import React from 'react';
import {StyleSheet, View} from 'react-native';
import {AppText, Card, Icon} from '../../components/ui';
import {colors, fs, ms, s, vs} from '../../theme';

/** Who the quote goes through: the person who raised it, then management, who decide each line. */
export function ApprovalChain({quote}: {quote: any}) {
  const submitted = quote.st !== 'Draft';
  const decided = ['Approved', 'Accepted', 'Partial', 'Rejected'].includes(quote.st);
  const waitingOnSales = quote.st === 'Countered';

  return (
    <Card>
      <AppText mono sm muted bold style={styles.head}>
        APPROVAL
      </AppText>
      <View style={styles.row}>
        <Icon name="checkmark-circle" color={colors.ok} size={22} />
        <View style={styles.flex}>
          <AppText bold>Salesperson</AppText>
          <AppText sm muted>
            Raised by {quote.by}
            {waitingOnSales ? ' · a counter is waiting for a reply' : ''}
          </AppText>
        </View>
      </View>
      <View style={styles.row}>
        {decided ? (
          <Icon name="checkmark-circle" color={quote.st === 'Rejected' ? colors.bad : colors.ok} size={22} />
        ) : (
          <View style={[styles.stepDot, {borderColor: submitted && !waitingOnSales ? colors.gold : colors.mute}]}>
            <AppText sm bold style={styles.stepNo}>
              2
            </AppText>
          </View>
        )}
        <View style={styles.flex}>
          <AppText bold>Management</AppText>
          <AppText sm muted>
            {decided
              ? 'Decision recorded' + (quote.note ? ' · ' + quote.note : '')
              : waitingOnSales
              ? 'Countered. Waiting for the salesperson'
              : submitted
              ? 'Awaiting decision'
              : 'Decides each line after you submit'}
          </AppText>
        </View>
      </View>
      <AppText sm muted style={styles.note}>
        Management approves, counters or rejects each line. Nobody decides a quote they raised themselves, and no
        price can be agreed below the approver's base price in the Price Master.
      </AppText>
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  head: {marginBottom: vs(8)},
  row: {flexDirection: 'row', gap: ms(10), paddingVertical: vs(6)},
  stepDot: {
    width: s(22),
    height: s(22),
    borderRadius: 99,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNo: {fontSize: fs(11)},
  note: {marginTop: vs(6)},
});
