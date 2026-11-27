import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {AppText, Button, Field, Icon, Sheet} from '../../components/ui';
import {colors, fs, ms, s, vs} from '../../theme';
import {
  BY,
  GAVE,
  OUTCOMES,
  PURPOSES,
  RESULTS,
  ROLES,
  TODAY,
  ord,
  repeats,
  t12,
} from '../../services/visits';
import {Chip, dayLabel, isHourMinute, isIsoDate} from './visitBits';

/** The meeting-notes form while it is being filled in. */
export type VisitReportDraft = {
  id: string;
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
export const newReportDraft = (visit: any): VisitReportDraft => ({
  id: visit.id,
  pur: visit.src === 'followup' ? 'Follow-up on proposal or quote' : '',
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

const needsGiftDetail = (gave: string) =>
  gave === 'Gift, meal or hospitality' || gave === 'Other';

/** First problem with the report, or '' when it can be saved. */
function validate(draft: VisitReportDraft, visit: any, repeatCount: number): string {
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
  if (needsGiftDetail(draft.gave) && draft.gaveWhat.trim().length < 3) {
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
    if (!isIsoDate(draft.date)) {
      return 'Enter the follow-up date as YYYY-MM-DD.';
    }
    if (draft.date < TODAY) {
      return 'The follow-up date cannot be in the past.';
    }
    if (!isHourMinute(draft.time)) {
      return 'Enter the follow-up time as HH:MM, for example 14:30.';
    }
    if (draft.date === TODAY && visit.out && draft.time <= visit.out.t) {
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
  visits: any[];
  setVisits: (update: (visits: any[]) => any[]) => void;
  toast: (message: string) => void;
};

/** "Visit report": the meeting-notes form filled in after check-out. */
export function VisitReportSheet({draft, setDraft, visits, setVisits, toast}: Props) {
  const visit = draft && visits.find(item => item.id === draft.id);
  // Earlier visits here for the same purpose in 30 days that produced no result.
  const earlier: any[] = visit && draft && draft.pur ? repeats(visits, visit, draft.pur) : [];

  /** Update fields; `clearError` mirrors the fields that reset the error line. */
  const change = (patch: Partial<VisitReportDraft>, clearError = true) => {
    if (draft) {
      setDraft({...draft, ...patch, ...(clearError ? {err: ''} : null)});
    }
  };

  const later = () => {
    setDraft(null);
    toast('Checked out. Notes are still pending for this visit.');
  };

  const save = () => {
    const form = draft as VisitReportDraft;
    const target = visits.find(item => item.id === form.id);
    const repeatCount = form.pur ? repeats(visits, target, form.pur).length : 0;
    const problem = validate(form, target, repeatCount);
    if (problem) {
      setDraft({...form, err: problem});
      return;
    }
    const followUp =
      form.fu === 'yes'
        ? {date: form.date, time: form.time, purpose: form.purpose.trim()}
        : null;
    const report = {
      st: 'done',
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
      fu: followUp,
    };
    setVisits(current => {
      const updated = current.map(item =>
        item.id === form.id ? {...item, ...report} : item,
      );
      // A planned follow-up becomes its own visit in the DCR.
      return followUp
        ? [
            ...updated,
            {
              id: 'V-F' + Date.now(),
              emp: target.emp,
              date: followUp.date,
              time: followUp.time,
              client: target.client,
              src: 'followup',
              from: target.id,
              purpose: followUp.purpose,
              st: 'planned',
            },
          ]
        : updated;
    });
    setDraft(null);
    toast(
      followUp
        ? `Visit saved. Follow-up added to the DCR for ${dayLabel(followUp.date)} at ${t12(
            followUp.time,
          )}.`
        : 'Visit saved.',
    );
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
          <Button variant="gold" title="Save visit" onPress={save} />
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
          {chips(PURPOSES, 'pur')}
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
                    .map(item => dayLabel(item.date).slice(4, 10).trim())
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
          {chips(BY, 'by')}

          <AppText mono sm muted bold style={styles.section}>
            2 · WHAT HAPPENED
          </AppText>
          <AppText bold style={styles.question}>
            Who did you meet? *
          </AppText>
          {chips(ROLES, 'role')}
          <Field
            label="Name of the person"
            value={draft.met}
            onChangeText={text => change({met: text}, false)}
            placeholder="Name"
          />
          <AppText bold style={styles.question}>
            How did it go? *
          </AppText>
          {chips(OUTCOMES, 'outcome')}
          <AppText bold style={styles.question}>
            Result of the visit *
          </AppText>
          {chips(RESULTS, 'res')}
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
          {chips(GAVE, 'gave')}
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
                  <Field
                    label="Follow-up date *"
                    value={draft.date}
                    onChangeText={text => change({date: text})}
                    placeholder="YYYY-MM-DD"
                  />
                </View>
                <View style={styles.flex}>
                  <Field
                    label="Time *"
                    value={draft.time}
                    onChangeText={text => change({time: text})}
                    placeholder="HH:MM"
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
