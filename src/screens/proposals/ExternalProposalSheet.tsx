import React from 'react';
import {Pressable, ScrollView, StyleSheet} from 'react-native';
import {AppText, Button, ChoiceChips, Field, Sheet} from '../../components/ui';
import {colors, ms, s, vs} from '../../theme';
import {CLIENTS} from './proposalHelpers';

type Props = {
  /** {org, ref, dt, val, st, fl}; null when the sheet is closed. */
  form: any;
  error: string;
  onChange: (form: any) => void;
  onCancel: () => void;
  onRegister: () => void;
};

/** Registers a proposal that was prepared outside Sales Pulse (no document, just the record). */
export function ExternalProposalSheet({form, error, onChange, onCancel, onRegister}: Props) {
  return (
    <Sheet
      visible={!!form}
      onClose={onCancel}
      title="Register an external proposal"
      footer={
        <>
          <Button variant="outline" title="Cancel" onPress={onCancel} />
          <Button variant="gold" title="Register proposal" onPress={onRegister} />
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
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.clientScroll}
            contentContainerStyle={styles.chipRow}>
            {CLIENTS.map(client => (
              <Pressable
                key={client.id}
                onPress={() => onChange({...form, org: client.org})}
                style={styles.chip}>
                <AppText sm>{client.org}</AppText>
              </Pressable>
            ))}
          </ScrollView>
          <Field
            label="Their reference no."
            value={form.ref}
            onChangeText={ref => onChange({...form, ref})}
          />
          <Field
            label="Date"
            value={form.dt}
            onChangeText={dt => onChange({...form, dt})}
            hint="YYYY-MM-DD"
          />
          <Field
            label="Value (₹)"
            value={form.val}
            onChangeText={val => onChange({...form, val: val.replace(/\D/g, '')})}
            keyboardType="numeric"
          />
          <ChoiceChips
            label="Status"
            value={form.st}
            onChange={st => onChange({...form, st})}
            options={['Sent', 'Draft', 'Accepted', 'Rejected']}
          />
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
  );
}

const styles = StyleSheet.create({
  mb8: {marginBottom: vs(8)},
  clientScroll: {flexGrow: 0, marginBottom: vs(10)},
  chipRow: {gap: ms(6)},
  chip: {
    paddingHorizontal: s(10),
    height: vs(30),
    borderRadius: ms(10),
    justifyContent: 'center',
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: colors.line,
  },
});
