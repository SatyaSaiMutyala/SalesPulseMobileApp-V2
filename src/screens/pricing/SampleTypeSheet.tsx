import React, {useEffect, useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {AppText, Button, Sheet} from '../../components/ui';
import type {CatalogueItem} from '../../features/quotes/quotesApi';
import {INR} from '../../services/pricing';
import {colors, ms, vs} from '../../theme';

/** What was chosen: one sample type's code, or any of them. */
export type SampleChoice = {code: string; smp: string} | {any: true};

type Props = {
  /** The test, with its sample-type codes; null when closed. */
  item: CatalogueItem | null;
  /** The code (or "any") already on the form, to start from. */
  current?: {code?: string; anyS?: boolean};
  onClose: () => void;
  onChoose: (choice: SampleChoice) => void;
};

/**
 * "Which sample type?", as on the website: eDOS lists some tests under one code per sample type
 * (GeneXpert MTB: PR471 Sputum, PR668 Pus). The price is for the sample type the client will send,
 * or, ticked, for any of them.
 */
export function SampleTypeSheet({item, current, onClose, onChoose}: Props) {
  const variants = item?.variants || [];
  const [code, setCode] = useState('');
  const [any, setAny] = useState(false);
  const [error, setError] = useState('');

  // Each time it opens, start from what the form already has.
  useEffect(() => {
    if (item) {
      const known = variants.some(v => v.code === current?.code);
      setAny(!!current?.anyS && known);
      setCode(!current?.anyS && known ? current?.code || '' : '');
      setError('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item]);

  const proceed = () => {
    if (any) {
      return onChoose({any: true});
    }
    const chosen = variants.find(v => v.code === code);
    if (!chosen) {
      setError('Choose a sample type, or tick “Apply for any sample type”.');
      return;
    }
    onChoose({code: chosen.code, smp: chosen.sample_type});
  };

  return (
    <Sheet
      visible={!!item}
      onClose={onClose}
      title="Which sample type?"
      footer={
        <View style={styles.actions}>
          <View style={styles.flex}>
            <Button variant="outline" title="Cancel" onPress={onClose} />
          </View>
          <View style={styles.flex}>
            <Button variant="primary" title="Proceed" onPress={proceed} />
          </View>
        </View>
      }>
      {!!item && (
        <>
          <View style={styles.head}>
            <AppText bold>{item.name}</AppText>
            <AppText sm muted>
              {'L2L ' + INR(item.listed || 0) + (item.method ? ' · ' + item.method : '')}
            </AppText>
          </View>
          <AppText sm muted style={styles.intro}>
            {`This test is listed under ${variants.length} codes, one for each sample type. Choose the one the client will send.`}
          </AppText>
          <View accessibilityRole="radiogroup" style={styles.list}>
            {variants.map(v => {
              const on = !any && code === v.code;
              return (
                <Pressable
                  key={v.code}
                  disabled={any}
                  onPress={() => {
                    setCode(v.code);
                    setError('');
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{checked: on, disabled: any}}
                  accessibilityLabel={(v.sample_type || 'Sample type not given') + ' ' + v.code}
                  style={[styles.option, on && styles.optionOn, any && styles.optionOff]}>
                  <View style={[styles.radio, on && styles.radioOn]}>{on && <View style={styles.dot} />}</View>
                  <AppText bold style={styles.flex}>
                    {v.sample_type || 'Sample type not given'}
                  </AppText>
                  <AppText sm muted>
                    {v.code}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
          <Pressable
            onPress={() => {
              setAny(!any);
              setError('');
            }}
            accessibilityRole="checkbox"
            accessibilityState={{checked: any}}
            accessibilityLabel="Apply for any sample type"
            style={[styles.any, any && styles.anyOn]}>
            <View style={[styles.box, any && styles.boxOn]}>
              {any && (
                <AppText bold color={colors.white}>
                  ✓
                </AppText>
              )}
            </View>
            <View style={styles.flex}>
              <AppText bold>Apply for any sample type</AppText>
              <AppText sm muted>
                The special price holds whichever of these samples the client sends.
              </AppText>
            </View>
          </Pressable>
          {!!error && (
            <AppText sm bold color={colors.bad} style={styles.error}>
              {error}
            </AppText>
          )}
        </>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  head: {gap: vs(2), marginBottom: vs(8)},
  intro: {marginBottom: vs(10)},
  list: {gap: vs(8), marginBottom: vs(12)},
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ms(10),
    borderWidth: 1.5,
    borderColor: colors.line,
    borderRadius: ms(12),
    padding: ms(12),
    backgroundColor: colors.white,
  },
  optionOn: {borderColor: colors.green, backgroundColor: '#EEF7F4'},
  optionOff: {opacity: 0.45},
  radio: {
    width: ms(20),
    height: ms(20),
    borderRadius: ms(10),
    borderWidth: 2,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOn: {borderColor: colors.green},
  dot: {width: ms(10), height: ms(10), borderRadius: ms(5), backgroundColor: colors.green},
  any: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ms(10),
    borderWidth: 1.5,
    borderColor: '#E9C46A',
    borderRadius: ms(12),
    padding: ms(12),
    backgroundColor: '#FFF8E6',
  },
  anyOn: {borderColor: '#B7791F', backgroundColor: '#FCEBC8'},
  box: {
    width: ms(22),
    height: ms(22),
    borderRadius: ms(6),
    borderWidth: 2,
    borderColor: '#B7791F',
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxOn: {backgroundColor: '#B7791F'},
  error: {marginTop: vs(10)},
  actions: {flexDirection: 'row', gap: ms(10)},
});
