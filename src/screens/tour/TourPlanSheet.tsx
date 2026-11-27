import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {AppText, Button, Field, Icon, Sheet} from '../../components/ui';
import {colors, fs, ms, s, vs} from '../../theme';
import {Chip} from './TourParts';
import {
  EMPLOYEES,
  TourDraft,
  formatDate,
  isValidDate,
} from './tourHelpers';

const MAX_CALLS = 10;

type Props = {
  draft: TourDraft | null;
  setDraft: (draft: TourDraft | null) => void;
  error: string;
  setError: (error: string) => void;
  /** Index of the call field being typed in (drives the suggestions list). */
  activeCall: number | null;
  setActiveCall: (index: number | null) => void;
  tours: any[];
  setTours: React.Dispatch<React.SetStateAction<any[]>>;
  /** Every call location used in any plan, for suggestions. */
  knownCalls: string[];
  toast: (text: string) => void;
};

/** Create / edit sheet for one tour plan. */
export function TourPlanSheet({
  draft,
  setDraft,
  error,
  setError,
  activeCall,
  setActiveCall,
  tours,
  setTours,
  knownCalls,
  toast,
}: Props) {
  const close = () => setDraft(null);

  const deletePlan = () => {
    if (!draft) {
      return;
    }
    setTours(list => list.filter(plan => plan.id !== draft.id));
    setDraft(null);
    toast('Plan deleted');
  };

  const savePlan = () => {
    if (!draft) {
      return;
    }
    const calls = draft.calls.map(call => call.trim()).filter(Boolean);
    if (!draft.date || !isValidDate(draft.date)) {
      setError('Choose a date.');
      return;
    }
    // One plan per employee per day.
    if (
      tours.some(
        plan =>
          plan.emp === draft.emp &&
          plan.date === draft.date &&
          plan.id !== draft.id,
      )
    ) {
      setError(
        draft.emp +
          ' already has a plan on ' +
          formatDate(draft.date) +
          '. Edit that one instead.',
      );
      return;
    }
    if (!calls.length) {
      setError('Add at least one call.');
      return;
    }
    const fields = {
      emp: draft.emp,
      date: draft.date,
      calls,
      total: calls.length,
      ta: draft.ta,
    };
    if (draft.id) {
      setTours(list =>
        list.map(plan => (plan.id === draft.id ? {...plan, ...fields} : plan)),
      );
      toast('Plan updated');
    } else {
      setTours(list => [
        ...list,
        {
          ...fields,
          id: Math.max(0, ...list.map(plan => plan.id)) + 1,
          pub: false,
        },
      ]);
      toast('Plan created');
    }
    setDraft(null);
  };

  const setCall = (index: number, value: string) =>
    draft &&
    setDraft({
      ...draft,
      calls: draft.calls.map((call, i) => (i === index ? value : call)),
    });

  return (
    <Sheet
      visible={!!draft}
      onClose={close}
      title={draft && draft.id ? 'Edit tour plan' : 'Create tour plan'}
      footer={
        <>
          {!!(draft && draft.id) && (
            <Button variant="danger" title="Delete" onPress={deletePlan} />
          )}
          <Button variant="outline" title="Cancel" onPress={close} />
          <Button variant="gold" title="Save plan" onPress={savePlan} />
        </>
      }>
      {draft && (
        <>
          <AppText sm muted style={styles.intro}>
            {draft.id ? formatDate(draft.date) + ' · ' + draft.emp : 'Tour plan'}
          </AppText>
          <AppText bold style={styles.label}>
            Employee *
          </AppText>
          <View style={styles.chips}>
            {EMPLOYEES.map(emp => (
              <Chip
                key={emp}
                on={draft.emp === emp}
                label={emp}
                onPress={() => {
                  setDraft({...draft, emp});
                  setError('');
                }}
              />
            ))}
          </View>
          <Field
            label="Date *"
            value={draft.date}
            onChangeText={date => {
              setDraft({...draft, date});
              setError('');
            }}
            hint="YYYY-MM-DD"
          />
          <AppText bold style={styles.label}>
            Calls (up to 10) *
          </AppText>
          {draft.calls.map((call, index) => {
            const suggestions =
              activeCall === index
                ? knownCalls
                    .filter(
                      known =>
                        known
                          .toLowerCase()
                          .includes(call.trim().toLowerCase()) && known !== call,
                    )
                    .slice(0, 5)
                : [];
            return (
              <View key={index} style={styles.callWrap}>
                <View style={styles.callRow}>
                  <View style={styles.callNum}>
                    <AppText sm bold color={colors.white}>
                      {index + 1}
                    </AppText>
                  </View>
                  <View style={styles.flex}>
                    <Field
                      label={'Call ' + (index + 1)}
                      value={call}
                      onChangeText={text => {
                        setCall(index, text);
                        setActiveCall(index);
                        setError('');
                      }}
                      placeholder="Location or customer"
                    />
                  </View>
                  <Pressable
                    onPress={() => {
                      setDraft({
                        ...draft,
                        calls: draft.calls.filter((_, i) => i !== index),
                      });
                      setActiveCall(null);
                    }}
                    accessibilityLabel={'Remove call ' + (index + 1)}
                    style={styles.removeBtn}>
                    <Icon name="close-circle" color={colors.bad} size={28} />
                  </Pressable>
                </View>
                {suggestions.length > 0 && (
                  <View style={styles.suggestions}>
                    {suggestions.map((suggestion, i) => (
                      <Pressable
                        key={suggestion}
                        onPress={() => {
                          setCall(index, suggestion);
                          setActiveCall(null);
                        }}
                        style={[
                          styles.suggestion,
                          {borderTopWidth: i ? 1 : 0},
                        ]}>
                        <AppText sm>{suggestion}</AppText>
                      </Pressable>
                    ))}
                  </View>
                )}
              </View>
            );
          })}
          <Button
            variant="outline"
            title={
              draft.calls.length >= MAX_CALLS ? 'Maximum 10 calls' : '+ Add call'
            }
            disabled={draft.calls.length >= MAX_CALLS}
            onPress={() => {
              setDraft({...draft, calls: [...draft.calls, '']});
              setActiveCall(draft.calls.length);
            }}
          />
          <View style={styles.spacer} />
          <Field
            label="Travel allowance (₹)"
            value={String(draft.ta || '')}
            onChangeText={text =>
              setDraft({...draft, ta: text.replace(/\D/g, '')})
            }
            keyboardType="numeric"
            placeholder="Leave empty for N/A"
          />
          {!!error && (
            <AppText sm bold color={colors.bad}>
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
  intro: {marginBottom: vs(10)},
  label: {fontSize: fs(14), marginBottom: vs(6)},
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: ms(6),
    marginBottom: vs(14),
  },
  callWrap: {marginBottom: vs(2)},
  callRow: {flexDirection: 'row', gap: ms(8), alignItems: 'flex-start'},
  callNum: {
    width: s(26),
    height: s(26),
    borderRadius: 99,
    backgroundColor: colors.green,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: vs(39),
  },
  removeBtn: {marginTop: vs(38)},
  suggestions: {
    marginLeft: s(34),
    marginRight: s(36),
    marginTop: vs(-8),
    marginBottom: vs(10),
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: ms(10),
    overflow: 'hidden',
    backgroundColor: colors.white,
  },
  suggestion: {padding: ms(10), borderColor: colors.line},
  spacer: {height: vs(14)},
});
