import React, {useEffect, useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {
  AppText,
  Button,
  DateField,
  Field,
  Icon,
  SelectField,
  Sheet,
  formatDate,
  showSnack,
} from '../../components/ui';
import type {SelectOption} from '../../components/ui';
import {isApiError} from '../../api/types';
import {
  useCreateTourPlanMutation,
  useDeleteTourPlanMutation,
  useReopenTourPlanMutation,
  useTourCustomersQuery,
  useUpdateTourPlanMutation,
} from '../../features/tour/tourApi';
import type {TourPerson, TourPlanInput} from '../../features/tour/tourApi';
import {useDebounced} from '../../hooks/useDebounced';
import {colors, fs, ms, s, vs} from '../../theme';
import {todayISO} from '../../utils/dates';
import {TourDraft} from './tourHelpers';

const MAX_CALLS = 10;

type Props = {
  draft: TourDraft | null;
  setDraft: (draft: TourDraft | null) => void;
  /** The people the signed-in person may plan for, themselves first (from the server). */
  people: TourPerson[];
  /** Management may plan for a day that is over. */
  anyDate: boolean;
};

const whoOf = (person: TourPerson) => person.code || person.name;

/** Create / edit sheet for one tour plan. Every rule is checked again on the server. */
export function TourPlanSheet({draft, setDraft, people, anyDate}: Props) {
  const [error, setError] = useState('');
  /** Index of the call box being typed in: the server suggests businesses for it. */
  const [activeCall, setActiveCall] = useState<number | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const [createPlan, {isLoading: creating}] = useCreateTourPlanMutation();
  const [updatePlan, {isLoading: updating}] = useUpdateTourPlanMutation();
  const [deletePlan, {isLoading: deleting}] = useDeleteTourPlanMutation();
  const [reopenPlan, {isLoading: reopening}] = useReopenTourPlanMutation();
  const busy = creating || updating || deleting || reopening;

  const planId = draft?.id;
  useEffect(() => {
    setError('');
    setActiveCall(null);
    setConfirmDelete(false);
  }, [planId, draft === null]); // eslint-disable-line react-hooks/exhaustive-deps

  // Suggestions for the call being typed: asked from the server once typing pauses.
  const typed = draft && activeCall !== null ? (draft.calls[activeCall]?.name || '').trim() : '';
  const needle = useDebounced(typed, 350);
  const {data: found} = useTourCustomersQuery(needle, {skip: needle.length < 2 || needle !== typed});
  const suggestions = needle.length >= 2 && needle === typed ? found || [] : [];

  const close = () => setDraft(null);
  const change = (changes: Partial<TourDraft>) => {
    if (draft) {
      setDraft({...draft, ...changes});
      setError('');
      setConfirmDelete(false);
    }
  };

  const options: SelectOption[] = people.map(person => ({
    label: person.name,
    value: whoOf(person),
    note: [person.code, person.role].filter(Boolean).join(' · ') || undefined,
  }));
  // A plan of someone who is not on the Team page still shows its person.
  if (draft && !people.some(person => whoOf(person) === draft.who)) {
    options.push({label: draft.emp, value: draft.who});
  }

  const fail = (reason: unknown) => {
    // The snackbar has shown the message already; keep it in the form too.
    setError(isApiError(reason) ? reason.message : 'Could not save. Try again.');
  };

  const save = () => {
    if (!draft || busy) {
      return;
    }
    const calls = draft.calls
      .map(call => ({name: call.name.trim(), accountId: call.accountId}))
      .filter(call => call.name);
    if (!draft.date) {
      setError('Choose a date.');
      return;
    }
    if (!calls.length) {
      setError('Add at least one call.');
      return;
    }
    const person = people.find(one => whoOf(one) === draft.who);
    const plan: TourPlanInput = {
      date: draft.date,
      ta: draft.ta === '' ? null : Number(draft.ta),
      calls,
      ...(person ? {code: person.code, emp: person.name} : {}),
    };
    (draft.id ? updatePlan({id: draft.id, plan}) : createPlan(plan))
      .unwrap()
      .then(result => {
        setDraft(null);
        showSnack(result.message);
      })
      .catch(fail);
  };

  const remove = () => {
    if (!draft || busy) {
      return;
    }
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    deletePlan(draft.id)
      .unwrap()
      .then(result => {
        setDraft(null);
        showSnack(result.message);
      })
      .catch(fail);
  };

  const reopen = () => {
    if (!draft || busy) {
      return;
    }
    reopenPlan(draft.id)
      .unwrap()
      .then(result => {
        setDraft({...draft, pub: false, canReopen: false});
        showSnack(result.message);
      })
      .catch(fail);
  };

  const setCall = (index: number, name: string, accountId: number | null) =>
    draft &&
    change({calls: draft.calls.map((call, i) => (i === index ? {name, accountId} : call))});

  return (
    <Sheet
      visible={!!draft}
      onClose={close}
      title={draft && draft.id ? 'Edit tour plan' : 'Create tour plan'}
      footer={
        <>
          {!!(draft && draft.id) && (
            <Button
              variant="danger"
              title={confirmDelete ? 'Tap again to delete' : 'Delete'}
              loading={deleting}
              onPress={remove}
            />
          )}
          <Button variant="outline" title="Cancel" onPress={close} />
          <Button variant="gold" title="Save plan" loading={creating || updating} onPress={save} />
        </>
      }>
      {draft && (
        <>
          <AppText sm muted style={styles.intro}>
            {draft.id ? formatDate(draft.date) + ' · ' + draft.emp : 'One plan per person per day'}
          </AppText>

          {draft.pub && (
            <View style={styles.notice}>
              <Icon name="lock-closed" size={18} color={colors.ok} />
              <AppText sm bold color={colors.ok} style={styles.flex}>
                Published to DCR
              </AppText>
              {draft.canReopen && (
                <Pressable onPress={reopen} disabled={busy} accessibilityRole="button" hitSlop={8}>
                  <AppText sm bold color={colors.green}>
                    {reopening ? 'Reopening…' : 'Reopen as draft'}
                  </AppText>
                </Pressable>
              )}
            </View>
          )}

          {options.length > 1 ? (
            <SelectField
              label="Employee *"
              value={draft.who}
              options={options}
              clearable={false}
              onChange={(who, option) =>
                change({who, emp: option && typeof option !== 'string' ? option.label : draft.emp})
              }
            />
          ) : (
            <Field label="Employee" value={draft.emp} readOnly />
          )}

          <DateField
            label="Date *"
            value={draft.date}
            onChange={date => change({date})}
            min={anyDate ? undefined : todayISO()}
            clearable={false}
          />

          <AppText bold style={styles.label}>
            Calls (up to 10) *
          </AppText>
          {draft.calls.map((call, index) => (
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
                    value={call.name}
                    onChangeText={text => {
                      // Typing over a picked business makes it a typed place again.
                      setCall(index, text, null);
                      setActiveCall(index);
                    }}
                    placeholder="Customer or place"
                    hint={call.accountId ? 'Linked to the pipeline' : undefined}
                  />
                </View>
                <Pressable
                  onPress={() => {
                    change({calls: draft.calls.filter((_, i) => i !== index)});
                    setActiveCall(null);
                  }}
                  accessibilityLabel={'Remove call ' + (index + 1)}
                  style={styles.removeBtn}>
                  <Icon name="close-circle" color={colors.bad} size={28} />
                </Pressable>
              </View>
              {activeCall === index && suggestions.length > 0 && (
                <View style={styles.suggestions}>
                  {suggestions.map((customer, i) => (
                    <Pressable
                      key={customer.id}
                      onPress={() => {
                        setCall(index, customer.name, customer.id);
                        setActiveCall(null);
                      }}
                      accessibilityRole="button"
                      style={[styles.suggestion, {borderTopWidth: i ? 1 : 0}]}>
                      <AppText sm bold>
                        {customer.name}
                      </AppText>
                      <AppText sm muted style={styles.suggestionNote}>
                        {[customer.is_account ? 'Account' : 'Lead', customer.place].filter(Boolean).join(' · ')}
                      </AppText>
                    </Pressable>
                  ))}
                </View>
              )}
            </View>
          ))}
          <Button
            variant="outline"
            title={draft.calls.length >= MAX_CALLS ? 'Maximum 10 calls' : '+ Add call'}
            disabled={draft.calls.length >= MAX_CALLS}
            onPress={() => {
              change({calls: [...draft.calls, {name: '', accountId: null}]});
              setActiveCall(draft.calls.length);
            }}
          />
          <View style={styles.spacer} />
          <Field
            label="Travel allowance (₹)"
            value={draft.ta}
            onChangeText={text => change({ta: text.replace(/\D/g, '')})}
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
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ms(8),
    backgroundColor: '#DDF1E6',
    borderRadius: ms(12),
    padding: ms(10),
    marginBottom: vs(12),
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
  suggestionNote: {fontSize: fs(12)},
  spacer: {height: vs(14)},
});
