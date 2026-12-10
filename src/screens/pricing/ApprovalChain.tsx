import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {AppText, Card, Icon} from '../../components/ui';
import {INR} from '../../services/pricing';
import {colors, fs, ms, s, vs} from '../../theme';

/**
 * Who the quote goes through, as the website's approval chain card: the salesperson, then the
 * tiers the monthly value calls for (the server sends them: up to ₹1,00,000 Area Manager; above
 * that Regional Manager; above ₹5,00,000 State Manager as well).
 */
export function ApprovalChain({quote}: {quote: any}) {
  const submitted = quote.st !== 'Draft';
  const decided = ['Approved', 'Accepted', 'Partial', 'Rejected'].includes(quote.st);
  const tiers: string[] = quote.tiers?.length ? quote.tiers : ['Area Manager'];

  return (
    <Card>
      <AppText mono sm muted bold style={styles.head}>
        APPROVAL CHAIN
      </AppText>
      <View style={styles.row}>
        <Icon name="checkmark-circle" color={colors.ok} size={22} />
        <View style={styles.flex}>
          <AppText bold>Salesperson</AppText>
          <AppText sm muted>
            Raised by {quote.by}
          </AppText>
        </View>
      </View>
      {tiers.map((tier, index) => {
        const waiting = !decided && submitted && index === 0;
        return (
          <View key={tier} style={styles.row}>
            {decided ? (
              <Icon name="checkmark-circle" color={colors.ok} size={22} />
            ) : (
              <View style={[styles.stepDot, {borderColor: waiting ? colors.gold : colors.mute}]}>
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
                  : waiting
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
        Tiers follow the monthly value: up to ₹1,00,000 Area Manager; above that Regional Manager; above ₹5,00,000 State
        Manager as well.
      </AppText>
    </Card>
  );
}

/** The website's labels for each step of a line's negotiation history. */
const HXL: Record<string, string> = {
  requested: 'Requested',
  revised: 'Revised',
  countered: 'Countered',
  approved: 'Approved',
  rejected: 'Rejected',
  accepted: 'Accepted counter',
  declined: 'Declined counter',
};
const hxWhen = (at: string) => {
  const m = String(at || '').match(/^(\d{4})-(\d\d)-(\d\d)(?:[ T](\d\d):(\d\d))?/);
  if (!m) {
    return String(at || '');
  }
  const month = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][+m[2] - 1];
  return +m[3] + ' ' + month + ' ' + m[1] + (m[4] ? ' · ' + m[4] + ':' + m[5] : '');
};
const hxAmt = (e: any) => (e.lad ? 'up to −' + e.lad + '%' : e.p != null && e.p !== '' ? INR(+e.p) : '—');
const hxSub = (e: any) =>
  [
    e.cn ? e.cn + '/' + (e.per || 'month') : '',
    e.term ? e.term + ' mo' : '',
    e.a === 'countered' && e.req ? 'vs asked ' + INR(+e.req) : '',
    e.rd > 1 ? 'round ' + e.rd : '',
  ]
    .filter(Boolean)
    .join(' · ');

/** A line's "Negotiation trail" (its hx), as on the website: closed shows the last step, open shows them all. */
export function LineTrail({line}: {line: any}) {
  const [open, setOpen] = React.useState(false);
  const steps: any[] = Array.isArray(line.hx) ? line.hx : [];
  if (!steps.length) {
    return null;
  }
  const last = steps[steps.length - 1];
  return (
    <View style={styles.trail}>
      <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityState={{expanded: open}}>
        <AppText sm bold>
          {`${open ? '▾' : '▸'} Negotiation trail · ${steps.length} event${steps.length > 1 ? 's' : ''}`}
        </AppText>
        <AppText sm muted>
          {(HXL[last.a] || last.a) + ' ' + hxAmt(last) + ' · ' + hxWhen(last.at)}
        </AppText>
      </Pressable>
      {open &&
        steps.map((e, index) => (
          <View key={index} style={styles.trailStep}>
            <AppText sm bold color={e.r === 'A' ? colors.green : colors.ink}>
              {(HXL[e.a] || e.a) + '  ' + hxAmt(e)}
            </AppText>
            {!!hxSub(e) && (
              <AppText sm muted>
                {hxSub(e)}
              </AppText>
            )}
            <AppText sm muted>
              {(e.by || (e.r === 'A' ? 'Approver' : 'Salesperson')) + (e.tier ? ' · ' + e.tier : '')}
            </AppText>
            {!!e.why && (
              <AppText sm muted>
                {'“' + (e.why.length > 60 ? e.why.slice(0, 60) + '…' : e.why) + '”'}
              </AppText>
            )}
            <AppText sm muted>
              {hxWhen(e.at)}
            </AppText>
          </View>
        ))}
    </View>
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
  trail: {marginTop: vs(8), paddingTop: vs(8), borderTopWidth: 1, borderColor: colors.line},
  trailStep: {marginTop: vs(6), paddingLeft: ms(10), borderLeftWidth: 2, borderColor: colors.line},
});
