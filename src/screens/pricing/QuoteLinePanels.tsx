import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {AppText, Field, Icon} from '../../components/ui';
import {INR, LADD, PERS, ladTopL, pt} from '../../services/pricing';
import {colors, ms, vs} from '../../theme';
import {LadderEditor} from './LadderEditor';
import {MiniButton, OptionChips} from './PricingControls';
import {digitsOrBlank, str} from './pricingHelpers';

type Common = {
  line: any;
  /** Re-render only. */
  refresh: () => void;
  /** Mark the quote dirty and re-render. */
  touch: () => void;
};

/** Validity-term chips (3 / 6 / 9 / 12 months) bound to a line field. */
function TermChips({line, field, label, fallback, touch}: {line: any; field: string; label: string; fallback: any; touch: () => void}) {
  return (
    <OptionChips
      label={label}
      value={+(line[field] || fallback)}
      onChange={value => {
        line[field] = value;
        touch();
      }}
      options={[3, 6, 9, 12].map(months => [months, months + ' mo'])}
    />
  );
}

/** Commitment-period chips bound to a line field. */
function PeriodChips({line, field, fallback, touch}: {line: any; field: string; fallback: any; touch: () => void}) {
  return (
    <OptionChips
      label="Period"
      value={line[field] || fallback}
      onChange={value => {
        line[field] = value;
        touch();
      }}
      options={PERS.map((period: string) => [period, period])}
    />
  );
}

/** Whole-number field bound to a line field ('' when cleared). */
function NumberField({line, field, label, value, onChange}: {line: any; field: string; label: string; value?: any; onChange: () => void}) {
  return (
    <Field
      label={label}
      value={str(value !== undefined ? value : line[field])}
      onChangeText={text => {
        line[field] = digitsOrBlank(text);
        onChange();
      }}
      keyboardType="numeric"
    />
  );
}

/** Salesperson edits a draft line: price, commitment, term and note. */
export function EditPanel({quote, line, refresh, touch}: Common & {quote: any}) {
  const onLadder = quote.basis === 'ladder';
  return (
    <View style={styles.panel}>
      {!onLadder && <NumberField line={line} field="rp" label="Requested ₹" onChange={touch} />}
      {pt(quote) && (
        <>
          <OptionChips
            label="Commitment is"
            value={line.ck}
            onChange={value => {
              line.ck = value;
              touch();
            }}
            options={[
              ['vol', 'Number of tests'],
              ['val', 'Business value (₹)'],
            ]}
          />
          <NumberField line={line} field="cn" label={line.ck === 'vol' ? 'Tests' : 'Value ₹'} onChange={touch} />
          <OptionChips
            label="Per"
            value={line.per}
            onChange={value => {
              line.per = value;
              touch();
            }}
            options={PERS.map((period: string) => [period, period])}
          />
        </>
      )}
      <TermChips line={line} field="term" label="Validity term" fallback={12} touch={touch} />
      <Field
        label="Note"
        value={str(line.note)}
        onChangeText={text => {
          line.note = text;
          touch();
        }}
      />
      <MiniButton
        kind="primary"
        title="Done"
        onPress={() => {
          line.ui = null;
          refresh();
        }}
      />
    </View>
  );
}

const COUNTER_MODES: [string, string, string][] = [
  ['price', 'Counter with a price', 'Offer a different special price'],
  [
    'ladder',
    'Reject this price, counter with a price ladder',
    'Customer pays L2L; a month-end discount is earned by commitment met',
  ],
];

type CounterProps = Common & {
  quote: any;
  /** Approver's base price for the line, or null when none is on file. */
  base: number | null;
  onSend: () => void;
};

/** Approver counters a pending line with a price, or rejects the price and offers a month-end ladder. */
export function CounterPanel({quote, line, base, refresh, touch, onSend}: CounterProps) {
  const mode = line.cm === 'ladder' ? 'ladder' : 'price';
  const showCommitment = pt(quote) || mode === 'ladder';
  return (
    <View style={styles.panel}>
      {COUNTER_MODES.map(([key, title, subtitle]) => (
        <Pressable
          key={key}
          onPress={() => {
            line.cm = key === 'ladder' ? 'ladder' : '';
            if (line.cm === 'ladder' && !line.cl) {
              line.cl = LADD();
            }
            if (line.cm === 'ladder' && !line.ccn) {
              line.ccn = line.cn;
            }
            refresh();
          }}
          style={[styles.mode, {borderColor: mode === key ? colors.green : colors.line}]}>
          <Icon
            name={mode === key ? 'radio-button-on' : 'radio-button-off'}
            color={mode === key ? colors.green : colors.mute}
            size={20}
          />
          <View style={styles.flex}>
            <AppText sm bold>
              {title}
            </AppText>
            <AppText sm muted>
              {subtitle}
            </AppText>
          </View>
        </Pressable>
      ))}
      {base != null && (
        <AppText sm muted style={styles.baseNote}>
          Your base price is{' '}
          <AppText sm bold>
            {INR(base)}
          </AppText>
          , the lowest you can give.
          {mode === 'ladder'
            ? ' Highest ladder discount you can offer: ' +
              Math.max(0, Math.floor(100 * (1 - base / +line.lp))) +
              '% off L2L.'
            : ''}
        </AppText>
      )}
      {mode === 'price' && (
        <NumberField line={line} field="cp" label="Counter price ₹" value={line.cp || line.rp} onChange={refresh} />
      )}
      {showCommitment && (
        <>
          <NumberField
            line={line}
            field="ccn"
            label={'Counter ' + (line.ck === 'vol' ? 'tests (qty)' : 'value ₹ (qty)')}
            value={line.ccn || line.cn}
            onChange={refresh}
          />
          <PeriodChips line={line} field="cper" fallback={line.per} touch={touch} />
        </>
      )}
      <TermChips line={line} field="cterm" label="Counter validity" fallback={line.term} touch={touch} />
      {mode === 'ladder' && (
        <LadderEditor
          ladder={line.cl}
          onChange={refresh}
          head={`The requested price of ${INR(+line.rp)} is rejected. The customer pays L2L (${INR(
            +line.lp,
          )}) at billing and earns the discount below at month-end on the tests billed, based on how much of the commitment above is met.`}
        />
      )}
      <View style={styles.buttons}>
        <MiniButton
          title="Cancel"
          onPress={() => {
            line.ui = null;
            refresh();
          }}
        />
        <MiniButton kind="purple" title="Send counter" onPress={onSend} />
      </View>
    </View>
  );
}

/** Salesperson answers a counter with their own price, sending the line back for approval. */
export function CounterBackPanel({quote, line, refresh, touch, onSend}: Common & {quote: any; onSend: () => void}) {
  const showCommitment = pt(quote) || line.cm === 'ladder' || !!line.lad;
  return (
    <View style={styles.panel}>
      <AppText sm muted style={styles.intro}>
        {line.cm === 'ladder'
          ? `The approver rejected ${INR(+line.rp)} and offered a month-end ladder, up to ${ladTopL(
              line.cl,
            )}% off L2L (${INR(+line.cp)} at the top step).`
          : `The approver countered at ${INR(+line.cp)}, against your ${INR(+line.rp)}.`}
        {' Accept it, or send your own price back for approval.'}
      </AppText>
      <NumberField
        line={line}
        field="sp"
        label="Your counter price ₹"
        value={
          line.sp !== undefined && line.sp !== '' ? line.sp : line.cm === 'ladder' ? line.rp : line.cp || line.rp
        }
        onChange={refresh}
      />
      {showCommitment && (
        <>
          <NumberField
            line={line}
            field="scn"
            label={line.ck === 'vol' ? 'Tests (qty)' : 'Value ₹ (qty)'}
            value={line.scn !== undefined && line.scn !== '' ? line.scn : line.ccn || line.cn}
            onChange={refresh}
          />
          <PeriodChips line={line} field="sper" fallback={line.cper || line.per} touch={touch} />
        </>
      )}
      <TermChips line={line} field="sterm" label="Validity term" fallback={line.cterm || line.term} touch={touch} />
      {line.cm !== 'ladder' && (
        <AppText sm muted style={styles.intro}>
          Sending back the same price and terms accepts the counter.
        </AppText>
      )}
      <View style={styles.buttons}>
        <MiniButton
          title="Cancel"
          onPress={() => {
            line.ui = null;
            refresh();
          }}
        />
        <MiniButton kind="purple" title="Send back for approval" onPress={onSend} />
      </View>
    </View>
  );
}

/** Approver rejects a line; a reason is required. */
export function RejectPanel({line, refresh, onReject}: {line: any; refresh: () => void; onReject: () => void}) {
  return (
    <View style={styles.panel}>
      <Field
        label="Reason for rejecting (required)"
        value={str(line.rnote)}
        onChangeText={text => {
          line.rnote = text;
          refresh();
        }}
        placeholder="Why can this price not be given?"
      />
      <View style={styles.buttons}>
        <MiniButton
          title="Cancel"
          onPress={() => {
            line.ui = null;
            refresh();
          }}
        />
        <MiniButton kind="danger" title="Reject line" onPress={onReject} />
      </View>
    </View>
  );
}

/** A repeat within 6 months is approved only with a reason (the website's 'rpt' box). */
export function RepeatReasonPanel({line, refresh, onApprove}: {line: any; refresh: () => void; onApprove: () => void}) {
  return (
    <View style={styles.panel}>
      <Field
        label="Reason for approving a repeat within 6 months (required)"
        value={str(line.rreason)}
        onChangeText={text => {
          line.rreason = text;
          refresh();
        }}
        placeholder="e.g. Commitment exceeded for 3 months: 200 tests against 100 promised"
        multiline
      />
      <View style={styles.buttons}>
        <MiniButton
          title="Cancel"
          onPress={() => {
            line.ui = null;
            refresh();
          }}
        />
        <MiniButton kind="primary" title="Approve with reason" onPress={onApprove} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  panel: {marginTop: vs(12), paddingTop: vs(12), borderTopWidth: 1, borderColor: colors.line},
  mode: {
    flexDirection: 'row',
    gap: ms(10),
    alignItems: 'center',
    padding: ms(10),
    borderRadius: ms(12),
    borderWidth: 1.5,
    backgroundColor: colors.white,
    marginBottom: vs(6),
  },
  baseNote: {marginVertical: vs(6)},
  intro: {marginBottom: vs(8)},
  buttons: {flexDirection: 'row', gap: ms(8)},
});
