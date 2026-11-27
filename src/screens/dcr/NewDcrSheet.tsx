import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {
  AppText,
  Button,
  ChoiceChips,
  Field,
  Icon,
  Sheet,
} from '../../components/ui';
import {colors, ms, vs} from '../../theme';
import {EMPLOYEES} from './dcrHelpers';

const MAX_CALLS = 7;

export type DcrDraft = {emp: string; date: string; calls: string[]};

type Props = {
  draft: DcrDraft | null;
  setDraft: (draft: DcrDraft | null) => void;
  error: string;
  onSave: () => void;
};

/** "Create new DCR" form. */
export function NewDcrSheet({draft, setDraft, error, onSave}: Props) {
  const close = () => setDraft(null);
  return (
    <Sheet
      visible={!!draft}
      onClose={close}
      title="Create new DCR"
      footer={
        <>
          <Button variant="outline" title="Cancel" onPress={close} />
          <Button variant="gold" title="Save DCR" onPress={onSave} />
        </>
      }>
      {draft && (
        <>
          <ChoiceChips
            label="Employee *"
            value={draft.emp}
            onChange={emp => setDraft({...draft, emp})}
            options={EMPLOYEES}
          />
          <Field
            label="Date *"
            value={draft.date}
            onChangeText={date => setDraft({...draft, date})}
            hint="YYYY-MM-DD"
          />
          {draft.calls.map((call, index) => (
            <View key={index} style={styles.callRow}>
              <View style={styles.flex}>
                <Field
                  label={`Call ${index + 1}`}
                  value={call}
                  onChangeText={text =>
                    setDraft({
                      ...draft,
                      calls: draft.calls.map((other, i) =>
                        i === index ? text : other,
                      ),
                    })
                  }
                  placeholder="Call location"
                />
              </View>
              {draft.calls.length > 1 && (
                <Pressable
                  onPress={() =>
                    setDraft({
                      ...draft,
                      calls: draft.calls.filter((_, i) => i !== index),
                    })
                  }
                  style={styles.removeBtn}>
                  <Icon name="close-circle" color={colors.bad} size={26} />
                </Pressable>
              )}
            </View>
          ))}
          <Button
            small
            variant="outline"
            title="+ Add call"
            disabled={draft.calls.length >= MAX_CALLS}
            onPress={() => setDraft({...draft, calls: [...draft.calls, '']})}
          />
          {!!error && (
            <AppText color={colors.bad} style={styles.error}>
              {error}
            </AppText>
          )}
        </>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  callRow: {flexDirection: 'row', gap: ms(8)},
  removeBtn: {marginTop: vs(28)},
  error: {marginTop: vs(8)},
});
