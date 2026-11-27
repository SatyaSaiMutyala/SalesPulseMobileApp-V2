import React from 'react';
import {Button, ChoiceChips, Field, Sheet} from '../../components/ui';
import {AUTHORITIES, DEPARTMENTS, SALUTATIONS} from './contactUtils';

type Props = {
  /** The contact being added / edited; null hides the sheet. */
  draft: any | null;
  onChange: (draft: any) => void;
  errors: {name?: string; ph?: string};
  onSave: () => void;
  onClose: () => void;
};

/** Add / edit contact form. */
export function ContactFormSheet({
  draft,
  onChange,
  errors,
  onSave,
  onClose,
}: Props) {
  const set = (patch: any) => onChange({...draft, ...patch});
  return (
    <Sheet
      visible={!!draft}
      onClose={onClose}
      title={draft && draft.id ? 'Edit contact' : 'New contact'}
      footer={
        <>
          <Button variant="outline" title="Cancel" onPress={onClose} />
          <Button variant="gold" title="Save contact" onPress={onSave} />
        </>
      }>
      {draft && (
        <>
          <ChoiceChips
            label="Salutation"
            value={draft.sal}
            onChange={sal => set({sal})}
            options={SALUTATIONS}
          />
          <Field
            label="Name *"
            value={draft.name}
            onChangeText={name => set({name})}
            error={errors.name}
          />
          <Field
            label="Business"
            value={draft.biz}
            onChangeText={biz => set({biz})}
          />
          <ChoiceChips
            label="Department"
            value={draft.dep}
            onChange={dep => set({dep: draft.dep === dep ? '' : dep})}
            options={DEPARTMENTS}
          />
          <Field
            label="Designation"
            value={draft.des}
            onChangeText={des => set({des})}
            placeholder="e.g. owner"
          />
          <Field
            label="Phone"
            value={draft.ph}
            onChangeText={ph => set({ph})}
            keyboardType="phone-pad"
            error={errors.ph}
            hint="10-digit mobile"
          />
          <ChoiceChips
            label="Authority"
            value={draft.auth}
            onChange={auth => set({auth})}
            options={AUTHORITIES}
          />
        </>
      )}
    </Sheet>
  );
}
