import React, {useState} from 'react';
import {ActivityIndicator, Pressable, StyleSheet, View} from 'react-native';
import {AppText, Button, Field} from '../../components/ui';
import {useCatalogueItemsQuery} from '../../features/quotes/quotesApi';
import type {CatalogueItem} from '../../features/quotes/quotesApi';
import {useDebounced} from '../../hooks/useDebounced';
import {INR, PERS, dp, endOf, fD, ladOk, ladRp, ladTop, pt} from '../../services/pricing';
import {colors, ms, vs} from '../../theme';
import {FieldRow, OptionChips, ReadOnlyValue} from './PricingControls';
import {SampleTypeSheet} from './SampleTypeSheet';
import type {SampleChoice} from './SampleTypeSheet';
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
  // Create-your-own package (as the website): two or more tests ticked from the eDOS test list; its
  // listed price is the sum of their L2L prices. Its search box is separate from its (optional) name.
  const cyo = form.kind === 'CYO';
  const tests: {c: string; n: string; lp: number}[] = Array.isArray(form.tests) ? form.tests : [];
  const cyoTotal = tests.reduce((sum, test) => sum + (+test.lp || 0), 0);
  const picked = !cyo && !!form.code;
  const search = useDebounced(String((cyo ? form.tq : form.q) || '').trim(), 350);
  // As the website: Tests (and a CYO package's tests) include profiles. The Tests list groups one test's
  // sample-type codes into one option (picking it asks for the sample type); a CYO package lists every code.
  const kindQuery = form.kind === 'Package' ? 'Package' : 'Test,Profile';
  const group = form.kind === 'Test';
  // The test whose sample type is being chosen.
  const [choosing, setChoosing] = useState<CatalogueItem | null>(null);
  const {data, isFetching} = useCatalogueItemsQuery(
    {search, kind: kindQuery, ...(group ? {group} : {})},
    {skip: !quote.basis || picked || search.length < 2},
  );
  // Whether eDOS is answering: then a test or package must be picked from its list (as on the website).
  const probe = useCatalogueItemsQuery({search: '', kind: 'Test,Profile'}, {skip: !quote.basis});
  const edosUp = (data?.source || probe.data?.source) === 'edos';
  const mustPick = edosUp && form.kind !== 'CYO';
  const matches: CatalogueItem[] = search.length >= 2 && !picked ? data?.items || [] : [];
  const more = Math.max(0, (data?.meta.total || 0) - matches.length);
  const discount = onLadder ? ladTop(quote) : dp(+form.lp, +form.rp);

  const setField = (key: string, value: any) => {
    form[key] = value;
    // Typing a new name lets go of the item picked before.
    if (key === 'q') {
      Object.assign(form, {code: '', smp: '', anyS: false, alt: null, mt: ''});
    }
    setError('');
    refresh();
  };

  /** A CYO package: ticks or unticks a test. */
  const toggleTest = (item: CatalogueItem) => {
    const on = tests.some(test => test.c === item.code);
    form.tests = on
      ? tests.filter(test => test.c !== item.code)
      : [...tests, {c: item.code, n: item.name, lp: +(item.listed || 0)}];
    setError('');
    refresh();
  };

  /** Takes a catalogue item: its name, code and L2L price fill the form. */
  const pick = (item: CatalogueItem) => {
    if (cyo) {
      return toggleTest(item);
    }
    // A test eDOS lists under several sample-type codes: ask which one first (as the website).
    if (group && item.variants && item.variants.length > 1) {
      setChoosing(item);
      return;
    }
    fill(item, {smp: group ? item.sample_type || '' : ''});
  };

  const fill = (item: CatalogueItem, sample: {code?: string; smp?: string; anyS?: boolean; alt?: string[] | null}) => {
    form.q = item.name;
    form.code = sample.code || item.code;
    form.lp = item.listed ? String(item.listed) : '';
    form.smp = sample.smp || '';
    form.anyS = !!sample.anyS;
    form.alt = sample.anyS ? sample.alt || null : null;
    form.mt = group ? item.method || '' : '';
    setError('');
    refresh();
  };

  const chosen = (choice: SampleChoice) => {
    const item = choosing;
    setChoosing(null);
    if (!item) {
      return;
    }
    const codes = (item.variants || []).map(v => v.code);
    fill(item, 'any' in choice ? {code: codes[0], anyS: true, alt: codes} : {code: choice.code, smp: choice.smp});
  };

  /** The sample type on a line or the form: "Pus", or "Any sample type". */
  const sampleText = form.anyS ? 'any sample type' : form.smp || '';

  const addLine = () => {
    let message = '';
    if (cyo && tests.length) {
      form.lp = String(cyoTotal);
      if (tests.length > 1 && !String(form.q || '').trim()) {
        form.q =
          'CYO: ' +
          tests
            .slice(0, 3)
            .map(test => test.n)
            .join(' + ') +
          (tests.length > 3 ? ' + ' + (tests.length - 3) + ' more' : '');
      }
    }
    if (onLadder && +form.lp > 0) {
      form.rp = String(ladRp(+form.lp, quote));
    }
    const name = String(form.q).trim();
    if (!quote.basis) {
      message = 'Choose the commitment basis first.';
    } else if (onLadder && !ladOk(quote)) {
      message = 'Fix the discount ladder in step 1 first.';
    } else if (cyo && tests.length < 2) {
      message = 'Tick at least two tests for the package.';
    } else if (!name) {
      message = 'Choose or type the test or package.';
    } else if (mustPick && !form.code) {
      message = 'Pick it from the eDOS list so its code and L2L price are known.';
    } else if (!(+form.lp > 0)) {
      message = 'Enter the listed price.';
    } else if (!(+form.rp > 0)) {
      message = 'Enter the requested price.';
    } else if (+form.rp >= +form.lp) {
      message = 'The requested price must be below the listed price.';
    } else if (perTest && !(+form.cn > 0)) {
      message = 'Enter the commitment for this test.';
    } else if (
      quote.items.some((line: any) => {
        if (!(form.code && line.code)) {
          return String(line.t).toLowerCase() === name.toLowerCase();
        }
        // A line for "any sample type" holds every code of its test.
        const mine = [form.code, ...(form.anyS && Array.isArray(form.alt) ? form.alt : [])].map(c => String(c).toLowerCase());
        const theirs = [line.code, ...(Array.isArray(line.alt) ? line.alt : [])].map((c: any) => String(c).toLowerCase());
        return mine.some(c => theirs.includes(c));
      })
    ) {
      message = 'This test is already on the quote. Edit its line instead.';
    }
    if (message) {
      setError(message);
      return;
    }
    quote.items.push({
      id: Date.now(),
      kind: form.kind,
      // The eDOS code of a picked item; empty for a test typed by hand or a CYO package.
      code: cyo ? '' : form.code || '',
      ...(cyo ? {tests: tests.map(test => ({c: test.c, n: test.n, lp: +test.lp || 0}))} : {}),
      // A test's sample type (as the website): one, or any of its codes.
      ...(!cyo && form.kind === 'Test' && form.anyS ? {anyS: true, alt: form.alt || []} : {}),
      ...(!cyo && form.kind === 'Test' && !form.anyS && form.smp ? {smp: form.smp} : {}),
      ...(!cyo && form.kind === 'Test' && form.mt ? {mt: form.mt} : {}),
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
      tests: [],
      tq: '',
      q: '',
      code: '',
      smp: '',
      anyS: false,
      alt: null,
      mt: '',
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
          session.comp = Object.assign({}, form, {kind, q: '', code: '', smp: '', anyS: false, alt: null, mt: '', lp: '', rp: '', tests: [], tq: ''});
          setError('');
          refresh();
        }}
        options={[
          ['Test', 'Tests'],
          ['Package', 'Packages'],
          ['CYO', 'CYO'],
        ]}
      />
      {cyo && (
        <Field
          label="Package name (optional)"
          value={str(form.q)}
          onChangeText={text => setField('q', text)}
          placeholder="Left empty: CYO: test + test + …"
          readOnly={!quote.basis}
        />
      )}
      <Field
        label={cyo ? 'Tests to include · search by name or code' : form.kind + ' · search by name or code'}
        value={str(cyo ? form.tq : form.q)}
        onChangeText={text => setField(cyo ? 'tq' : 'q', text)}
        placeholder="Start typing…"
        readOnly={!quote.basis}
      />
      {cyo && (
        <View style={styles.chips}>
          {tests.map(test => (
            <View key={test.c || test.n} style={styles.chip}>
              <AppText sm style={styles.flex}>
                {test.n + (test.c ? ' · ' + test.c : '') + ' · ' + INR(test.lp)}
              </AppText>
              <Pressable
                onPress={() => {
                  form.tests = tests.filter(other => other !== test);
                  refresh();
                }}
                hitSlop={8}
                accessibilityLabel={'Remove ' + test.n}>
                <AppText bold color={colors.bad}>
                  ×
                </AppText>
              </Pressable>
            </View>
          ))}
          <AppText sm muted>
            {tests.length
              ? `${tests.length} test${tests.length === 1 ? '' : 's'} · L2L total ${INR(cyoTotal)}`
              : 'Pick two or more tests. The listed price is the sum of their L2L prices.'}
          </AppText>
        </View>
      )}
      {!!quote.basis && !picked && search.length >= 2 && (
        <View style={styles.results}>
          {isFetching && !matches.length ? (
            <View style={styles.resultNote}>
              <ActivityIndicator color={colors.green} />
            </View>
          ) : (
            matches.map((item, index) => (
              <Pressable
                key={item.code || item.name}
                onPress={() => pick(item)}
                accessibilityState={cyo ? {checked: tests.some(test => test.c === item.code)} : undefined}
                accessibilityRole="button"
                accessibilityLabel={item.name}
                style={[styles.result, {borderTopWidth: index ? 1 : 0}]}>
                <View style={styles.flex}>
                  <AppText sm bold>
                    {(cyo ? (tests.some(test => test.c === item.code) ? '☑ ' : '☐ ') : '') + item.name}
                  </AppText>
                  {item.variants && item.variants.length > 1 ? (
                    <>
                      <AppText sm muted>
                        {[item.code + ' +' + (item.variants.length - 1), item.method || item.department].filter(Boolean).join(' · ')}
                      </AppText>
                      <View style={[styles.smpPill, styles.smpPillMany]}>
                        <AppText sm bold color="#6B4200">
                          {'🧪 ' + item.variants.length + ' sample types'}
                        </AppText>
                      </View>
                    </>
                  ) : (
                    <AppText sm muted>
                      {[item.code, group ? item.method || item.department : item.department, item.sample_type]
                        .filter(Boolean)
                        .join(' · ')}
                    </AppText>
                  )}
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
                {cyo
                  ? 'No test in the list matches. Type more of the name or the code.'
                  : mustPick
                  ? 'Not in the eDOS list. Pick the test from the list so its code and L2L price are known.'
                  : 'Not in the test list. You can still add it: keep the name you typed and enter the listed price.'}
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
          {`✓ From the test list (${form.code}${sampleText ? ' · ' + sampleText : ''}). The listed price is its L2L price.`}
        </AppText>
      )}
      {picked && form.anyS && (
        <AppText sm muted style={styles.pickedNote}>
          {'Any sample type: ' + (form.alt || []).join(', ')}
        </AppText>
      )}
      <FieldRow>
        <Field
          label="Listed ₹"
          value={cyo ? (tests.length ? String(cyoTotal) : '') : str(form.lp)}
          onChangeText={text => setField('lp', digits(text))}
          keyboardType="numeric"
          placeholder="L2L price"
          // A picked item is priced by the test list; only a hand-typed test takes a typed price.
          readOnly={!quote.basis || cyo || (picked && +form.lp > 0)}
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
      <SampleTypeSheet
        item={choosing}
        current={choosing && choosing.name === form.q ? {code: form.code, anyS: form.anyS} : undefined}
        onClose={() => setChoosing(null)}
        onChoose={chosen}
      />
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
  chips: {gap: vs(6), marginTop: vs(-6), marginBottom: vs(12)},
  smpPill: {alignSelf: 'flex-start', borderRadius: ms(8), paddingHorizontal: ms(8), paddingVertical: vs(2), marginTop: vs(4)},
  smpPillMany: {backgroundColor: '#FCEBC8', borderWidth: 1, borderColor: '#E9C46A'},
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ms(8),
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: ms(10),
    paddingHorizontal: ms(10),
    paddingVertical: vs(6),
  },
});
