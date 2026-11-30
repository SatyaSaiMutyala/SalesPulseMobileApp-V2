import React, {useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {
  AppText,
  Button,
  Card,
  ChoiceChips,
  Field,
  Sheet,
} from '../../components/ui';
import type {
  ProposalDecision,
  ProposalDetail,
} from '../../features/proposals/proposalsApi';
import {colors, ms, vs} from '../../theme';
import {ApprovalOrder, TierReasons} from './ApprovalParts';
import {Paper} from './Paper';
import {money, num, parseTemplate, tierTint} from './proposalHelpers';

type Props = {
  /** The proposal being reviewed, whole; null when the sheet is closed. */
  proposal: ProposalDetail | null;
  /** The reasons a proposal can be turned down for (the server's). */
  reasons: string[];
  /** The decision is on its way to the server. */
  deciding: boolean;
  /** What the server said was wrong with the decision, when it refused it. */
  error: string;
  onClose: () => void;
  onDecide: (decision: Omit<ProposalDecision, 'id'>) => void;
};

type Form = {
  /** Discounts and validity are open for change. */
  editing: boolean;
  /** The document preview is open. */
  preview: boolean;
  /** Changed discount per line number, as typed. */
  disc: Record<string, string>;
  days: string;
  note: string;
  reason: string;
  error: string;
};

const blank = (proposal: ProposalDetail | null): Form => ({
  editing: false,
  preview: false,
  disc: {},
  days: String(proposal && proposal.snap ? proposal.snap.days : ''),
  note: '',
  reason: '',
  error: '',
});

/**
 * An approver's review of one proposal: the facts, the approval order, and the decision.
 * The server checks the decision and works out what it leads to; the checks here only save
 * a round trip for the obvious slips.
 */
export function ReviewSheet({
  proposal,
  reasons,
  deciding,
  error,
  onClose,
  onDecide,
}: Props) {
  const [form, setForm] = useState<Form>(blank(proposal));
  // A fresh form each time another proposal is opened.
  const [formFor, setFormFor] = useState<number | null>(
    proposal ? proposal.id : null,
  );
  const id = proposal ? proposal.id : null;
  if (id !== formFor) {
    setFormFor(id);
    setForm(blank(proposal));
  }
  const set = (patch: Partial<Form>) => setForm({...form, ...patch});

  if (!proposal || !proposal.approval) {
    return <Sheet visible={false} onClose={onClose} title="" />;
  }

  const approval = proposal.approval;
  const snap = proposal.snap;
  const table = snap ? parseTemplate(snap.src).tbl : null;
  const lines =
    table && snap ? snap.items.filter(item => item.n || item.c) : [];

  /** The discounts and validity the approver really changed. */
  const changes = () => {
    const disc: Record<string, number> = {};
    let days: number | null = null;
    Object.keys(form.disc).forEach(index => {
      const value = form.disc[index] === '' ? 0 : +form.disc[index];
      if (lines[+index] && value !== (+lines[+index].disc || 0)) {
        disc[index] = value;
      }
    });
    if (
      snap &&
      form.editing &&
      form.days !== '' &&
      +form.days !== (+snap.days || 0)
    ) {
      days = +form.days;
    }
    return {disc, days, any: Object.keys(disc).length > 0 || days !== null};
  };
  const changed = changes();

  const submit = (decision: ProposalDecision['decision']) => {
    const note = form.note.trim();
    if (decision === 'ok' && changed.any) {
      set({error: 'You changed the proposal. Use Approve with changes.'});
      return;
    }
    if (decision === 'okc' && !changed.any && !note) {
      set({
        error:
          'Change a discount or the validity, or write the condition in the comment.',
      });
      return;
    }
    if (decision === 'info' && !note) {
      set({error: 'Write what information you need.'});
      return;
    }
    if (decision === 'no' && !form.reason) {
      set({error: 'Choose a reason.'});
      return;
    }
    const withChanges = decision === 'okc';
    onDecide({
      decision,
      note,
      reason: form.reason,
      disc: withChanges ? changed.disc : {},
      days: withChanges ? changed.days : null,
    });
  };

  const facts: [string, string][] = [
    ['VALUE', approval.val == null ? '—' : money(approval.val)],
    ['TOP DISCOUNT', approval.md == null ? '—' : num(approval.md) + '%'],
    ['VALID', snap ? (+snap.days || 0) + ' days' : '—'],
  ];
  const shownError = form.error || error;

  return (
    <Sheet visible onClose={onClose} title={'Review · ' + proposal.ref}>
      <AppText bold lg>
        {proposal.org}
      </AppText>
      <AppText sm muted>
        {[proposal.owner.name, proposal.owner.level, proposal.owner.place]
          .filter(Boolean)
          .join(' · ')}
      </AppText>

      {!!proposal.on_behalf && (
        <Card tint={1} style={styles.behalf}>
          <AppText sm>{proposal.on_behalf}</AppText>
        </Card>
      )}

      <View style={styles.facts}>
        {facts.map(([label, value]) => (
          <View key={label} style={styles.fact}>
            <AppText mono sm muted bold>
              {label}
            </AppText>
            <AppText bold>{value}</AppText>
          </View>
        ))}
      </View>

      <Card tint={tierTint(approval.t)} style={styles.pad12}>
        <AppText mono sm muted bold>
          TIER
        </AppText>
        <AppText bold lg>
          {approval.tier}
        </AppText>
        <TierReasons why={approval.why} />
      </Card>

      {!!approval.note && (
        <Card style={styles.pad10}>
          <AppText mono sm muted bold>
            {'NOTE FROM ' + proposal.owner.name.toUpperCase()}
          </AppText>
          <AppText sm>{approval.note}</AppText>
        </Card>
      )}

      <AppText bold>Approval order</AppText>
      <ApprovalOrder stages={approval.st} />

      {lines.length > 0 && (
        <Card style={styles.pad12}>
          <View style={styles.linesHead}>
            <AppText bold>Lines</AppText>
            {!form.editing && (
              <Pressable onPress={() => set({editing: true})}>
                <AppText sm bold color={colors.green}>
                  Change discounts or validity
                </AppText>
              </Pressable>
            )}
          </View>
          {lines.map((line, index) => {
            const disc =
              form.disc[index] !== undefined
                ? form.disc[index]
                : String(+line.disc || 0);
            return (
              <View key={index} style={styles.line}>
                <View style={styles.flex}>
                  <AppText bold sm>
                    {line.n}
                  </AppText>
                  <AppText sm muted>
                    {money(line.rate) +
                      (table === 'items' ? ' · qty ' + num(line.qty) : '') +
                      ' · net ' +
                      money((+line.rate || 0) * (1 - (+disc || 0) / 100))}
                  </AppText>
                </View>
                {form.editing ? (
                  <View style={styles.discField}>
                    <Field
                      label="Disc %"
                      value={disc}
                      onChangeText={text =>
                        set({
                          disc: {
                            ...form.disc,
                            [index]: text.replace(/[^0-9.]/g, ''),
                          },
                          error: '',
                        })
                      }
                      keyboardType="numeric"
                    />
                  </View>
                ) : (
                  <AppText bold sm>
                    {num(+line.disc || 0) + '%'}
                  </AppText>
                )}
              </View>
            );
          })}
          {form.editing && (
            <Field
              label="Valid for (days)"
              value={form.days}
              onChangeText={text =>
                set({days: text.replace(/\D/g, ''), error: ''})
              }
              keyboardType="numeric"
            />
          )}
        </Card>
      )}

      {snap && (
        <View style={styles.previewWrap}>
          {form.preview ? (
            <Paper s={snap} />
          ) : (
            <Button
              small
              variant="outline"
              icon="eye"
              title="Preview the proposal"
              onPress={() => set({preview: true})}
            />
          )}
        </View>
      )}

      {proposal.ext && (
        <Card tint={1} style={styles.pad10}>
          <AppText sm>
            {`External proposal · ${proposal.tn}. Check the file itself before you decide; Sales Pulse keeps only its name.`}
          </AppText>
        </Card>
      )}

      <AppText bold style={styles.decisionTitle}>
        Your decision
      </AppText>
      <Field
        label="Comment"
        value={form.note}
        onChangeText={note => set({note, error: ''})}
        multiline
        hint="Needed to ask for information, to not approve, or to approve on a condition."
      />
      <ChoiceChips
        label="Reason, if not approved"
        value={form.reason}
        onChange={reason => set({reason, error: ''})}
        options={reasons}
      />
      {!!shownError && (
        <AppText sm bold color={colors.bad} style={styles.error}>
          {shownError}
        </AppText>
      )}
      <View style={styles.buttons}>
        <Button
          small
          variant="outline"
          title="Ask for info"
          disabled={deciding}
          onPress={() => submit('info')}
        />
        <Button
          small
          variant="danger"
          title="Not approve"
          disabled={deciding}
          onPress={() => submit('no')}
        />
      </View>
      <View style={[styles.buttons, styles.buttonsGap]}>
        <Button
          small
          variant="outline"
          title="Approve with changes"
          disabled={deciding}
          onPress={() => submit('okc')}
        />
        <Button
          small
          variant="primary"
          icon="checkmark"
          title="Approve"
          loading={deciding}
          disabled={deciding || changed.any}
          onPress={() => submit('ok')}
        />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  pad10: {padding: ms(10)},
  pad12: {padding: ms(12)},
  behalf: {padding: ms(10), marginTop: vs(8)},
  facts: {
    flexDirection: 'row',
    gap: ms(8),
    marginTop: vs(8),
    marginBottom: vs(10),
  },
  fact: {
    flex: 1,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: ms(12),
    padding: ms(10),
  },
  linesHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: vs(4),
  },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ms(8),
    paddingTop: vs(8),
    borderTopWidth: 1,
    borderColor: colors.line,
  },
  discField: {width: ms(96)},
  previewWrap: {marginBottom: vs(10)},
  decisionTitle: {marginBottom: vs(6)},
  error: {marginBottom: vs(6)},
  buttons: {flexDirection: 'row', gap: ms(8)},
  buttonsGap: {marginTop: vs(8)},
});
