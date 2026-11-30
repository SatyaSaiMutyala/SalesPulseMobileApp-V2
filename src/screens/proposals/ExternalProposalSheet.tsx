import React, {useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {
  AppText,
  Button,
  ChoiceChips,
  DateField,
  Field,
  Sheet,
} from '../../components/ui';
import {colors, vs} from '../../theme';
import {CustomerPicker} from './CustomerPicker';

/** What happens to an external proposal once it is registered. */
export const NEXT_STEPS = ['Submit for approval', 'Keep as draft'];

type Props = {
  /** {org, ref, dt, val, st (the next step), fl}; null when the sheet is closed. */
  form: any;
  /** The tier an external proposal starts at, e.g. "Full" (from the server's rules). */
  tier: string;
  error: string;
  saving?: boolean;
  onChange: (form: any) => void;
  onCancel: () => void;
  onRegister: () => void;
};

/** Registers a proposal that was prepared outside Sales Pulse (no document, just the record). */
export function ExternalProposalSheet({
  form,
  tier,
  error,
  saving,
  onChange,
  onCancel,
  onRegister,
}: Props) {
  const [picking, setPicking] = useState(false);
  return (
    <>
      <Sheet
        visible={!!form}
        onClose={onCancel}
        title="Register an external proposal"
        footer={
          <>
            <Button variant="outline" title="Cancel" onPress={onCancel} />
            <Button
              variant="gold"
              title="Register proposal"
              loading={saving}
              onPress={onRegister}
            />
          </>
        }>
        {form && (
          <>
            <AppText sm muted style={styles.mb8}>
              For proposals prepared outside Sales Pulse
            </AppText>
            <Field
              label="Client"
              value={form.org}
              onChangeText={org => onChange({...form, org})}
            />
            <Button
              small
              variant="outline"
              icon="search"
              title="Choose from your pipeline"
              onPress={() => setPicking(true)}
            />
            <View style={styles.gap} />
            <Field
              label="Their reference no."
              value={form.ref}
              onChangeText={ref => onChange({...form, ref})}
            />
            <DateField
              label="Date"
              value={form.dt}
              onChange={dt => onChange({...form, dt})}
            />
            <Field
              label="Value (₹)"
              value={form.val}
              onChangeText={val =>
                onChange({...form, val: val.replace(/\D/g, '')})
              }
              keyboardType="numeric"
            />
            <ChoiceChips
              label="Next step"
              value={form.st}
              onChange={st => onChange({...form, st})}
              options={NEXT_STEPS}
            />
            {!!tier && (
              <AppText sm muted style={styles.tierNote}>
                {`External proposals are ${tier} tier or higher.`}
              </AppText>
            )}
            <Field
              label="Proposal file name"
              value={form.fl}
              onChangeText={fl => onChange({...form, fl})}
              hint="Only the file name is kept."
            />
            {!!error && <AppText color={colors.bad}>{error}</AppText>}
          </>
        )}
      </Sheet>
      <CustomerPicker
        visible={picking}
        onClose={() => setPicking(false)}
        onPick={customer => onChange({...form, org: customer.org})}
      />
    </>
  );
}

const styles = StyleSheet.create({
  mb8: {marginBottom: vs(8)},
  gap: {height: vs(10)},
  tierNote: {marginTop: vs(-6), marginBottom: vs(10)},
});
