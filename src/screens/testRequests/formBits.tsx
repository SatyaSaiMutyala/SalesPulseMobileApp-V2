import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppText, Field } from '../../components/ui';
import { colors } from '../../theme';

/** What every form step gets: the draft and the two ways of changing it. */
export type StepProps = {
  request: any;
  /** Set one value by dotted path, e.g. `params.0.name`. */
  setValue: (path: string, value: any) => void;
  /** Change a copy of the draft (add / remove list entries). */
  mutate: (change: (draft: any) => void) => void;
};

type PathFieldProps = {
  request: any;
  setValue: (path: string, value: any) => void;
  label: string;
  path: string;
  /** Digits only; stored as a number (or '' when emptied). */
  numeric?: boolean;
  placeholder?: string;
  hint?: string;
  multiline?: boolean;
};

/** A text field bound to a dotted path in the draft. */
export function PathField({
  request,
  setValue,
  label,
  path,
  numeric,
  placeholder,
  hint,
  multiline,
}: PathFieldProps) {
  const value = path.split('.').reduce((node: any, key) => node[key], request);
  return (
    <Field
      label={label}
      value={String(value ?? '')}
      onChangeText={text =>
        setValue(
          path,
          numeric ? (text === '' ? '' : +text.replace(/\D/g, '') || 0) : text,
        )
      }
      keyboardType={numeric ? 'numeric' : 'default'}
      placeholder={placeholder}
      hint={hint}
      multiline={multiline}
    />
  );
}

/** Title row of a list entry card, with an optional "Remove". */
export function EntryHead({
  title,
  onRemove,
}: {
  title: string;
  onRemove?: () => void;
}) {
  return (
    <View style={styles.between}>
      <AppText bold>{title}</AppText>
      {!!onRemove && (
        <Pressable onPress={onRemove}>
          <AppText bold color={colors.bad}>
            Remove
          </AppText>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  between: { flexDirection: 'row', justifyContent: 'space-between' },
});
