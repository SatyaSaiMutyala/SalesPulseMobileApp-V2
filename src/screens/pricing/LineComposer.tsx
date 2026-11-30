import React from 'react';
import {ActivityIndicator, Pressable, StyleSheet, View} from 'react-native';
import {AppText, Button, Field} from '../../components/ui';
import {useCatalogueItemsQuery} from '../../features/quotes/quotesApi';
import type {CatalogueItem} from '../../features/quotes/quotesApi';
import {useDebounced} from '../../hooks/useDebounced';
import {INR, PERS, dp, endOf, fD, ladOk, ladRp, ladTop, pt} from '../../services/pricing';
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
  // The catalogue is eDOS, searched on the server once typing pauses. A picked item is
  // remembered by its code, so the server prices the line from eDOS, not from what was typed.
  const picked = !!form.code;
  const search = useDebounced(String(form.q || '').trim(), 350);
  const {data, isFetching} = useCatalogueItemsQuery(
    {search, kind: form.kind},
    {skip: !quote.basis || picked || search.length < 2},
  );
  const matches: CatalogueItem[] = search.length >= 2 && !picked ? data?.items || [] : [];
  const more = Math.max(0, (data?.meta.total || 0) - matches.length);
  const discount = onLadder ? ladTop(quote) : dp(+form.lp, +form.rp);

  const setField = (key: string, value: any) => {
    form[key] = value;
    // Typing a new name lets go of the item picked before.
    if (key === 'q') {
      form.code = '';
    }
    setError('');
    refresh();
  };

  /** Takes a catalogue item: its name, code and L2L price fill the form. */
  const pick = (item: CatalogueItem) => {
    form.q = item.name;
    form.code = item.code;
    form.lp = item.listed ? String(item.listed) : '';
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
    } else if (quote.items.some((line: any) => String(line.t).toLowerCase() === name.toLowerCase())) {
      message = 'This test is already on the quote. Edit its line instead.';
    }
    if (message) {
      setError(message);
      return;
    }
    quote.items.push({
      id: Date.now(),
      kind: form.kind,
      // The eDOS code of a picked item; empty for a test typed by hand.
      code: form.code || '',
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
      code: '',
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
          session.comp = Object.assign({}, form, {kind, q: '', code: '', lp: '', rp: ''});
          setError('');
          refresh();
        }}
        options={[
          ['Test', 'Tests'],
          ['Profile', 'Profiles'],
          ['Package', 'Packages'],
        ]}
      />
      <Field
        label={form.kind + ' · search by name or code'}
        value={str(form.q)}
        onChangeText={text => setField('q', text)}
        placeholder="Start typing…"
        readOnly={!quote.basis}
      />
      {!!quote.basis && !picked && search.length >= 2 && (
        <View style={styles.results}>
          {isFetching && !matches.length ? (
            <View style={styles.resultNote}>
              <ActivityIndicator color={colors.green} />
            </View>
          ) : (
            matches.map((item, index) => (
              <Pressable
                key={item.code}
                onPress={() => pick(item)}
                accessibilityRole="button"
                accessibilityLabel={item.name}
                style={[styles.result, {borderTopWidth: index ? 1 : 0}]}>
                <View style={styles.flex}>
                  <AppText sm bold>
                    {item.name}
                  </AppText>
                  <AppText sm muted>
                    {[item.code, item.department, item.sample_type].filter(Boolean).join(' · ')}
                  </AppText>
                </View>
                <AppText sm bold>
                  {item.listed ? INR(item.listed) : 'No L2L price'}
                </AppText>
              </Pressable>
            ))
          )}
          {!isFetching && !matches.length && (
            <View style={styles.resultNote}>
              <AppText sm muted>
                Not in the test list. You can still add it: keep the name you typed and enter the listed price.
              </AppText>
            </View>
          )}
          {more > 0 && (
            <View style={styles.more}>
              <AppText sm muted>
                {more} more. Type more of the name or the code to narrow.
              </AppText>
            </View>
          )}
        </View>
      )}
      {picked && (
        <AppText sm bold color={colors.ok} style={styles.pickedNote}>
          ✓ From the test list ({form.code}). The listed price is its L2L price.
        </AppText>
      )}
      <FieldRow>
        <Field
          label="Listed ₹"
          value={str(form.lp)}
          onChangeText={text => setField('lp', digits(text))}
          keyboardType="numeric"
          placeholder="L2L price"
          // A picked item is priced by the test list; only a hand-typed test takes a typed price.
          readOnly={!quote.basis || (picked && +form.lp > 0)}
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
  result: {flexDirection: 'row', alignItems: 'center', gap: ms(10), padding: ms(10), borderColor: colors.line},
  pickedNote: {marginTop: vs(-6), marginBottom: vs(10)},
  resultNote: {padding: ms(10)},
  more: {padding: ms(8)},
  startNote: {marginBottom: vs(10)},
  error: {marginBottom: vs(8)},
});
