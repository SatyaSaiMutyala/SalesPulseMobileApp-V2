import React from 'react';
import {StyleSheet, View} from 'react-native';
import {AppText, Card} from '../../components/ui';
import {tot} from '../../services/pricing';
import {ms, vs} from '../../theme';
import {LineComposer} from './LineComposer';
import {StepHeader} from './PricingControls';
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
  /** Re-render only. */
  refresh: () => void;
  /** Mark the quote dirty and re-render. */
  touch: () => void;
};

/** Step 2: the quote lines, with the add-line form on a draft. */
export function QuoteLinesCard({
  session,
  editable,
  actions,
  lineError,
  setLineError,
  refresh,
  touch,
}: Props) {
  const quote = session.q;
  const totals = tot(quote);

  return (
    <Card>
      <StepHeader
        step={2}
        title="Quote lines"
        subtitle={`${totals.n} line${totals.n === 1 ? '' : 's'}${
          totals.n ? ` · ${totals.ap} approved · ${totals.pend + totals.ct} pending` : ''
        }`}
      />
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
            <AppText sm muted style={styles.center}>
              Pick a commitment basis, then search and add a test or package above.
            </AppText>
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
  empty: {alignItems: 'center', padding: ms(18)},
  center: {textAlign: 'center'},
  foot: {flexDirection: 'row', justifyContent: 'space-between', paddingTop: vs(6)},
});
