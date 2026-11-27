import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {AppText, Button, Field} from '../../components/ui';
import {CATX, INR, PERS, dp, endOf, fD, ladOk, ladRp, ladTop, pt} from '../../services/pricing';
import {colors, ms, vs} from '../../theme';
import {FieldRow, OptionChips, ReadOnlyValue} from './PricingControls';
import {QuoteSession, digits, str} from './pricingHelpers';

type Props = {
  session: QuoteSession;
  /** Validation message under the form. */
  error: string;
  setError: (message: string) => void;
  /** Re-render only. */
  refresh: () => void;
  /** Mark the quote dirty and re-render. */
  touch: () => void;
};

/** The "add line" form of a draft quote: pick a test or package, set the price, commitment and term. */
export function LineComposer({session, error, setError, refresh, touch}: Props) {
  const quote = session.q;
  const form = session.comp;
  const onLadder = quote.basis === 'ladder';
  const perTest = pt(quote);
  const catalogue: any[] = CATX[form.kind];
  const matches = catalogue.filter(
    (item: any) => !form.q || (item.n + ' ' + item.c).toLowerCase().includes(String(form.q).toLowerCase()),
  );
  const exactPick = catalogue.some((item: any) => item.n === form.q);
  const discount = onLadder ? ladTop(quote) : dp(+form.lp, +form.rp);

  const setField = (key: string, value: any) => {
    form[key] = value;
    // Picking a catalogue item fills its listed price.
    if (key === 'q') {
      const item = catalogue.find((entry: any) => entry.n === value);
      if (item) {
        form.lp = String(item.lp);
      }
    }
    setError('');
    refresh();
  };

  const addLine = () => {
    let message = '';
    if (onLadder && +form.lp > 0) {
      form.rp = String(ladRp(+form.lp, quote));
    }
    const name = String(form.q).trim();
    if (!quote.basis) {
      message = 'Choose the commitment basis first.';
    } else if (onLadder && !ladOk(quote)) {
      message = 'Fix the discount ladder in step 1 first.';
    } else if (!name) {
      message = 'Choose or type the test or package.';
    } else if (!(+form.lp > 0)) {
      message = 'Enter the listed price.';
    } else if (!(+form.rp > 0)) {
      message = 'Enter the requested price.';
    } else if (+form.rp >= +form.lp) {
      message = 'The requested price must be below the listed price.';
    } else if (perTest && !(+form.cn > 0)) {
      message = 'Enter the commitment for this test.';
    } else if (quote.items.some((line: any) => line.t === name)) {
      message = 'This test is already on the quote. Edit its line instead.';
    }
    if (message) {
      setError(message);
      return;
    }
    // A name that exists in a catalogue takes that catalogue's kind, whatever tab was open.
    const kind =
      ['Test', 'Package', 'CYO'].find(key => CATX[key].some((item: any) => item.n === name)) || form.kind;
    quote.items.push({
      id: Date.now(),
      kind,
      t: name,
      lp: +form.lp,
      rp: +form.rp,
      ck: form.ck,
      cn: perTest ? +form.cn : '',
      per: form.per,
      term: +form.term,
      note: String(form.note).trim(),
      st: 'Draft',
      cp: '',
      ccn: '',
      cterm: '',
      rd: 1,
      ui: null,
    });
    session.comp = {
      kind: form.kind,
      q: '',
      lp: '',
      rp: '',
      ck: form.ck,
      cn: '',
      per: form.per,
      term: form.term,
      note: '',
    };
    setError('');
    touch();
  };

  return (
    <View style={[styles.box, {opacity: quote.basis ? 1 : 0.6}]}>
      {!quote.basis && (
        <AppText sm bold color="#7A4800" style={styles.locked}>
          Choose the commitment basis in step 1 to unlock this form.
        </AppText>
      )}
      <OptionChips
        value={form.kind}
        disabled={!quote.basis}
        onChange={kind => {
          session.comp = Object.assign({}, form, {kind, q: '', lp: '', rp: ''});
          setError('');
          refresh();
        }}
        options={[
          ['Test', 'Tests'],
          ['Package', 'Packages'],
          ['CYO', 'CYO package'],
        ]}
      />
      <Field
        label={
          (form.kind === 'Test' ? 'Test' : form.kind === 'Package' ? 'Package' : 'Create-your-own package') +
          ' · search by name or code'
        }
        value={str(form.q)}
        onChangeText={text => setField('q', text)}
        placeholder="Start typing…"
        readOnly={!quote.basis}
      />
      {!!quote.basis && !exactPick && (
        <View style={styles.results}>
          {matches.slice(0, 6).map((item: any, index: number) => (
            <Pressable
              key={item.c}
              onPress={() => setField('q', item.n)}
              style={[styles.result, {borderTopWidth: index ? 1 : 0}]}>
              <AppText sm style={styles.flex}>
                {item.n}
              </AppText>
              <AppText sm muted>
                {item.c} · {INR(item.lp)}
              </AppText>
            </Pressable>
          ))}
          {!matches.length && (
            <View style={styles.resultNote}>
              <AppText sm muted>
                Not in the list. Type the name and enter the listed price.
              </AppText>
            </View>
          )}
          {matches.length > 6 && (
            <View style={styles.more}>
              <AppText sm muted>
                {matches.length - 6} more. Type to narrow.
              </AppText>
            </View>
          )}
        </View>
      )}
      <FieldRow>
        <Field
          label="Listed ₹"
          value={str(form.lp)}
          onChangeText={text => setField('lp', digits(text))}
          keyboardType="numeric"
          placeholder="from master"
          readOnly={!quote.basis}
        />
        {onLadder ? (
          <ReadOnlyValue label="Price at top step ₹" value={+form.lp > 0 ? INR(ladRp(+form.lp, quote)) : '—'} />
        ) : (
          <Field
            label="Requested ₹"
            value={str(form.rp)}
            onChangeText={text => setField('rp', digits(text))}
            keyboardType="numeric"
            placeholder="Enter price"
            readOnly={!quote.basis}
          />
        )}
      </FieldRow>
      <ReadOnlyValue
        label={onLadder ? 'Up to' : 'vs listed'}
        value={
          onLadder
            ? ladTop(quote) + '% off L2L'
            : +form.lp > 0 && +form.rp > 0
            ? discount > 0
              ? '−' + discount + '%'
              : discount + '%'
            : '—'
        }
        color={onLadder || discount > 0 ? colors.ok : discount < 0 ? colors.bad : undefined}
      />
      {perTest && (
        <>
          <OptionChips
            label="Commitment is"
            value={form.ck}
            onChange={value => setField('ck', value)}
            options={[
              ['vol', 'Number of tests'],
              ['val', 'Business value (₹)'],
            ]}
          />
          <Field
            label={(form.ck === 'vol' ? 'Tests' : 'Value ₹') + ' *'}
            value={str(form.cn)}
            onChangeText={text => setField('cn', digits(text))}
            keyboardType="numeric"
            placeholder="e.g. 75"
          />
          <OptionChips
            label="Per"
            value={form.per}
            onChange={value => setField('per', value)}
            options={PERS.map((period: string) => [period, period])}
          />
        </>
      )}
      <OptionChips
        label="Validity term"
        value={+form.term}
        onChange={value => setField('term', value)}
        options={[3, 6, 9, 12].map(months => [months, months + ' months' + (months === 12 ? ' (max)' : '')])}
      />
      <ReadOnlyValue label="Expires" value={fD(endOf(form.term))} />
      <Field
        label="Note for the approver (optional)"
        value={str(form.note)}
        onChangeText={text => setField('note', text)}
        placeholder="optional context for this test"
      />
      <AppText sm muted style={styles.startNote}>
        Starts the day after approval. Expiry shown assumes approval today.
        {perTest ? ' Per-day and per-week commitments convert to a 30-day month.' : ''}
      </AppText>
      {!!error && (
        <AppText sm bold color={colors.bad} style={styles.error}>
          {error}
        </AppText>
      )}
      <Button variant="primary" title="+ Add line" onPress={addLine} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  box: {backgroundColor: '#F7F4EA', borderRadius: ms(14), padding: ms(12), marginBottom: vs(12)},
  locked: {marginBottom: vs(10)},
  results: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: ms(12),
    overflow: 'hidden',
    backgroundColor: colors.white,
    marginTop: vs(-6),
    marginBottom: vs(12),
  },
  result: {flexDirection: 'row', padding: ms(10), borderColor: colors.line},
  resultNote: {padding: ms(10)},
  more: {padding: ms(8)},
  startNote: {marginBottom: vs(10)},
  error: {marginBottom: vs(8)},
});
