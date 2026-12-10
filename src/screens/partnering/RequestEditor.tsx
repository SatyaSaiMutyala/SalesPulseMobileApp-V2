import React, {useState} from 'react';
import {Modal, Pressable, ScrollView, Share, StyleSheet, View} from 'react-native';
import {AppText, Button, Field, Pill, Screen} from '../../components/ui';
import {calc, fm, inr, inrL, pctF, score} from '../../services/partnering';
import {GUTTER, colors, ms, s, vs} from '../../theme';
import {clone, FieldOptions, RequestForm, STATUS_TONE, STEPS} from './helpers';
import {Note} from './parts';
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

/** The buttons' names as the server knows them. */
const DECISIONS: Record<Decision, string> = {ok: 'ok', cond: 'conditions', ret: 'return', rej: 'decline'};

type Props = {
  request: any;
  setRequest: (request: any) => void;
  step: number;
  setStep: (step: number) => void;
  /** Saves the draft on the server; false when the server refused (the snackbar says why). */
  saveRequest: (request: any) => Promise<boolean>;
  /** Saves the draft, then sends it to the CGO. */
  submitRequest: (request: any) => Promise<boolean>;
  /** An approver's decision: ok | conditions | return | decline. */
  act: (request: any, action: string, note: string) => Promise<boolean>;
  /** A save or a decision is on its way. */
  busy: boolean;
  decisionNote: string;
  setDecisionNote: (note: string) => void;
  noteError: boolean;
  setNoteError: (error: boolean) => void;
  close: () => void;
};

/**
 * One request: the eight-step form for its raiser, read-only with the approval actions for an approver.
 * Who may do what is the server's answer on the request (`can`); a request not saved yet is `fresh`.
 */
export default function RequestEditor({
  request,
  setRequest,
  step,
  setStep,
  saveRequest,
  submitRequest,
  act,
  busy,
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
  const save = async (next: any) => {
    setDirty(false);
    const saved = await saveRequest(next);
    if (!saved) {
      setDirty(true);
    }
    return saved;
  };

  // Only the raiser edits, and only while the request is a draft or has been returned.
  const readOnly = !(request.fresh || request.can?.edit);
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
      message: `${request.id || 'New partnering request'}\n${request.title} · ${format[1]} · ${request.city}\nVerdict: ${scored.verdict} (${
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

  const decide = async (decision: Decision) => {
    const note = decisionNote.trim();
    if ((decision === 'ret' || decision === 'rej' || decision === 'cond') && !note) {
      setNoteError(true);
      return;
    }
    // The server moves the request on, writes the trail and records any waiver.
    await act(request, DECISIONS[decision], note);
  };

  const submit = async () => {
    setDirty(false);
    if (!(await submitRequest(request))) {
      setDirty(true);
    }
  };

  return (
    <Screen ownScroller
      title={request.title || 'New partnering request'}
      subtitle={`${request.id || 'Not saved yet'} · ${format[1]}`}
      back
      onBack={() => {
        if (dirty && !readOnly) {
          setConfirmClose(true);
        } else {
          close();
        }
      }}
      scroll={false}>
      <ScrollView automaticallyAdjustKeyboardInsets bounces={false} overScrollMode="never" contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.status}>
          <Pill label={request.st} tone={STATUS_TONE[request.st]} />
        </View>
        <ScrollView bounces={false} overScrollMode="never"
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
              loading={busy}
              disabled={busy}
              onPress={() => save(request)}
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
                onPress={async () => {
                  setConfirmClose(false);
                  if (await save(request)) {
                    close();
                  }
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
  content: {paddingTop: ms(16), paddingHorizontal: s(GUTTER), paddingBottom: vs(24)},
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
