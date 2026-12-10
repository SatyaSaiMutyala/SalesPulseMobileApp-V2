import React from 'react';
import {StyleSheet, View} from 'react-native';
import {AppText, Pill} from '../../components/ui';
import {INR, cmtT, dp, endOf, fD, ladTop, ladTopL, lcnt, lm, lptl} from '../../services/pricing';
import {colors, ms, vs} from '../../theme';
import {MiniButton} from './PricingControls';
import {LineTrail} from './ApprovalChain';
import {CounterBackPanel, CounterPanel, EditPanel, RejectPanel, RepeatReasonPanel} from './QuoteLinePanels';
import {QuoteSession, STATUS_TONE} from './pricingHelpers';
import {LineActions} from './quoteSession';
import {RepeatBox} from './RepeatBox';
import {TruCostLine} from './TruCost';

type Props = {
  session: QuoteSession;
  line: any;
  index: number;
  /** Salesperson view of a draft. */
  editable: boolean;
  actions: LineActions;
  /** Re-render only. */
  refresh: () => void;
  /** Mark the quote dirty and re-render. */
  touch: () => void;
};

const PURPLE = '#4A2F86';

/** The price line of a quote line, its caption and whether the caption is a counter (purple). */
function priceOf(quote: any, line: any) {
  const countered = line.st === 'Countered';
  const onLadder = quote.basis === 'ladder';
  const upTo = (percent: number) => (
    <AppText bold>
      {INR(line.lp)}{' '}
      <AppText sm bold color={colors.ok}>
        up to −{percent}%
      </AppText>
    </AppText>
  );
  if (lcnt(line)) {
    return {
      price: upTo(ladTopL(line.cl)),
      caption: 'Counter · month-end ladder · you asked ' + INR(+line.rp),
      counter: true,
    };
  }
  if (line.lad && !countered) {
    return {price: upTo(ladTopL(line.lad)), caption: 'L2L · month-end ladder (agreed)', counter: false};
  }
  if (onLadder) {
    return {price: upTo(ladTop(quote)), caption: 'L2L · discount credited at month-end', counter: false};
  }
  if (countered) {
    return {
      price: (
        <AppText bold>
          <AppText muted style={styles.strike}>
            {INR(line.lp)}
          </AppText>{' '}
          <AppText bold color={PURPLE}>
            {INR(+line.cp)}
          </AppText>{' '}
          <AppText sm bold color={colors.ok}>
            −{dp(line.lp, line.cp)}%
          </AppText>
        </AppText>
      ),
      caption: 'Counter · you asked ' + INR(+line.rp),
      counter: true,
    };
  }
  return {
    price: (
      <AppText bold>
        <AppText muted style={styles.strike}>
          {INR(line.lp)}
        </AppText>{' '}
        {INR(+line.rp)}{' '}
        <AppText sm bold color={colors.ok}>
          −{dp(line.lp, line.rp)}%
        </AppText>
      </AppText>
    ),
    caption: 'Listed → ' + (line.st === 'Accepted' ? 'agreed' : 'requested'),
    counter: false,
  };
}

/** One quote line: price, commitment, validity, and the actions open to the current role. */
export function QuoteLineCard({session, line, index, editable, actions, refresh, touch}: Props) {
  const quote = session.q;
  const onLadder = quote.basis === 'ladder';
  const countered = line.st === 'Countered';
  // The server says, line by line, whether this person may decide it (their position's limit and the
  // raiser's reporting line, as the website); otherwise the line says who it needs.
  const canDecide = session.role === 'appr' && line.st === 'Pending' && !!line.can_decide;
  const needsSomeoneElse = line.st === 'Pending' && quote.st !== 'Draft' && !line.can_decide && !!line.needs_text;
  const canRespond = session.role === 'sales' && countered && !!quote.can?.respond;
  const monthlyValue = lm(quote, line, countered && line.cp ? +line.cp : +line.rp);
  const validTill = endOf(countered && line.cterm ? line.cterm : line.term);
  const base = actions.basePrice(line);
  const {price, caption, counter} = priceOf(quote, line);

  const open = (panel: string | null) => {
    line.ui = panel;
    refresh();
  };

  return (
    <View
      style={[
        styles.card,
        {
          borderColor: countered ? '#C9B8EE' : colors.line,
          backgroundColor: countered ? '#FAF7FF' : colors.white,
        },
      ]}>
      <View style={styles.top}>
        <View style={styles.flex}>
          <AppText bold>{line.t}</AppText>
          <View style={styles.tags}>
            <Pill label={line.kind === 'CYO' ? 'CYO' : line.kind} tone="neutral" />
            {line.rd > 1 && <Pill label={'Round ' + line.rd} tone="blue" />}
            {/* The sample type the price is for (as the website); amber when it is any of the test's codes. */}
            {line.kind === 'Test' && (line.anyS || !!line.smp) && (
              <Pill label={'🧪 ' + (line.anyS ? 'Any sample type' : line.smp)} tone={line.anyS ? 'warn' : 'neutral'} />
            )}
          </View>
          {line.kind === 'Test' && line.anyS && Array.isArray(line.alt) && line.alt.length > 0 && (
            <AppText sm muted>
              {'Any of: ' + line.alt.join(', ') + (line.mt ? ' · ' + line.mt : '')}
            </AppText>
          )}
        </View>
        {quote.st !== 'Draft' && <Pill label={line.st} tone={STATUS_TONE[line.st]} />}
      </View>
      {line.kind === 'CYO' && Array.isArray(line.tests) && line.tests.length > 0 && (
        <AppText sm muted style={styles.note}>
          {'Tests: ' + line.tests.map((test: any) => test.n).join(' + ')}
        </AppText>
      )}
      {!!line.note && (
        <AppText sm muted style={styles.note}>
          📝 {line.note}
        </AppText>
      )}
      <View style={styles.priceBlock}>
        {price}
        <AppText sm color={counter ? PURPLE : colors.mute}>
          {caption}
        </AppText>
        {session.role === 'appr' &&
          (base != null ? (
            <AppText sm bold color={colors.ok}>
              Your base price {INR(base)}
            </AppText>
          ) : (
            <AppText sm muted>
              No base price on file
            </AppText>
          ))}
      </View>
      {/* TruCost target, margin and where it is done (management and the CMD only), as the website's column. */}
      <TruCostLine quote={quote} line={line} index={index} />
      <View style={styles.facts}>
        <View style={styles.flex}>
          <AppText mono sm muted>
            COMMITMENT
          </AppText>
          <AppText sm bold>
            {cmtT(quote, line)}
          </AppText>
          {lptl(quote, line) && (
            <AppText sm muted>
              {INR(Math.round(monthlyValue))} / month
            </AppText>
          )}
        </View>
        <View>
          <AppText mono sm muted>
            VALID TILL
          </AppText>
          <AppText sm bold>
            {fD(validTill)}
          </AppText>
          <AppText sm muted>
            {countered && line.cterm ? line.cterm : line.term} months
          </AppText>
        </View>
      </View>
      {/* Repeat within 6 months, or "Not a repeat" (the Approval check), as the website. */}
      <RepeatBox quote={quote} line={line} index={index} approver={session.role === 'appr'} />
      {line.st === 'Rejected' && !!line.rnote && (
        <AppText sm color={colors.bad} style={styles.reason}>
          Reason: {line.rnote}
        </AppText>
      )}
      <LineTrail line={line} />
      {needsSomeoneElse && (session.role === 'appr' || session.role === 'sales') && (
        <AppText sm bold color="#7A4800" style={styles.reason}>
          {line.needs_text}
        </AppText>
      )}
      {(editable || canDecide || canRespond) && (
        <View style={styles.actions}>
          {editable && (
            <>
              <MiniButton
                title={line.ui === 'edit' ? 'Close' : 'Edit'}
                onPress={() => open(line.ui === 'edit' ? null : 'edit')}
              />
              <MiniButton kind="danger" title="Remove" onPress={() => actions.remove(line, index)} />
            </>
          )}
          {canDecide && (
            <>
              <MiniButton kind="primary" title="Approve" onPress={() => actions.approve(line)} />
              {/* A ladder quote has no single price to counter. */}
              {!onLadder && <MiniButton kind="purple" title="Counter" onPress={() => open('counter')} />}
              <MiniButton kind="danger" title="Reject" onPress={() => open('reject')} />
            </>
          )}
          {canRespond && (
            <>
              <MiniButton kind="primary" title="Accept" onPress={() => actions.acceptCounter(line)} />
              <MiniButton kind="purple" title="Counter back" onPress={() => open('recount')} />
              <MiniButton kind="danger" title="Decline" onPress={() => actions.declineCounter(line)} />
            </>
          )}
        </View>
      )}
      {line.ui === 'edit' && editable && <EditPanel quote={quote} line={line} refresh={refresh} touch={touch} />}
      {line.ui === 'counter' && (
        <CounterPanel
          quote={quote}
          line={line}
          base={base}
          refresh={refresh}
          touch={touch}
          onSend={() => actions.sendCounter(line)}
        />
      )}
      {line.ui === 'recount' && (
        <CounterBackPanel
          quote={quote}
          line={line}
          refresh={refresh}
          touch={touch}
          onSend={() => actions.counterBack(line)}
        />
      )}
      {line.ui === 'rpt' && canDecide && (
        <RepeatReasonPanel line={line} refresh={refresh} onApprove={() => actions.approveWithReason(line)} />
      )}
      {line.ui === 'reject' && <RejectPanel line={line} refresh={refresh} onReject={() => actions.reject(line)} />}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  card: {borderWidth: 1, borderRadius: ms(14), padding: ms(12), marginBottom: vs(10)},
  top: {flexDirection: 'row', gap: ms(8), alignItems: 'flex-start'},
  tags: {flexDirection: 'row', gap: ms(6), flexWrap: 'wrap', marginTop: vs(4)},
  note: {marginTop: vs(4)},
  priceBlock: {marginTop: vs(8)},
  strike: {textDecorationLine: 'line-through'},
  facts: {flexDirection: 'row', gap: ms(12), marginTop: vs(8)},
  reason: {marginTop: vs(6)},
  actions: {flexDirection: 'row', gap: ms(8), flexWrap: 'wrap', marginTop: vs(10)},
});
