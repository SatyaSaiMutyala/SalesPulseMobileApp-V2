import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {AppText, Field} from '../../components/ui';
import {CAT, INR, NUM, payOpts, tcd, tn} from '../../services/camps';
import {colors, fs, ms, vs} from '../../theme';
import {ActionButton, FigureStrip} from './CampParts';
import {FormChoice, WizardStepProps} from './CampWizardBits';
import {clone, digitsOnly, str} from './campHelpers';

type Props = WizardStepProps & {
  /** Whether the catalogue list is open */
  listOpen: boolean;
  setListOpen: (open: boolean) => void;
};

/** Step 3: tests and packages offered, with camp price and expected count, and who pays. */
export function CampStepTests(props: Props) {
  const {form, errors, setForm, setErrors, fin, listOpen, setListOpen} = props;

  const setLine = (index: number, key: string, text: string) => {
    const next = clone(form);
    const digits = digitsOnly(text);
    next.lines[index][key] = digits === '' ? '' : +digits;
    setForm(next);
    if (errors.lines) {
      setErrors({...errors, lines: ''});
    }
  };

  // Catalogue entries ([name, listed price]) not yet on the request.
  const available = CAT.filter((entry: any[]) => !form.lines.some((line: any) => line.n === entry[0]));

  return (
    <>
      {form.type === 'free' && (
        <View style={styles.note}>
          <AppText sm>
            A free camp can price tests at ₹0. TDPL bears the cost, so the follow-up business below has to justify
            it.
          </AppText>
        </View>
      )}
      {form.lines.length ? (
        form.lines.map((line: any, index: number) => (
          <View key={line.n} style={styles.line}>
            <View style={styles.lineHead}>
              <AppText sm bold style={styles.flex}>
                {tn(line.n)}
              </AppText>
              <Pressable
                onPress={() => {
                  const next = clone(form);
                  next.lines.splice(index, 1);
                  setForm(next);
                }}
                accessibilityLabel={'Remove ' + line.n}>
                <AppText sm bold color={colors.bad}>
                  Remove
                </AppText>
              </Pressable>
            </View>
            <AppText sm muted style={styles.lineSub}>
              Listed ₹{NUM(line.lp)} · {line.lp ? Math.round(100 * (1 - (+line.cp || 0) / line.lp)) : 0}% off ·
              revenue{' '}
              <AppText sm bold>
                {INR((+line.cp || 0) * (+line.vol || 0))}
              </AppText>
            </AppText>
            <View style={styles.pair}>
              <View style={styles.flex}>
                <Field
                  label="Camp price ₹"
                  value={str(line.cp)}
                  onChangeText={text => setLine(index, 'cp', text)}
                  keyboardType="numeric"
                />
              </View>
              <View style={styles.flex}>
                <Field
                  label="Expected"
                  value={str(line.vol)}
                  onChangeText={text => setLine(index, 'vol', text)}
                  keyboardType="numeric"
                />
              </View>
            </View>
          </View>
        ))
      ) : (
        <View style={styles.empty}>
          <AppText sm muted>
            Add the tests or packages you will offer at the camp.
          </AppText>
        </View>
      )}
      <ActionButton
        title={listOpen ? 'Close the list' : '+ Add a test or package'}
        onPress={() => setListOpen(!listOpen)}
      />
      {listOpen && (
        <View style={styles.list}>
          {available.map((entry: any[], index: number) => (
            <Pressable
              key={entry[0]}
              onPress={() => {
                const next = clone(form);
                next.lines.push({n: entry[0], lp: entry[1], cp: form.type === 'free' ? 0 : '', vol: ''});
                setForm(next);
                setListOpen(false);
                setErrors({...errors, lines: ''});
              }}
              style={[styles.listRow, {borderTopWidth: index ? 1 : 0}]}>
              <AppText sm style={styles.flex}>
                {tcd(entry[0]) ? tcd(entry[0]) + '  ' : ''}
                {entry[0]}
              </AppText>
              <AppText sm muted>
                {INR(entry[1])}
              </AppText>
            </Pressable>
          ))}
        </View>
      )}
      {!!errors.lines && (
        <AppText sm bold color={colors.bad} style={styles.linesError}>
          {errors.lines}
        </AppText>
      )}
      <View style={styles.gap} />
      <FormChoice wizard={props} name="pay" label="Who pays, and how" options={payOpts(form.type)} />
      <FigureStrip
        rows={[
          ['Listed value', INR(fin.lv)],
          ['Camp value', INR(fin.cv)],
          ['Average discount', fin.disc + '%'],
        ]}
      />
      <AppText sm muted style={styles.sampleNote}>
        Listed prices are sample figures until the live price list is connected.
      </AppText>
    </>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  note: {backgroundColor: '#F7F4EA', borderRadius: ms(12), padding: ms(12), marginBottom: vs(12)},
  line: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: ms(14),
    padding: ms(10),
    marginBottom: vs(10),
    backgroundColor: colors.white,
  },
  lineHead: {flexDirection: 'row', gap: ms(8)},
  lineSub: {marginBottom: vs(8)},
  pair: {flexDirection: 'row', gap: ms(10)},
  empty: {padding: ms(16), alignItems: 'center'},
  list: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: ms(12),
    overflow: 'hidden',
    backgroundColor: colors.white,
    marginTop: vs(8),
  },
  listRow: {flexDirection: 'row', padding: ms(11), borderColor: colors.line},
  linesError: {marginTop: vs(10)},
  gap: {height: vs(14)},
  sampleNote: {marginTop: vs(8), fontSize: fs(12)},
});
