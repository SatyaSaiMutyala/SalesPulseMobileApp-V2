import React from 'react';
import {StyleSheet, View} from 'react-native';
import {AppText, Card, Icon, Pill} from '../../components/ui';
import {tiersFor, tot} from '../../services/pricing';
import {colors, fs, ms, s, vs} from '../../theme';

/** Approval chain: the salesperson, then the approver tiers the quote's monthly value requires. */
export function ApprovalChain({quote}: {quote: any}) {
  const tiers = tiersFor(tot(quote).req);
  const submitted = quote.submitted;
  const decided = quote.st === 'Approved' || quote.st === 'Accepted' || quote.st === 'Partial';

  return (
    <Card>
      <View style={styles.head}>
        <AppText mono sm muted bold>
          APPROVAL CHAIN
        </AppText>
        <Pill label="sample tiers" tone="warn" />
      </View>
      <View style={styles.row}>
        <Icon name="checkmark-circle" color={colors.ok} size={22} />
        <View style={styles.flex}>
          <AppText bold>Salesperson</AppText>
          <AppText sm muted>
            Raised by {quote.by}
          </AppText>
        </View>
      </View>
      {tiers.map((tier: string, index: number) => {
        // Only the first tier is "current" while a submitted quote is still open.
        const current = !(decided || quote.st === 'Rejected') && submitted && index === 0;
        return (
          <View key={tier} style={styles.row}>
            {decided ? (
              <Icon name="checkmark-circle" color={colors.ok} size={22} />
            ) : (
              <View style={[styles.stepDot, {borderColor: current ? colors.gold : colors.mute}]}>
                <AppText sm bold style={styles.stepNo}>
                  {index + 2}
                </AppText>
              </View>
            )}
            <View style={styles.flex}>
              <AppText bold>{tier}</AppText>
              <AppText sm muted>
                {decided
                  ? 'Decision recorded'
                  : current
                  ? 'Awaiting decision'
                  : submitted
                  ? 'After the previous tier'
                  : 'Required for this value'}
              </AppText>
            </View>
          </View>
        );
      })}
      <AppText sm muted style={styles.note}>
        Tiers follow the monthly value: up to ₹1,00,000 Area Manager; above that Regional Manager; above ₹5,00,000
        State Manager as well.
      </AppText>
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  head: {flexDirection: 'row', justifyContent: 'space-between', marginBottom: vs(8)},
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
