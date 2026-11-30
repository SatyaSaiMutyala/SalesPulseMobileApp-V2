import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {AppText, Button, Field, Icon, Sheet, showSnack} from '../../components/ui';
import {colors, fs, ms, s, vs} from '../../theme';
import {DateField, TimeField} from '../../components/ui';
import {isApiError} from '../../api/types';
import {useSaveVisitReportMutation, useVisitRepeatsQuery} from '../../features/dcr/dcrApi';
import type {DcrOptions, Visit} from '../../features/dcr/dcrApi';
import {ord, t12} from '../../services/visits';
import {todayISO} from '../../utils/dates';
import {Chip, dayLabel, isHourMinute} from './visitBits';

/** The meeting-notes form while it is being filled in. */
export type VisitReportDraft = {
  /** The visit being reported (it is checked out already). */
  visit: Visit;
  pur: string;
  why: string;
  by: string;
  role: string;
  met: string;
  outcome: string;
  res: string;
  val: string;
  note: string;
  next: string;
  again: string;
  gave: string;
  gaveWhat: string;
  ask: string;
  askWhat: string;
  decl: boolean;
  /** '' unanswered, 'yes' or 'no' */
  fu: string;
  date: string;
  time: string;
  purpose: string;
  err: string;
};

/** Blank report for a visit; follow-up visits arrive with their purpose pre-filled. */
export const newReportDraft = (visit: Visit): VisitReportDraft => ({
  visit,
  pur: '',
  why: visit.purpose || '',
  by: '',
  role: '',
  met: '',
  outcome: '',
  res: '',
  val: '',
  note: '',
  next: '',
  again: '',
  gave: '',
  gaveWhat: '',
  ask: '',
  askWhat: '',
  decl: false,
  fu: '',
  date: '',
  time: '',
  purpose: '',
  err: '',
});

/**
 * First problem with the report, or '' when it can be sent. The server checks all of this
 * again (and the list values too); checking here keeps the person from waiting for a refusal.
 */
function validate(draft: VisitReportDraft, repeatCount: number, needsGiftDetail: boolean, today: string): string {
  if (!draft.pur) {
    return 'Choose the purpose of the visit.';
  }
  if (draft.why.trim().length < 10) {
    return 'Say why this visit was needed (at least 10 characters).';
  }
  if (!draft.by) {
    return 'Say who asked for this visit.';
  }
  if (!draft.role) {
    return 'Choose who you met.';
  }
  if (!draft.outcome) {
    return 'Choose how the meeting went.';
  }
  if (!draft.res) {
    return 'Choose the result of the visit.';
  }
  // A third (or later) visit for the same purpose with no result needs a justification.
  if (repeatCount >= 2 && draft.again.trim().length < 10) {
    return 'Explain why another visit was needed for the same purpose.';
  }
  if (draft.note.trim().length < 10) {
    return 'Write a short note of what was discussed (at least 10 characters).';
  }
  if (!draft.gave) {
    return 'Say whether anything was given to the client.';
  }
  if (needsGiftDetail && draft.gaveWhat.trim().length < 3) {
    return 'Say what was given and its approximate value.';
  }
  if (!draft.ask) {
    return 'Answer the question about payments outside the agreement.';
  }
  if (draft.ask === 'Yes' && draft.askWhat.trim().length < 5) {
    return 'Say briefly what was asked for.';
  }
  if (!draft.fu) {
    return 'Say whether a follow-up meeting is planned.';
  }
  if (draft.fu === 'yes') {
    if (!draft.date) {
      return 'Choose the follow-up date.';
    }
    if (draft.date < today) {
      return 'The follow-up date cannot be in the past.';
    }
    if (!isHourMinute(draft.time)) {
      return 'Choose the follow-up time.';
    }
    if (draft.date === draft.visit.date && draft.visit.out && draft.time <= draft.visit.out.t) {
      return 'The follow-up time must be after this meeting.';
    }
  }
  if (!draft.decl) {
    return 'Tick the declaration to save the visit.';
  }
  return '';
}

type Props = {
  draft: VisitReportDraft | null;
  setDraft: (draft: VisitReportDraft | null) => void;
  /** The choices of every question, from the server (Dropdown Master). */
  options: DcrOptions | undefined;
};

const NO_LIST: string[] = [];

/** "Visit report": the meeting-notes form filled in after check-out. Saved on the server. */
export function VisitReportSheet({draft, setDraft, options}: Props) {
  const visit = draft?.visit;
  const [saveReport, {isLoading: saving}] = useSaveVisitReportMutation();
  // Earlier visits here for the same purpose in 30 days that produced no result (the server knows the history).
  const {data: earlierData} = useVisitRepeatsQuery(
    {id: visit?.visitId || 0, pur: draft?.pur || ''},
    {skip: !visit?.visitId || !draft?.pur},
  );
  const earlier: string[] = draft?.pur && earlierData ? earlierData.dates : [];
  const needsGiftDetail = (gave: string) => (options?.gave_needs_detail || NO_LIST).includes(gave);

  /** Update fields; `clearError` mirrors the fields that reset the error line. */
  const change = (patch: Partial<VisitReportDraft>, clearError = true) => {
    if (draft) {
      setDraft({...draft, ...patch, ...(clearError ? {err: ''} : null)});
    }
  };

  const later = () => {
    setDraft(null);
    showSnack('Checked out. Notes are still pending for this visit.');
  };

  const save = () => {
    const form = draft as VisitReportDraft;
    if (saving || !form.visit.visitId) {
      return;
    }
    const problem = validate(form, earlier.length, needsGiftDetail(form.gave), todayISO());
    if (problem) {
      setDraft({...form, err: problem});
      return;
    }
    saveReport({
      id: form.visit.visitId,
      report: {
        pur: form.pur,
        why: form.why.trim(),
        by: form.by,
        role: form.role,
        met: form.met.trim(),
        outcome: form.outcome,
        res: form.res,
        val: form.val.trim(),
        note: form.note.trim(),
        next: form.next.trim(),
        again: form.again.trim(),
        gave: form.gave,
        gaveWhat: form.gaveWhat.trim(),
        ask: form.ask,
        askWhat: form.askWhat.trim(),
        decl: true,
        fu: form.fu === 'yes' ? {date: form.date, time: form.time, purpose: form.purpose.trim()} : null,
      },
    })
      .unwrap()
      .then(result => {
        setDraft(null);
        showSnack(result.message);
      })
      .catch(error => {
        // The snackbar has shown it; keep it in the form too, next to the Save button.
        setDraft({...form, err: isApiError(error) ? error.message : 'Could not save the visit. Try again.'});
      });
  };

  const chips = (
    options: string[],
    field: 'pur' | 'by' | 'role' | 'outcome' | 'res' | 'gave',
  ) => (
    <View style={styles.chips}>
      {options.map(option => (
        <Chip
          key={option}
          on={(draft as VisitReportDraft)[field] === option}
          label={option}
          onPress={() => change({[field]: option})}
        />
      ))}
    </View>
  );

  return (
    <Sheet
      visible={!!draft}
      onClose={() => setDraft(null)}
      title="Visit report"
      footer={
        <>
          <Button variant="outline" title="Later" onPress={later} />
          <Button variant="gold" title="Save visit" loading={saving} onPress={save} />
        </>
      }>
      {draft && visit && (
        <>
          <AppText bold>{visit.client}</AppText>
          {visit.in && visit.out && (
            <AppText sm muted style={styles.times}>
              {'In ' +
                t12(visit.in.t) +
                ' · out ' +
                t12(visit.out.t) +
                ' · ' +
                visit.out.mins +
                ' min'}
            </AppText>
          )}

          <AppText mono sm muted bold style={styles.section}>
            1 · WHY YOU WENT
          </AppText>
          <AppText bold style={styles.question}>
            Purpose of the visit *
          </AppText>
          {chips(options?.purposes || NO_LIST, 'pur')}
          {earlier.length > 0 && (
            <View
              accessibilityLabel="Repeat visit warning"
              style={[
                styles.repeat,
                {backgroundColor: earlier.length >= 2 ? '#F2DAD7' : '#FCEBC8'},
              ]}>
              <AppText sm bold color={earlier.length >= 2 ? '#8A1F12' : '#6B4200'}>
                {'This is your ' +
                  ord(earlier.length + 1) +
                  ' visit here for this purpose in 30 days. The earlier ' +
                  (earlier.length > 1 ? 'ones' : 'one') +
                  ' (' +
                  earlier
                    .map(date => dayLabel(date).slice(4, 10).trim())
                    .join(', ') +
                  ') produced no result.'}
              </AppText>
            </View>
          )}
          <Field
            label="Why was this visit needed? *"
            value={draft.why}
            onChangeText={text => change({why: text})}
            multiline
            placeholder="The specific reason, e.g. doctor asked for revised thyroid panel rates"
          />
          {earlier.length >= 2 && (
            <Field
              label="Why another visit for the same purpose? *"
              value={draft.again}
              onChangeText={text => change({again: text})}
              multiline
              placeholder="What is different this time, or what is blocking a result"
            />
          )}
          <AppText bold style={styles.question}>
            Who asked for this visit? *
          </AppText>
          {chips(options?.asked_by || NO_LIST, 'by')}

          <AppText mono sm muted bold style={styles.section}>
            2 · WHAT HAPPENED
          </AppText>
          <AppText bold style={styles.question}>
            Who did you meet? *
          </AppText>
          {chips(options?.roles || NO_LIST, 'role')}
          <Field
            label="Name of the person"
            value={draft.met}
            onChangeText={text => change({met: text}, false)}
            placeholder="Name"
          />
          <AppText bold style={styles.question}>
            How did it go? *
          </AppText>
          {chips(options?.outcomes || NO_LIST, 'outcome')}
          <AppText bold style={styles.question}>
            Result of the visit *
          </AppText>
          {chips(options?.results || NO_LIST, 'res')}
          <Field
            label="Value, if any"
            value={draft.val}
            onChangeText={text => change({val: text}, false)}
            placeholder="e.g. 12 samples, ₹18,000 collected, ₹40,000 a month expected"
          />
          <Field
            label="Notes from the meeting *"
            value={draft.note}
            onChangeText={text => change({note: text})}
            multiline
            placeholder="What was discussed, what they asked for, what you promised"
          />
          <Field
            label="Next step agreed"
            value={draft.next}
            onChangeText={text => change({next: text}, false)}
            placeholder="Who does what, by when"
          />

          <AppText mono sm muted bold style={styles.section}>
            3 · CONDUCT
          </AppText>
          <AppText bold style={styles.question}>
            Was anything given to the client or doctor? *
          </AppText>
          {chips(options?.gave || NO_LIST, 'gave')}
          {needsGiftDetail(draft.gave) && (
            <Field
              label="What was given, and its approximate value *"
              value={draft.gaveWhat}
              onChangeText={text => change({gaveWhat: text})}
              placeholder="e.g. Lunch, about ₹600"
            />
          )}
          <AppText bold style={styles.question}>
            Did anyone ask for a commission, cut or payment outside the agreement? *
          </AppText>
          <View style={styles.yesNo}>
            <Chip on={draft.ask === 'No'} label="No" onPress={() => change({ask: 'No'})} />
            <Chip on={draft.ask === 'Yes'} label="Yes" onPress={() => change({ask: 'Yes'})} />
          </View>
          {draft.ask === 'Yes' && (
            <Field
              label="What was asked for? *"
              value={draft.askWhat}
              onChangeText={text => change({askWhat: text})}
              multiline
              placeholder="This goes to management only"
            />
          )}

          <AppText mono sm muted bold style={styles.section}>
            4 · FOLLOW-UP
          </AppText>
          <AppText bold style={styles.question}>
            Is a follow-up meeting planned? *
          </AppText>
          <View style={styles.yesNo}>
            <Chip on={draft.fu === 'yes'} label="Yes" onPress={() => change({fu: 'yes'})} />
            <Chip on={draft.fu === 'no'} label="No" onPress={() => change({fu: 'no'})} />
          </View>
          {draft.fu === 'yes' && (
            <>
              <View style={styles.dateRow}>
                <View style={styles.flex}>
                  <DateField
                    label="Follow-up date *"
                    value={draft.date}
                    onChange={date => change({date})}
                    min={todayISO()}
                    clearable={false}
                  />
                </View>
                <View style={styles.flex}>
                  <TimeField
                    label="Time *"
                    value={draft.time}
                    onChange={time => change({time})}
                    clearable={false}
                  />
                </View>
              </View>
              <Field
                label="Purpose of the follow-up"
                value={draft.purpose}
                onChangeText={text => change({purpose: text}, false)}
                placeholder="e.g. Share the price list"
              />
              <AppText sm muted style={styles.fuHint}>
                It is added to the DCR on that date and time automatically.
              </AppText>
            </>
          )}

          <Pressable
            onPress={() => change({decl: !draft.decl})}
            accessibilityLabel="Declaration"
            style={styles.declaration}>
            <View
              style={[
                styles.checkbox,
                {
                  borderColor: draft.decl ? colors.green : '#8A857A',
                  backgroundColor: draft.decl ? colors.green : colors.white,
                },
              ]}>
              {draft.decl && <Icon name="checkmark" color={colors.white} size={16} />}
            </View>
            <AppText sm style={styles.flex}>
              {
                "I was at the client's place for this visit, this report is true, and I offered no commission, referral fee or inducement."
              }
            </AppText>
          </Pressable>
          {!!draft.err && (
            <AppText sm bold color={colors.bad}>
              {draft.err}
            </AppText>
          )}
        </>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  times: {marginBottom: vs(12)},
  section: {marginBottom: vs(8)},
  question: {fontSize: fs(14), marginBottom: vs(6)},
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: ms(6),
    marginBottom: vs(14),
  },
  yesNo: {flexDirection: 'row', gap: ms(6), marginBottom: vs(14)},
  repeat: {
    borderRadius: ms(10),
    padding: ms(10),
    marginTop: vs(-6),
    marginBottom: vs(14),
  },
  dateRow: {flexDirection: 'row', gap: ms(10)},
  fuHint: {marginTop: vs(-6), marginBottom: vs(10)},
  declaration: {
    flexDirection: 'row',
    gap: ms(10),
    alignItems: 'flex-start',
    backgroundColor: '#F7F4EA',
    borderRadius: ms(10),
    padding: ms(10),
    marginBottom: vs(10),
  },
  checkbox: {
    width: s(24),
    height: s(24),
    borderRadius: ms(6),
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
