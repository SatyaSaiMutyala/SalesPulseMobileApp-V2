import React, {useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {AppText, Button, Field, Sheet} from '../../components/ui';
import {aCalc, INR, ME, nowS, NUM, PAYM, tn} from '../../services/camps';
import {colors, ms, vs} from '../../theme';
import {FigureStrip} from './CampParts';
import {clone, digitsOnly, str} from './campHelpers';

type Props = {
  camp: any;
  onClose: () => void;
  /** (actuals to store, their computed totals, true when editing earlier results) */
  onSave: (actuals: any, totals: any, isEdit: boolean) => void;
};

/** Post-camp actuals: footfall, samples, tests done per line and money received by method. */
export function CampResultsSheet({camp, onClose, onSave}: Props) {
  const [form, setForm] = useState<any>(() =>
    camp.act
      ? clone(camp.act)
      : {
          held: camp.d1,
          footfall: '',
          samples: '',
          lines: camp.lines.map((line: any) => ({n: line.n, vol: '', price: line.cp})),
          recv: {},
          note: '',
        },
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const totals = aCalc(form);
  const isFree = camp.type === 'free';

  const save = () => {
    const found: Record<string, string> = {};
    if (!form.held) {
      found.held = 'Required';
    } else if (!/^\d{4}-\d{2}-\d{2}$/.test(form.held)) {
      found.held = 'Use YYYY-MM-DD';
    }
    if (form.footfall === '' || +form.footfall < 0) {
      found.footfall = 'Enter a number';
    }
    if (form.samples === '' || +form.samples < 0) {
      found.samples = 'Enter a number';
    } else if (+form.samples > +form.footfall) {
      found.samples = 'Cannot be more than the footfall';
    }
    if (form.lines.some((line: any) => line.vol === '' || +line.vol < 0)) {
      found.lines = 'Enter the number of tests done for every line. Use 0 if none.';
    } else if (!isFree && form.lines.some((line: any) => +line.vol > 0 && !(+line.price > 0))) {
      found.lines = 'Enter the price each for every test that was done.';
    }
    if (totals.rc > totals.amt) {
      found.recv = 'Received amount cannot be more than the camp amount (' + INR(totals.amt) + ').';
    }
    if (Object.keys(found).length) {
      setErrors(found);
      return;
    }
    onSave(
      {
        held: form.held,
        footfall: +form.footfall,
        samples: +form.samples,
        lines: form.lines.map((line: any) => ({n: line.n, vol: +line.vol, price: +line.price || 0})),
        recv: Object.fromEntries(PAYM.map(method => [method, +(form.recv || {})[method] || 0])),
        note: String(form.note || '').trim(),
        at: nowS(),
        by: ME,
      },
      totals,
      !!camp.act,
    );
  };

  return (
    <Sheet
      visible
      onClose={onClose}
      title="Record camp results"
      footer={
        <>
          <Button variant="outline" title="Cancel" onPress={onClose} />
          <Button variant="gold" title={camp.act ? 'Save changes' : 'Save results'} onPress={save} />
        </>
      }>
      <AppText sm muted style={styles.intro}>
        {camp.title}. Enter what actually happened at the camp. It is compared with what was expected.
      </AppText>
      <Field
        label="Date the camp was held"
        value={str(form.held)}
        onChangeText={value => {
          setForm({...form, held: value});
          setErrors({...errors, held: ''});
        }}
        error={errors.held || undefined}
        hint="YYYY-MM-DD"
      />
      <Field
        label="Actual footfall"
        value={str(form.footfall)}
        onChangeText={value => {
          setForm({...form, footfall: digitsOnly(value)});
          setErrors({...errors, footfall: ''});
        }}
        keyboardType="numeric"
        error={errors.footfall || undefined}
        hint={'Expected ' + NUM(camp.footfall)}
      />
      <Field
        label="Samples collected"
        value={str(form.samples)}
        onChangeText={value => {
          setForm({...form, samples: digitsOnly(value)});
          setErrors({...errors, samples: ''});
        }}
        keyboardType="numeric"
        error={errors.samples || undefined}
        hint={'Expected ' + NUM(camp.samples)}
      />
      <AppText mono sm muted bold style={styles.heading}>
        TESTS DONE, BY TEST
      </AppText>
      {form.lines.map((line: any, index: number) => {
        const expected = camp.lines.find((campLine: any) => campLine.n === line.n) || {vol: 0};
        const setLine = (key: string, value: string) => {
          const next = clone(form);
          next.lines[index][key] = digitsOnly(value);
          setForm(next);
          setErrors({...errors, lines: ''});
        };
        return (
          <View key={line.n} style={styles.line}>
            <AppText bold sm>
              {tn(line.n)}
            </AppText>
            <AppText sm muted style={styles.lineSub}>
              Expected {NUM(expected.vol)} · amount{' '}
              <AppText sm bold>
                {INR((+line.vol || 0) * (+line.price || 0))}
              </AppText>
            </AppText>
            <View style={styles.pair}>
              <View style={styles.flex}>
                <Field
                  label="Actual done"
                  value={str(line.vol)}
                  onChangeText={value => setLine('vol', value)}
                  keyboardType="numeric"
                />
              </View>
              <View style={styles.flex}>
                <Field
                  label="Price each ₹"
                  value={str(line.price)}
                  onChangeText={value => setLine('price', value)}
                  keyboardType="numeric"
                />
              </View>
            </View>
          </View>
        );
      })}
      {!!errors.lines && (
        <AppText sm bold color={colors.bad} style={styles.linesError}>
          {errors.lines}
        </AppText>
      )}
      <AppText mono sm muted bold style={styles.heading}>
        {isFree ? 'MONEY RECEIVED' : 'RECEIVED BY METHOD'}
      </AppText>
      {isFree && (
        <AppText sm muted style={styles.heading}>
          This was a free camp, so no money is collected. Leave the amounts at zero.
        </AppText>
      )}
      <View style={styles.methods}>
        {PAYM.map(method => (
          <View key={method} style={styles.method}>
            <Field
              label={method + ' ₹'}
              value={str((form.recv || {})[method])}
              onChangeText={value => {
                setForm({...form, recv: {...(form.recv || {}), [method]: digitsOnly(value)}});
                setErrors({...errors, recv: ''});
              }}
              keyboardType="numeric"
            />
          </View>
        ))}
      </View>
      {!!errors.recv && (
        <AppText sm bold color={colors.bad} style={styles.recvError}>
          {errors.recv}
        </AppText>
      )}
      <FigureStrip
        rows={[
          ['Tests done', NUM(totals.tv)],
          ['Camp amount', INR(totals.amt)],
          ['Received', INR(totals.rc)],
          ['Outstanding', INR(totals.out), totals.out > 0 ? 'neg' : 'pos'],
        ]}
      />
      <View style={styles.gap} />
      <Field
        label="Note (optional)"
        value={str(form.note)}
        onChangeText={value => setForm({...form, note: value})}
        multiline
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  intro: {marginBottom: vs(12)},
  heading: {marginBottom: vs(8)},
  line: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: ms(14),
    padding: ms(10),
    marginBottom: vs(10),
    backgroundColor: colors.white,
  },
  lineSub: {marginBottom: vs(8)},
  pair: {flexDirection: 'row', gap: ms(10)},
  linesError: {marginBottom: vs(10)},
  methods: {flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between'},
  method: {width: '48.5%'},
  recvError: {marginBottom: vs(6)},
  gap: {height: vs(12)},
});
