import React from 'react';
import {Pressable, Share, StyleSheet, View} from 'react-native';
import {AppText, Card} from '../../components/ui';
import {APOS, LADD, SAMPLE, TPL, ladSync, pt, tot} from '../../services/pricing';
import {colors, ms, vs} from '../../theme';
import {LineComposer} from './LineComposer';
import {MiniButton, OptionChips, StepHeader} from './PricingControls';
import {QuoteLineCard} from './QuoteLineCard';
import {QuoteSession} from './pricingHelpers';
import {LineActions} from './quoteSession';

type Props = {
  session: QuoteSession;
  /** Salesperson view of a draft. */
  editable: boolean;
  actions: LineActions;
  lineError: string;
  setLineError: (message: string) => void;
  toast: (text: string) => void;
  /** Re-render only. */
  refresh: () => void;
  /** Mark the quote dirty and re-render. */
  touch: () => void;
};

/** Step 2: the quote lines, with the add-line form on a draft and the approver's position picker. */
export function QuoteLinesCard({
  session,
  editable,
  actions,
  lineError,
  setLineError,
  toast,
  refresh,
  touch,
}: Props) {
  const quote = session.q;
  const totals = tot(quote);

  const fillSample = () => {
    if (!quote.basis) {
      quote.basis = 'test';
    }
    SAMPLE.forEach((sample: any) => {
      if (!quote.items.some((line: any) => line.t === sample[0])) {
        quote.items.push({
          id: Date.now() + sample[4],
          kind: sample[1],
          t: sample[0],
          lp: sample[2],
          rp: sample[3],
          ck: 'vol',
          cn: pt(quote) ? sample[4] : '',
          per: 'month',
          term: 12,
          note: '',
          st: 'Draft',
          cp: '',
          ccn: '',
          cterm: '',
          rd: 1,
          ui: null,
        });
      }
    });
    if (quote.basis === 'overall' && !+quote.mv) {
      quote.mv = 150000;
    }
    if (quote.basis === 'ladder' && !quote.ladder) {
      quote.ladder = LADD();
    }
    ladSync(quote);
    touch();
  };

  return (
    <Card>
      <StepHeader
        step={2}
        title="Quote lines"
        subtitle={`${totals.n} line${totals.n === 1 ? '' : 's'}${
          totals.n ? ` · ${totals.ap} approved · ${totals.pend + totals.ct} pending` : ''
        }`}
      />
      {session.role === 'appr' && (
        <OptionChips
          label="Deciding as"
          value={session.pos}
          onChange={position => {
            session.pos = position;
            refresh();
          }}
          options={APOS.map((position: string) => [position, position])}
        />
      )}
      {editable && (
        <View style={styles.bulk}>
          <MiniButton
            title="Bulk template"
            onPress={() => {
              Share.share({message: TPL})
                .then(() => toast('Template columns shared'))
                .catch(() => toast('Template columns: ' + TPL));
            }}
          />
          <MiniButton
            title="Bulk upload"
            onPress={() => toast('Bulk upload is a demo, as on the web. No file is read.')}
          />
        </View>
      )}
      {editable && (
        <LineComposer
          session={session}
          error={lineError}
          setError={setLineError}
          refresh={refresh}
          touch={touch}
        />
      )}
      {totals.n ? (
        quote.items.map((line: any, index: number) => (
          <QuoteLineCard
            key={line.id + '-' + index}
            session={session}
            line={line}
            index={index}
            editable={editable}
            actions={actions}
            refresh={refresh}
            touch={touch}
          />
        ))
      ) : (
        <View style={styles.empty}>
          <AppText bold>No tests added yet</AppText>
          {editable ? (
            <>
              <AppText sm muted style={styles.center}>
                Pick a commitment basis, then add a test or package above.
              </AppText>
              <Pressable onPress={fillSample} style={styles.sampleLink}>
                <AppText sm bold color={colors.green} style={styles.underline}>
                  Fill with sample lines to preview the layout
                </AppText>
              </Pressable>
            </>
          ) : (
            <AppText sm muted>
              This quote has no lines.
            </AppText>
          )}
        </View>
      )}
      {totals.n > 0 && (
        <View style={styles.foot}>
          <AppText sm muted>
            {totals.n} line{totals.n > 1 ? 's' : ''}
          </AppText>
          <AppText sm muted>
            Avg discount vs listed{' '}
            <AppText sm bold>
              {totals.disc.toFixed(1)}%
            </AppText>
          </AppText>
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  bulk: {flexDirection: 'row', gap: ms(8), marginBottom: vs(12)},
  empty: {alignItems: 'center', padding: ms(18)},
  center: {textAlign: 'center'},
  sampleLink: {marginTop: vs(8)},
  underline: {textDecorationLine: 'underline'},
  foot: {flexDirection: 'row', justifyContent: 'space-between', paddingTop: vs(6)},
});
