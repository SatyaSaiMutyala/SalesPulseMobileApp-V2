import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {AppText, Card, Field, Icon} from '../../components/ui';
import {BASIS, LADD, ladOk, ladSync, tot} from '../../services/pricing';
import {colors, ms, vs} from '../../theme';
import {LadderEditor} from './LadderEditor';
import {StepHeader} from './PricingControls';
import {digits, str} from './pricingHelpers';

type Props = {
  quote: any;
  /** Salesperson view of a draft. */
  editable: boolean;
  /** Marks the quote dirty and re-renders. */
  touch: () => void;
};

/** Step 1: the customer commitment basis (one for the whole quote) and its inputs. */
export function QuoteBasisCard({quote, editable, touch}: Props) {
  const onLadder = quote.basis === 'ladder';
  const lineCount = tot(quote).n;

  const choose = (basis: string) => {
    if (!editable || quote.basis === basis) {
      return;
    }
    quote.basis = basis;
    // An overall commitment replaces the per-test ones.
    if (basis === 'overall') {
      quote.items.forEach((line: any) => (line.cn = ''));
    }
    if (basis === 'ladder') {
      quote.ladder = quote.ladder || LADD();
      ladSync(quote);
    }
    touch();
  };

  return (
    <Card>
      <StepHeader step={1} title="Customer commitment basis" subtitle="One choice for the whole quote" />
      {BASIS.map((basis: any) => {
        const selected = quote.basis === basis[0];
        return (
          <Pressable
            key={basis[0]}
            disabled={!editable}
            onPress={() => choose(basis[0])}
            style={[
              styles.option,
              {
                borderColor: selected ? colors.green : colors.line,
                backgroundColor: selected ? '#EAF4EE' : colors.white,
                opacity: editable || selected ? 1 : 0.55,
              },
            ]}>
            <Icon
              name={selected ? 'radio-button-on' : 'radio-button-off'}
              color={selected ? colors.green : colors.mute}
              size={22}
            />
            <View style={styles.flex}>
              <AppText bold>{basis[1]}</AppText>
              <AppText sm muted>
                {basis[2]}
              </AppText>
              <AppText sm muted style={styles.example}>
                {basis[3]}
              </AppText>
            </View>
          </Pressable>
        );
      })}
      {quote.basis === 'overall' && (
        <>
          <Field
            label="Monthly business value (₹) *"
            value={str(quote.mv)}
            onChangeText={text => {
              quote.mv = digits(text);
              touch();
            }}
            keyboardType="numeric"
            placeholder="e.g. 100000"
            readOnly={!editable}
          />
          <AppText sm muted style={styles.overallNote}>
            Counted on every test billed on the client code. Per-test commitment fields are not used on this
            basis.
          </AppText>
        </>
      )}
      {onLadder && (
        <LadderEditor
          ladder={quote.ladder || (quote.ladder = LADD())}
          disabled={!editable}
          onChange={() => {
            ladSync(quote);
            touch();
          }}
          head="The customer pays L2L at billing. At the end of each month a credit note gives the discount below on that month's billing of each committed test, based on how much of the commitment was met."
        />
      )}
      {onLadder && ladOk(quote) && (
        <AppText sm muted>
          Each line carries the monthly volume it must reach; the price shown on a line is the effective price at
          the top step.
        </AppText>
      )}
      {editable && lineCount > 0 && (
        <AppText sm muted style={styles.switchNote}>
          Switching the basis keeps your lines; per-test commitment amounts are cleared when you move to Overall.
        </AppText>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  option: {
    flexDirection: 'row',
    gap: ms(10),
    padding: ms(12),
    borderRadius: ms(14),
    borderWidth: 1.5,
    marginBottom: vs(8),
  },
  example: {fontStyle: 'italic', marginTop: vs(4)},
  overallNote: {marginTop: vs(-8)},
  switchNote: {marginTop: vs(8)},
});
