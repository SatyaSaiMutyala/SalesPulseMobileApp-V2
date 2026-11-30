import React from 'react';
import {Button, Field, SelectField, Sheet} from '../../components/ui';

type Props = {
  /** The contact being added / edited; null hides the sheet. */
  draft: any | null;
  onChange: (draft: any) => void;
  errors: {name?: string; ph?: string; biz?: string};
  /** Choices for the three dropdowns, from the server (Dropdown Master in the database). */
  authorities: string[];
  departments: string[];
  salutations: string[];
  /** True while the contact is being sent to the server. */
  saving?: boolean;
  onSave: () => void;
  onClose: () => void;
};

/** Add / edit contact form. */
export function ContactFormSheet({
  draft,
  onChange,
  errors,
  authorities,
  departments,
  salutations,
  saving,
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
          <Button
            variant="gold"
            title={saving ? 'Saving…' : 'Save contact'}
            loading={saving}
            onPress={onSave}
          />
        </>
      }>
      {draft && (
        <>
          <SelectField
            label="Salutation"
            value={draft.sal || ''}
            onChange={sal => set({sal})}
            options={salutations}
            placeholder="Select"
          />
          <Field
            label="Name *"
            value={draft.name}
            onChangeText={name => set({name})}
            error={errors.name}
          />
          {/* The business is chosen when the contact is added and stays fixed afterwards. */}
          <Field
            label={draft.id ? 'Business' : 'Business *'}
            value={draft.biz}
            onChangeText={biz => set({biz})}
            readOnly={!!draft.id}
            error={errors.biz}
            hint={draft.id ? undefined : 'Type the name as it is in the pipeline to link the contact to it.'}
          />
          <SelectField
            label="Department"
            value={draft.dep || ''}
            onChange={dep => set({dep})}
            options={departments}
            placeholder="Select department"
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
          <SelectField
            label="Authority"
            value={draft.auth === 'N/A' ? '' : draft.auth || ''}
            onChange={auth => set({auth: auth || 'N/A'})}
            options={authorities}
            placeholder="Select authority"
          />
        </>
      )}
    </Sheet>
  );
}
