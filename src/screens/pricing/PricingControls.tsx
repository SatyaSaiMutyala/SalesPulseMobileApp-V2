import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {AppText} from '../../components/ui';
import {colors, fs, ms, s, vs} from '../../theme';

type OptionChipsProps = {
  label?: string;
  value: any;
  onChange: (key: any) => void;
  /** `[key, label]` pairs. */
  options: [any, string][];
  disabled?: boolean;
};

/** Wrapping row of square-ish option chips with an optional label. */
export function OptionChips({label, value, onChange, options, disabled}: OptionChipsProps) {
  return (
    <View style={styles.chipsWrap}>
      {!!label && (
        <AppText bold style={styles.label}>
          {label}
        </AppText>
      )}
      <View style={styles.chipsRow}>
        {options.map(([key, text]) => {
          const selected = value === key;
          return (
            <Pressable
              key={String(key)}
              disabled={disabled}
              onPress={() => onChange(key)}
              style={[
                styles.chip,
                {
                  backgroundColor: selected ? colors.green : colors.white,
                  borderColor: selected ? colors.green : colors.fieldBorder,
                  opacity: disabled && !selected ? 0.5 : 1,
                },
              ]}>
              <AppText sm bold color={selected ? colors.white : colors.ink}>
                {text}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Lays its children out side by side in equal columns. */
export function FieldRow({children}: {children?: React.ReactNode}) {
  return (
    <View style={styles.fieldRow}>
      {React.Children.map(children, child =>
        child ? <View style={styles.flex}>{child}</View> : null,
      )}
    </View>
  );
}

/** A labelled, computed (non-editable) value drawn like a field. */
export function ReadOnlyValue({label, value, color}: {label: string; value: React.ReactNode; color?: string}) {
  return (
    <View style={styles.readOnlyWrap}>
      <AppText bold style={styles.label}>
        {label}
      </AppText>
      <View style={styles.readOnlyBox}>
        <AppText bold color={color}>
          {value}
        </AppText>
      </View>
    </View>
  );
}

/** Numbered step heading inside a card. */
export function StepHeader({step, title, subtitle}: {step: number; title: string; subtitle?: string}) {
  return (
    <View style={styles.stepRow}>
      <View style={styles.stepBadge}>
        <AppText sm bold color={colors.white}>
          {step}
        </AppText>
      </View>
      <View style={styles.flex}>
        <AppText bold>{title.toUpperCase()}</AppText>
        {!!subtitle && (
          <AppText sm muted>
            {subtitle}
          </AppText>
        )}
      </View>
    </View>
  );
}

export type MiniButtonKind = 'primary' | 'purple' | 'danger' | 'outline';

const MINI_COLORS: Record<MiniButtonKind, [string, string]> = {
  primary: [colors.green, colors.white],
  purple: ['#EDE7F8', '#4A2F86'],
  danger: ['#F2DAD7', '#8A1F12'],
  outline: [colors.white, colors.ink],
};

/** Compact inline action button used on quote lines. */
export function MiniButton({title, onPress, kind}: {title: string; onPress: () => void; kind?: MiniButtonKind}) {
  const [bg, fg] = MINI_COLORS[kind || 'outline'];
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.mini,
        {backgroundColor: bg, borderColor: kind && kind !== 'outline' ? bg : colors.line},
      ]}>
      <AppText sm bold color={fg}>
        {title}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  label: {fontSize: fs(14), marginBottom: vs(6)},
  chipsWrap: {marginBottom: vs(12)},
  chipsRow: {flexDirection: 'row', flexWrap: 'wrap', gap: ms(6)},
  chip: {
    paddingHorizontal: s(12),
    height: vs(38),
    borderRadius: ms(10),
    justifyContent: 'center',
    borderWidth: 1.5,
  },
  fieldRow: {flexDirection: 'row', gap: ms(10)},
  readOnlyWrap: {marginBottom: vs(14)},
  readOnlyBox: {
    minHeight: vs(52),
    borderRadius: ms(14),
    backgroundColor: '#EFEBDD',
    justifyContent: 'center',
    paddingHorizontal: s(14),
  },
  stepRow: {flexDirection: 'row', gap: ms(10), alignItems: 'center', marginBottom: vs(12)},
  stepBadge: {
    width: s(28),
    height: s(28),
    borderRadius: ms(8),
    backgroundColor: colors.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mini: {
    paddingHorizontal: s(12),
    height: vs(36),
    borderRadius: ms(10),
    justifyContent: 'center',
    borderWidth: 1,
  },
});
