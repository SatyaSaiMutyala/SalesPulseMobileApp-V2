import React, {useState} from 'react';
import {Modal, Pressable, ScrollView, Share, StyleSheet, View} from 'react-native';
import {AppText, Button, Field, Pill, Screen} from '../../components/ui';
import {calc, fm, inr, inrL, pctF, score} from '../../services/partnering';
import {colors, ms, s, vs} from '../../theme';
import {
  clone,
  FieldOptions,
  RequestForm,
  Role,
  ROLE_LABEL,
  STATUS_OWNER,
  STATUS_TONE,
  STEPS,
  TODAY_SHORT,
} from './helpers';
import {Note, RoleSwitch} from './parts';
import StepCatchment from './StepCatchment';
import StepDemand from './StepDemand';
import StepIdentity from './StepIdentity';
import StepInvestment from './StepInvestment';
import StepJustification from './StepJustification';
import StepOperatingCost from './StepOperatingCost';
import StepRevenue from './StepRevenue';
import StepReview from './StepReview';
import ViabilityCard from './ViabilityCard';

export type Decision = 'ok' | 'cond' | 'ret' | 'rej';

type Props = {
  request: any;
  setRequest: (request: any) => void;
  step: number;
  setStep: (step: number) => void;
  role: Role;
  setRole: (role: Role) => void;
  /** Writes the request back to the list and returns the saved copy. */
  saveRequest: (request: any) => any;
  toast: (text: string) => void;
  decisionNote: string;
  setDecisionNote: (note: string) => void;
  noteError: boolean;
  setNoteError: (error: boolean) => void;
  close: () => void;
};

/** One request: the eight-step form for the raiser, read-only with approval actions for everyone else. */
export default function RequestEditor({
  request,
  setRequest,
  step,
  setStep,
  role,
  setRole,
  saveRequest,
  toast,
  decisionNote,
  setDecisionNote,
  noteError,
  setNoteError,
  close,
}: Props) {
  const [dirty, setDirty] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);

  const change = (next: any) => {
    setDirty(true);
    setRequest(next);
  };
  const save = (next: any) => {
    setDirty(false);
    return saveRequest(next);
  };

  // Only the salesperson edits, and only while the request is a draft or has been returned.
  const readOnly = !((request.st === 'Draft' || request.st === 'Returned') && role === 'sales');
  const result = calc(request);
  const scored = score(request, result);
  const format: any[] = fm(request.f) as any[];

  const setPath = (path: string, value: any) => {
    const next = clone(request);
    const keys = path.split('.');
    const last = keys.pop() as string;
    keys.reduce((node: any, key) => node[key], next)[last] = value;
    change(next);
  };

  const field = (label: string, path: string, options: FieldOptions = {}) => {
    const value = path.split('.').reduce((node: any, key) => node[key], request);
    return (
      <Field
        key={path}
        label={label + (options.u ? ` (${options.u})` : '')}
        value={String(value ?? '')}
        onChangeText={text => {
          if (!readOnly) {
            setPath(path, options.t === 'text' ? text : text === '' ? '' : +text.replace(/[^0-9.]/g, '') || 0);
          }
        }}
        keyboardType={options.t === 'text' ? 'default' : 'numeric'}
        hint={options.h}
        placeholder={options.ph}
      />
    );
  };

  const form: RequestForm = {request, result, scored, format, readOnly, change, setPath, field};

  // The prototype prints the page on web; on the phone the same case summary goes to the share sheet.
  const printCase = () => {
    Share.share({
      message: `${request.id}\n${request.title} · ${format[1]} · ${request.city}\nVerdict: ${scored.verdict} (${
        scored.tot
      }/100)\nCash committed ${inrL(result.inv)} · payback ${
        result.pay === null ? 'never' : result.pay + ' months'
      } · IRR ${pctF(result.irr)} · NPV ${inrL(result.npv)}\nSteady EBITDA ${inr(result.steadyE)} a month at ${Math.round(
        result.ppd,
      )} patients a day\nGates: ${scored.gate
        .map((gate: any[]) => (gate[1] ? '✓ ' : '✕ ') + gate[0] + ' (' + gate[2] + ')')
        .join('; ')}`,
    }).catch(() => {});
  };

  const decide = (decision: Decision) => {
    const note = decisionNote.trim();
    if ((decision === 'ret' || decision === 'rej' || decision === 'cond') && !note) {
      setNoteError(true);
      return;
    }
    const next = clone(request);
    next.dn = note;
    const owner: Role = STATUS_OWNER[next.st] || role;
    // A CMD deciding at an earlier stage is recorded as "CMD FOR CGO" / "CMD FOR CFO".
    const actor =
      ROLE_LABEL[role].toUpperCase() +
      (role === 'cmd' && owner !== 'cmd' ? ' FOR ' + ROLE_LABEL[owner].toUpperCase() : '');
    const log = (text: string) => next.ev.push([TODAY_SHORT, actor, text]);
    if (decision === 'ok' || decision === 'cond') {
      if (owner === 'cgo') {
        next.st = 'With CFO';
        log('Endorsed and sent to CFO');
      } else if (owner === 'cfo') {
        next.st = 'With CMD';
        log('Verified and sent to CMD');
      } else {
        // Sanctioning with a gate unmet is allowed, but the waiver goes on the trail.
        const waived = score(next, calc(next))
          .gate.filter((gate: any[]) => !gate[1])
          .map((gate: any[]) => gate[0]);
        next.st = 'Sanctioned';
        log(decision === 'cond' ? 'Sanctioned with conditions: ' + note : 'Sanctioned');
        if (waived.length) {
          log('Waiver recorded: ' + waived.join('; '));
        }
      }
    } else if (decision === 'ret') {
      next.st = 'Returned';
      log('Returned for rework: ' + note);
    } else {
      next.st = 'Declined';
      log('Declined: ' + note);
    }
    save(next);
    toast(next.id + ' ' + next.st.toLowerCase());
  };

  const submit = () => {
    const next = clone(request);
    next.st = 'With CGO';
    next.ev.push([TODAY_SHORT, 'SALES', 'Submitted to CGO for commercial endorsement']);
    save(next);
    toast(next.id + ' sent to the CGO for commercial endorsement');
  };

  return (
    <Screen
      title={request.title || 'New partnering request'}
      subtitle={`${request.id} · ${format[1]}`}
      back
      onBack={() => {
        if (dirty && !readOnly) {
          setConfirmClose(true);
        } else {
          close();
        }
      }}
      scroll={false}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.status}>
          <Pill label={request.st} tone={STATUS_TONE[request.st]} />
        </View>
        <RoleSwitch role={role} setRole={setRole} />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.stepScroll}
          contentContainerStyle={styles.stepRow}>
          {STEPS.map((name, index) => (
            <Pressable
              key={name}
              onPress={() => setStep(index)}
              style={[styles.stepChip, {backgroundColor: step === index ? colors.gold : colors.white}]}>
              <AppText
                sm
                bold
                color={step === index ? colors.goldInk : index < step ? colors.ok : colors.ink}>
                {index < step ? '✓' : index + 1} {name}
              </AppText>
            </Pressable>
          ))}
        </ScrollView>

        <ViabilityCard result={result} scored={scored} format={format} />

        {readOnly && step < 7 && <Note text="Read only in this view." />}
        {step === 0 && <StepIdentity form={form} />}
        {step === 1 && <StepCatchment form={form} />}
        {step === 2 && <StepDemand form={form} />}
        {step === 3 && <StepRevenue form={form} />}
        {step === 4 && <StepInvestment form={form} />}
        {step === 5 && <StepOperatingCost form={form} />}
        {step === 6 && <StepJustification form={form} />}
        {step === 7 && (
          <StepReview
            form={form}
            role={role}
            decisionNote={decisionNote}
            setDecisionNote={setDecisionNote}
            noteError={noteError}
            setNoteError={setNoteError}
            decide={decide}
            submit={submit}
            printCase={printCase}
          />
        )}

        {!readOnly && dirty && (
          <AppText sm bold color={colors.warn} style={styles.unsaved}>
            Unsaved changes
          </AppText>
        )}
        <View style={styles.navRow}>
          <Button variant="outline" title="← Back" disabled={!step} onPress={() => setStep(step - 1)} />
          {!readOnly && (
            <Button
              variant="outline"
              title="Save draft"
              onPress={() => {
                const saved = save(request);
                toast(saved.id + ' saved as a draft');
              }}
            />
          )}
        </View>
        {step < 7 && <Button title={`Next: ${STEPS[step + 1]} →`} onPress={() => setStep(step + 1)} />}
      </ScrollView>

      <Modal visible={confirmClose} transparent animationType="fade" onRequestClose={() => setConfirmClose(false)}>
        <View style={styles.backdrop}>
          <View style={styles.dialog}>
            <AppText lg>Save your changes?</AppText>
            <AppText muted style={styles.dialogText}>
              This request has changes that are not saved.
            </AppText>
            <View style={styles.dialogActions}>
              <Button variant="outline" title="Keep editing" onPress={() => setConfirmClose(false)} />
              <Button
                variant="danger"
                title="Discard"
                onPress={() => {
                  setConfirmClose(false);
                  close();
                }}
              />
              <Button
                variant="gold"
                title="Save draft & close"
                onPress={() => {
                  save(request);
                  setConfirmClose(false);
                  close();
                }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {padding: ms(16), paddingBottom: vs(24)},
  status: {marginBottom: vs(8)},
  stepScroll: {flexGrow: 0, marginBottom: vs(10)},
  stepRow: {gap: ms(6)},
  stepChip: {
    paddingHorizontal: s(10),
    height: vs(32),
    borderRadius: ms(10),
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.line,
  },
  unsaved: {marginTop: vs(14)},
  navRow: {flexDirection: 'row', gap: ms(8), marginTop: vs(8), marginBottom: vs(8)},
  backdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
    padding: ms(24),
  },
  dialog: {
    width: '100%',
    maxWidth: s(360),
    backgroundColor: colors.white,
    borderRadius: ms(20),
    padding: ms(18),
  },
  dialogText: {marginVertical: vs(10)},
  dialogActions: {gap: ms(8)},
});
