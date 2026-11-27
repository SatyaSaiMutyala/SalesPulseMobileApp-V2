import React from 'react';
import {StyleSheet} from 'react-native';
import {AppText, Field} from '../../components/ui';
import {vs} from '../../theme';
import {ChipChoice} from './CampParts';
import {digitsOnly, str} from './campHelpers';

/** What every wizard step gets from the screen. */
export type WizardStepProps = {
  /** The request being drafted */
  form: any;
  errors: Record<string, string>;
  setForm: (next: any) => void;
  setErrors: (next: Record<string, string>) => void;
  /** Sets one field and clears its error */
  setField: (key: string, value: any) => void;
  /** Figures computed from the draft by the camps service */
  fin: any;
};

type FormFieldProps = {
  wizard: WizardStepProps;
  name: string;
  label: string;
  /** Digits only, numeric keyboard */
  numeric?: boolean;
  placeholder?: string;
  hint?: string;
  multiline?: boolean;
};

/** Text field bound to one key of the draft. */
export function FormField({wizard, name, label, numeric, placeholder, hint, multiline}: FormFieldProps) {
  return (
    <Field
      label={label}
      value={str(wizard.form[name])}
      onChangeText={text => wizard.setField(name, numeric ? digitsOnly(text) : text)}
      keyboardType={numeric ? 'numeric' : 'default'}
      placeholder={placeholder}
      hint={hint}
      error={wizard.errors[name] || undefined}
      multiline={multiline}
    />
  );
}

type FormChoiceProps = {wizard: WizardStepProps; name: string; label: string; options: string[]};

/** Chip choice bound to one key of the draft. */
export function FormChoice({wizard, name, label, options}: FormChoiceProps) {
  return (
    <ChipChoice
      label={label}
      value={wizard.form[name]}
      onChange={value => wizard.setField(name, value)}
      options={options.map(option => [option, option])}
      error={wizard.errors[name] || undefined}
    />
  );
}

/** Small-caps heading between groups of fields. */
export function StepLabel({text}: {text: string}) {
  return (
    <AppText mono sm muted bold style={styles.label}>
      {text.toUpperCase()}
    </AppText>
  );
}

const styles = StyleSheet.create({
  label: {marginTop: vs(6), marginBottom: vs(10)},
});
