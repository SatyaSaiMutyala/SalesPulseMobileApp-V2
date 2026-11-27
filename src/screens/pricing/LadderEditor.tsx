import React from 'react';
import {Pressable, StyleSheet, TextInput, View} from 'react-native';
import {AppText, Icon} from '../../components/ui';
import {ladOkL, ladTopL} from '../../services/pricing';
import {colors, fonts, fs, ms, s, vs} from '../../theme';
import {str} from './pricingHelpers';

const MODES: [string, string, string][] = [
  ['slab', 'Slab ladder', 'Discount grows with how much of the commitment is met'],
  ['single', 'All-or-nothing', 'One discount if the full commitment is met, nothing otherwise'],
];

type RowProps = {
  text: string;
  value?: any;
  /** Omit for a "No discount" row. */
  onChange?: (value: string) => void;
  /** Highlight (the top step). */
  highlight?: boolean;
  disabled?: boolean;
};

function LadderRow({text, value, onChange, highlight, disabled}: RowProps) {
  return (
    <View style={[styles.row, {backgroundColor: highlight ? '#FFF3D9' : 'transparent'}]}>
      <AppText sm style={styles.flex}>
        {text}
      </AppText>
      {onChange ? (
        <>
          <TextInput
            value={str(value)}
            onChangeText={text2 => onChange(text2.replace(/\D/g, '').slice(0, 2))}
            editable={!disabled}
            keyboardType="numeric"
            accessibilityLabel={'Discount percent, ' + text}
            style={styles.input}
          />
          <AppText sm muted>
            % off L2L
          </AppText>
        </>
      ) : (
        <AppText sm bold>
          No discount
        </AppText>
      )}
    </View>
  );
}

type Props = {
  /** The ladder being edited (`{mode, tiers, single}`); mutated in place. */
  ladder: any;
  disabled?: boolean;
  /** Explanation under the title. */
  head: string;
  /** Called after every change so the owner can re-sync prices and re-render. */
  onChange: () => void;
};

/** Month-end discount ladder editor: slab steps or a single all-or-nothing discount. */
export function LadderEditor({ladder, disabled, head, onChange}: Props) {
  const valid = ladOkL(ladder);
  const monthly = ladder.mode === 'single' ? '' : 'monthly ';

  return (
    <View style={styles.box}>
      <AppText bold>Month-end discount ladder</AppText>
      <AppText sm muted style={styles.head}>
        {head}
      </AppText>
      {MODES.map(([mode, title, subtitle]) => {
        const selected = ladder.mode === mode;
        return (
          <Pressable
            key={mode}
            disabled={disabled}
            onPress={() => {
              ladder.mode = mode;
              onChange();
            }}
            style={[styles.mode, {borderColor: selected ? colors.green : colors.line}]}>
            <Icon
              name={selected ? 'radio-button-on' : 'radio-button-off'}
              color={selected ? colors.green : colors.mute}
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
        );
      })}
      <View style={styles.table}>
        {ladder.mode === 'single' ? (
          <>
            <LadderRow text={`Below 100% of the ${monthly}commitment`} disabled={disabled} />
            <LadderRow
              highlight
              text={`100% of the ${monthly}commitment met`}
              value={ladder.single}
              disabled={disabled}
              onChange={value => {
                ladder.single = value;
                onChange();
              }}
            />
          </>
        ) : (
          <>
            <LadderRow text={`Below ${ladder.tiers[0][0]}% of the ${monthly}commitment`} disabled={disabled} />
            {ladder.tiers.map((tier: any, index: number) => (
              <LadderRow
                key={index}
                highlight={index === ladder.tiers.length - 1}
                text={`At least ${tier[0]}% of the ${monthly}commitment`}
                value={tier[1]}
                disabled={disabled}
                onChange={value => {
                  tier[1] = value;
                  onChange();
                }}
              />
            ))}
          </>
        )}
      </View>
      <AppText sm bold={!valid} color={valid ? colors.mute : colors.bad} style={styles.verdict}>
        {valid
          ? `Highest discount ${ladTopL(ladder)}% off L2L, earned only at full commitment.`
          : 'Discounts must be between 1% and 60%, and never fall as the commitment met rises.'}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  box: {
    borderWidth: 1,
    borderColor: '#EADFC0',
    backgroundColor: '#FFFBF0',
    borderRadius: ms(14),
    padding: ms(12),
    marginBottom: vs(12),
  },
  head: {marginBottom: vs(10)},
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
  table: {
    borderRadius: ms(12),
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#EADFC0',
    backgroundColor: colors.white,
    marginTop: vs(4),
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ms(8),
    paddingVertical: vs(8),
    paddingHorizontal: s(10),
    borderTopWidth: 1,
    borderColor: '#EADFC0',
  },
  input: {
    width: s(58),
    height: vs(42),
    borderWidth: 1.5,
    borderColor: colors.fieldBorder,
    borderRadius: ms(10),
    backgroundColor: colors.white,
    textAlign: 'center',
    fontSize: fs(16),
    fontFamily: fonts.bold,
    color: colors.ink,
    paddingVertical: 0,
  },
  verdict: {marginTop: vs(10)},
});
