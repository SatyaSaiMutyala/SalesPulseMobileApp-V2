import React, {useState} from 'react';
import {AppText, Button, ChoiceChips, Field, Sheet} from '../../components/ui';
import {colors} from '../../theme';

type Props = {
  visible: boolean;
  /** The lead's business name. */
  name: string;
  /** The reasons a lead can be lost for (the server's list). */
  reasons: string[];
  onClose: () => void;
  /** The server moves the lead to Lost with this reason. */
  onConfirm: (reason: string, note: string) => void;
};

/** "Mark as lost": a reason is needed, a note is optional. Used for leads and for accounts. */
export function LostSheet({visible, name, reasons, onClose, onConfirm}: Props) {
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const close = () => {
    setReason('');
    setNote('');
    setError('');
    onClose();
  };
  return (
    <Sheet
      visible={visible}
      onClose={close}
      title="Mark as lost"
      footer={
        <>
          <Button variant="outline" title="Cancel" onPress={close} />
          <Button
            variant="danger"
            title="Mark as lost"
            onPress={() => {
              if (!reason) {
                setError('Select a reason');
                return;
              }
              onConfirm(reason, note.trim());
              close();
            }}
          />
        </>
      }>
      <AppText muted>{name}</AppText>
      <ChoiceChips
        label="Reason *"
        value={reason}
        onChange={option => {
          setReason(option);
          setError('');
        }}
        options={reasons}
      />
      {!!error && (
        <AppText sm bold color={colors.bad}>
          {error}
        </AppText>
      )}
      <Field label="Note" value={note} onChangeText={setNote} multiline />
    </Sheet>
  );
}
