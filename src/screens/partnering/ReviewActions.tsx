import React from 'react';
import {StyleSheet, View} from 'react-native';
import {AppText, Button, Card, Field} from '../../components/ui';
import {POL} from '../../services/partnering';
import {colors, ms, vs} from '../../theme';
import {RequestForm, Role, ROLE_LABEL, STATUS_OWNER} from './helpers';
import type {Decision} from './RequestEditor';

type Props = {
  form: RequestForm;
  role: Role;
  /** What still blocks submission: 'title', 'raiser', 'just'. */
  missing: string[];
  decisionNote: string;
  setDecisionNote: (note: string) => void;
  noteError: boolean;
  setNoteError: (error: boolean) => void;
  decide: (decision: Decision) => void;
  submit: () => void;
  printCase: () => void;
};

/**
 * The action card at the foot of the review, by who is looking:
 * the raiser of a draft submits; the stage owner (or the CMD, at any stage) decides; everyone else is told who has it.
 */
export default function ReviewActions({
  form,
  role,
  missing,
  decisionNote,
  setDecisionNote,
  noteError,
  setNoteError,
  decide,
  submit,
  printCase,
}: Props) {
  const {request, scored} = form;
  const editable = request.st === 'Draft' || request.st === 'Returned';
  const owner: Role | undefined = STATUS_OWNER[request.st];
  const failedGates: any[][] = scored.gate.filter((gate: any[]) => !gate[1]);

  if (editable && role === 'sales') {
    const canSubmit = missing.length === 0 && scored.tot >= POL.min;
    return (
      <Card tint={1}>
        <Button
          variant="gold"
          title="Submit to CGO for commercial endorsement"
          disabled={!canSubmit}
          onPress={submit}
        />
        <AppText sm muted style={styles.submitNote}>
          {missing.length
            ? 'Title, raiser and all ten justification blocks are required.'
            : scored.tot < POL.min
            ? 'The score must be ' + POL.min + ' or more to submit.'
            : scored.hard
            ? 'A gate is not met. The CMD can sanction only against a recorded waiver.'
            : ''}
        </AppText>
        <Button variant="outline" title="Print / save as PDF" onPress={printCase} />
      </Card>
    );
  }

  const canAct = !!owner && (owner === role || role === 'cmd');
  if (canAct && owner) {
    const cmdStage = owner === 'cmd';
    const cmdOverride = role === 'cmd' && !cmdStage;
    return (
      <Card tint={1}>
        {cmdOverride && (
          <AppText sm style={styles.gapBelow}>
            This is with the {ROLE_LABEL[owner]}. As CMD you can decide for them; it is recorded as a CMD decision.
          </AppText>
        )}
        <Field
          label={`Decision note (${ROLE_LABEL[role]})`}
          value={decisionNote}
          onChangeText={text => {
            setDecisionNote(text);
            setNoteError(false);
          }}
          multiline
          placeholder={
            cmdStage ? 'Conditions, or the reason to return or decline' : 'Reason (required to return or decline)'
          }
          error={noteError ? 'A note is required for this decision' : undefined}
        />
        {cmdStage && failedGates.length > 0 && (
          <AppText sm color={colors.bad} style={styles.gapBelow}>
            <AppText sm bold color={colors.bad}>
              Waiver.
            </AppText>{' '}
            Sanctioning records a waiver for: {failedGates.map(gate => gate[0]).join(' · ')}.
          </AppText>
        )}
        <Button
          title={cmdStage ? 'Sanction' : owner === 'cgo' ? 'Endorse & send to CFO' : 'Verify & send to CMD'}
          onPress={() => decide('ok')}
        />
        <View style={styles.spacer} />
        {cmdStage && (
          <>
            <Button variant="outline" title="Sanction with conditions" onPress={() => decide('cond')} />
            <View style={styles.spacer} />
          </>
        )}
        <View style={styles.row}>
          <Button variant="outline" title="Return for rework" onPress={() => decide('ret')} />
          <Button variant="danger" title="Decline" onPress={() => decide('rej')} />
        </View>
        <View style={styles.spacer} />
        <Button variant="outline" title="Print / save as PDF" onPress={printCase} />
      </Card>
    );
  }

  return (
    <Card>
      <AppText sm muted>
        {editable
          ? 'Switch View as to Salesperson to edit and submit.'
          : owner
          ? 'This request is with the ' + ROLE_LABEL[owner] + '. Switch View as to ' + ROLE_LABEL[owner] + ' to act on it.'
          : 'This request is closed.'}
        {request.dn ? '\nLast decision note: ' + request.dn : ''}
      </AppText>
      <View style={styles.spacer} />
      <Button variant="outline" title="Print / save as PDF" onPress={printCase} />
    </Card>
  );
}

const styles = StyleSheet.create({
  submitNote: {marginVertical: vs(6)},
  gapBelow: {marginBottom: vs(8)},
  spacer: {height: vs(8)},
  row: {flexDirection: 'row', gap: ms(8)},
});
