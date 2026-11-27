import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {colors, fonts, fs, ms, s, vs} from '../../theme';

type Props = {
  label: string;
  value: string | null | undefined;
  onChange: (option: string) => void;
  options: string[];
};

/** Labelled single-choice chips that wrap onto more lines. */
export function ChoiceChips({label, value, onChange, options}: Props) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.row}>
        {options.map(option => {
          const on = value === option;
          return (
            <Pressable
              key={option}
              onPress={() => onChange(option)}
              accessibilityState={{selected: on}}
              style={[styles.chip, on && styles.chipOn]}>
              <Text style={[styles.text, on && styles.textOn]}>{option}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {marginBottom: vs(14)},
  label: {
    fontFamily: fonts.bold,
    fontSize: fs(14),
    marginBottom: vs(6),
    color: colors.ink,
  },
  row: {flexDirection: 'row', flexWrap: 'wrap', gap: ms(8)},
  chip: {
    paddingHorizontal: s(14),
    height: vs(42),
    borderRadius: ms(12),
    justifyContent: 'center',
    backgroundColor: colors.white,
    borderWidth: 1.5,
    borderColor: colors.fieldBorder,
  },
  chipOn: {backgroundColor: colors.green, borderColor: colors.green},
  text: {fontFamily: fonts.bold, color: colors.ink, fontSize: fs(14)},
  textOn: {color: colors.white},
});
