import React, {useState} from 'react';
import {Modal, StyleSheet, View} from 'react-native';
import {KeyboardAvoider} from '../../components/ui/KeyboardAvoider';
import {AppText, Button, Field} from '../../components/ui';
import {colors, ms, s, vs} from '../../theme';
import {digitsOnly} from './campHelpers';

/** What a decision dialog asks for, and what to do with the answer. */
export type CampPrompt = {
  title: string;
  subtitle?: string;
  label: string;
  placeholder?: string;
  /** Label of an optional numeric field (e.g. a cost ceiling). */
  extra?: string;
  button: string;
  danger?: boolean;
  /** Error shown when the text is left empty. */
  need?: string;
  onSubmit: (text: string, extraValue: string) => void;
};

/** Centred dialog that collects a reason / note before a decision is recorded. */
export function CampPromptModal({prompt, onClose}: {prompt: CampPrompt; onClose: () => void}) {
  const [text, setText] = useState('');
  const [extra, setExtra] = useState('');
  const [error, setError] = useState('');

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoider style={styles.backdrop}>
        <View style={styles.box}>
          <AppText lg>{prompt.title}</AppText>
          {!!prompt.subtitle && (
            <AppText sm muted style={styles.subtitle}>
              {prompt.subtitle}
            </AppText>
          )}
          <Field
            label={prompt.label}
            value={text}
            onChangeText={value => {
              setText(value);
              setError('');
            }}
            multiline
            placeholder={prompt.placeholder}
            error={error || undefined}
          />
          {!!prompt.extra && (
            <Field
              label={prompt.extra}
              value={extra}
              onChangeText={value => setExtra(digitsOnly(value))}
              keyboardType="numeric"
              placeholder="No limit"
            />
          )}
          <View style={styles.buttons}>
            <Button variant="outline" title="Cancel" onPress={onClose} />
            <Button
              variant={prompt.danger ? 'danger' : 'gold'}
              title={prompt.button}
              onPress={() => {
                const trimmed = text.trim();
                if (trimmed) {
                  onClose();
                  prompt.onSubmit(trimmed, extra);
                } else {
                  setError(prompt.need || 'This is required.');
                }
              }}
            />
          </View>
        </View>
      </KeyboardAvoider>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: '#000A',
    alignItems: 'center',
    justifyContent: 'center',
    padding: ms(20),
  },
  box: {
    width: '100%',
    maxWidth: s(380),
    backgroundColor: colors.white,
    borderRadius: ms(20),
    padding: ms(18),
  },
  subtitle: {marginTop: vs(4), marginBottom: vs(10)},
  buttons: {flexDirection: 'row', gap: ms(10)},
});
