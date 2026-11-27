import React from 'react';
import {KeyboardTypeOptions, StyleSheet, Text, TextInput, View} from 'react-native';
import {colors, fonts, fs, radius, s, vs} from '../../theme';

type Props = {
  label: string;
  value: string;
  onChangeText?: (text: string) => void;
  keyboardType?: KeyboardTypeOptions;
  placeholder?: string;
  multiline?: boolean;
  /** Error message; turns the field red. */
  error?: string | false | null;
  hint?: string;
  readOnly?: boolean;
};

/** Labelled text input. */
export function Field({
  label,
  value,
  onChangeText,
  keyboardType,
  placeholder,
  multiline,
  error,
  hint,
  readOnly,
}: Props) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        editable={!readOnly}
        keyboardType={keyboardType}
        placeholder={placeholder}
        placeholderTextColor={colors.placeholder}
        multiline={multiline}
        accessibilityLabel={label}
        style={[
          styles.input,
          {
            minHeight: vs(multiline ? 96 : 52),
            borderColor: error ? colors.bad : colors.fieldBorder,
            backgroundColor: error ? '#FFF6F4' : colors.white,
            paddingTop: multiline ? vs(12) : 0,
            textAlignVertical: multiline ? 'top' : 'center',
          },
        ]}
      />
      {!!hint && !error && <Text style={styles.hint}>{hint}</Text>}
      {!!error && <Text style={styles.error}>{error}</Text>}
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
  input: {
    borderWidth: 1.5,
    borderRadius: radius.field,
    paddingHorizontal: s(14),
    paddingBottom: 0,
    fontFamily: fonts.regular,
    fontSize: fs(16),
    color: colors.ink,
  },
  hint: {
    fontFamily: fonts.regular,
    fontSize: fs(12.5),
    color: colors.mute,
    marginTop: vs(4),
  },
  error: {
    fontSize: fs(13),
    color: colors.bad,
    fontFamily: fonts.semibold,
    marginTop: vs(4),
  },
});
