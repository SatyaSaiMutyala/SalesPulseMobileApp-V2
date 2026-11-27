import React, {useReducer, useRef, useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {useNavigation, useRoute} from '@react-navigation/native';
import {AppText, Button, Card, Field, Pill, Screen, useToast} from '../../components/ui';
import {BN, INR, NOW, ladOk, ready, settle, tiersFor, toRow, tot} from '../../services/pricing';
import {useAppStore} from '../../store/AppStore';
import {colors, fs, ms, vs} from '../../theme';
import {ApprovalChain} from './ApprovalChain';
import {ConfirmDialog} from './ConfirmDialog';
import {MiniButton, StepHeader} from './PricingControls';
import {QuoteBasisCard} from './QuoteBasisCard';
import {QuoteLinesCard} from './QuoteLinesCard';
import {AccountStandingCard, NegotiationTrailCard, QuoteTotalsCard} from './QuoteSummaryCards';
import {ConfirmSpec, QuoteSession, STATUS_TONE, str} from './pricingHelpers';
import {createQuoteSession, makeLineActions} from './quoteSession';

const ROLES: ['sales' | 'appr', string][] = [
  ['sales', 'Salesperson'],
  ['appr', 'Approver'],
];

/**
 * Quote detail (route 'Quote'): build a draft, submit it, and negotiate it line
 * by line as salesperson or approver. Params: `{id}` for an existing request,
 * `{draft}` from the new-request sheet, or `{cust, code, lead, owner}`.
 */
export function QuoteScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const {pricing, setPricing, pl} = useAppStore();
  const {toast} = useToast();
  // The working quote is edited in place (as the pricing service does); this forces the re-render.
  const [, refresh] = useReducer((count: number) => count + 1, 0);
  const [confirmSpec, setConfirmSpec] = useState<ConfirmSpec | null>(null);
  const [lineError, setLineError] = useState('');
  const sessionRef = useRef<QuoteSession | null>(null);
  if (!sessionRef.current) {
    sessionRef.current = createQuoteSession(route.params || {}, pricing, pl);
  }
  const session = sessionRef.current;
  const quote = session.q;

  const totals = tot(quote);
  /** Only the salesperson can edit, and only while the quote is a draft. */
  const editable = session.role === 'sales' && quote.st === 'Draft';
  const onLadder = quote.basis === 'ladder';
  const checklist = ready(quote);
  const canSubmit = checklist.every((item: any) => item[1]);
  const submitted = quote.submitted;
  const approverDeciding = session.role === 'appr' && quote.st === 'Pending';

  const touch = () => {
    session.dirty = true;
    refresh();
  };
  const addEvent = (who: string, text: string) => quote.trail.push([NOW.slice(0, 6), who, text]);
  /** Writes the working quote back to the store's list (insert or replace). */
  const save = () => {
    const row = toRow(quote);
    setPricing((rows: any[]) =>
      rows.some(other => other.id === row.id)
        ? rows.map(other => (other.id === row.id ? row : other))
        : [row, ...rows],
    );
    session.isNew = false;
    session.dirty = false;
  };
  const commit = (who: string, text: string) => {
    addEvent(who, text);
    settle(quote);
    save();
    refresh();
  };
  const actions = makeLineActions({session, toast, commit, confirm: setConfirmSpec, touch});

  const basisDone =
    !!quote.basis && (quote.basis !== 'overall' || +quote.mv > 0) && (!onLadder || ladOk(quote));
  const steps: [string, string, boolean][] = [
    ['Commitment basis', basisDone ? BN[quote.basis] : 'Choose one', basisDone],
    ['Tests & prices', totals.n ? totals.n + ' line' + (totals.n > 1 ? 's' : '') : 'Add at least one', totals.n > 0],
    ['Review & submit', submitted ? quote.st : 'Check and send', submitted],
  ];
  const currentStep = steps.findIndex(step => !step[2]);

  const goBack = () => {
    if (session.dirty && editable) {
      setConfirmSpec({
        t: 'Save your changes?',
        m: 'This quote has changes that are not saved yet.',
        b: [
          ['Keep editing', 'o', () => {}],
          ['Discard', 'd', () => navigation.goBack()],
          [
            'Save draft & leave',
            'p',
            () => {
              save();
              navigation.goBack();
            },
          ],
        ],
      });
    } else {
      navigation.goBack();
    }
  };

  const saveDraft = () => {
    addEvent('SALES', 'Draft saved');
    save();
    toast(quote.id + ' saved as a draft');
    refresh();
  };

  const submit = () => {
    if (!canSubmit) {
      return;
    }
    quote.items.forEach((line: any) => (line.st = 'Pending'));
    quote.submitted = true;
    quote.st = 'Pending';
    const firstApprover = tiersFor(tot(quote).req)[0];
    quote.note = 'with ' + firstApprover;
    addEvent(
      'SALES',
      'Submitted ' +
        quote.items.length +
        ' line' +
        (quote.items.length > 1 ? 's' : '') +
        ' for approval, ' +
        INR(Math.round(tot(quote).req)) +
        ' / month',
    );
    save();
    toast(quote.id + ' sent to ' + firstApprover + ' for a decision');
    refresh();
  };

  const withdraw = () => {
    quote.items.forEach((line: any) => (line.st = 'Draft'));
    quote.st = 'Draft';
    quote.submitted = false;
    quote.note = '';
    addEvent('SALES', 'Withdrawn to edit');
    save();
    refresh();
  };

  return (
    <Screen
      title={quote.cust}
      subtitle={`${quote.id} · ${quote.code} · ${quote.sub} price request`}
      subtitle2={quote.lead ? 'LEAD ' + quote.lead : undefined}
      back
      onBack={goBack}
      sample>
      <View style={styles.statusRow}>
        <Pill label={quote.st} tone={STATUS_TONE[quote.st]} />
        {!!quote.lead && (
          <MiniButton
            title={'← Lead ' + quote.lead}
            onPress={() => {
              if (session.dirty && editable) {
                save();
              }
              if (pl.some((lead: any) => lead.id === quote.lead)) {
                navigation.navigate('Lead', {id: quote.lead});
              } else {
                navigation.goBack();
              }
            }}
          />
        )}
      </View>
      <View style={styles.viewAs}>
        <AppText mono sm muted bold>
          VIEW AS
        </AppText>
        <View style={styles.roleTrack}>
          {ROLES.map(([role, label]) => (
            <Pressable
              key={role}
              onPress={() => {
                session.role = role;
                quote.items.forEach((line: any) => (line.ui = null));
                refresh();
              }}
              style={[styles.role, {backgroundColor: session.role === role ? colors.gold : 'transparent'}]}>
              <AppText sm bold color={session.role === role ? colors.goldInk : colors.ink}>
                {label}
              </AppText>
            </Pressable>
          ))}
        </View>
      </View>
      {editable && (
        <View style={styles.draftActions}>
          <Button variant="outline" title="Save draft" onPress={saveDraft} />
          <Button variant="gold" title="Submit for approval" disabled={!canSubmit} onPress={submit} />
        </View>
      )}
      {editable && !canSubmit && (
        <AppText sm muted style={styles.gap10}>
          Finish the checklist below to submit.
        </AppText>
      )}
      {session.role === 'sales' && quote.st === 'Pending' && (
        <View style={styles.gap10}>
          <Button variant="outline" title="Withdraw to edit" onPress={withdraw} />
        </View>
      )}
      {session.role === 'appr' && totals.pend > 0 && (
        <View style={styles.gap10}>
          <Button variant="gold" title={`Approve all pending (${totals.pend})`} onPress={actions.approveAll} />
        </View>
      )}
      <View style={styles.steps}>
        {steps.map((step, index) => (
          <View
            key={step[0]}
            style={[
              styles.step,
              {
                backgroundColor: step[2] ? '#EAF4EE' : index === currentStep ? '#FFF3D9' : colors.white,
                borderColor: step[2] ? '#BFDCCB' : index === currentStep ? colors.gold : colors.line,
              },
            ]}>
            <AppText sm bold>
              {step[2] ? '✓' : index + 1 + '.'} {step[0]}
            </AppText>
            <AppText sm muted style={styles.stepHint}>
              {step[1]}
            </AppText>
          </View>
        ))}
      </View>
      <QuoteBasisCard quote={quote} editable={editable} touch={touch} />
      <QuoteLinesCard
        session={session}
        editable={editable}
        actions={actions}
        lineError={lineError}
        setLineError={setLineError}
        toast={toast}
        refresh={refresh}
        touch={touch}
      />
      <Card>
        <StepHeader step={3} title="Notes" subtitle="Context for the decision" />
        <Field
          label="Salesperson · whole quote"
          value={str(quote.notes.s)}
          onChangeText={text => {
            quote.notes.s = text;
            touch();
          }}
          multiline
          readOnly={!editable}
          placeholder="Customer background, competition, overall rationale…"
        />
        <Field
          label="Approver · whole quote"
          value={str(quote.notes.a)}
          onChangeText={text => {
            quote.notes.a = text;
            touch();
          }}
          multiline
          readOnly={!approverDeciding}
          placeholder={
            approverDeciding
              ? 'Response to the salesperson: rationale, conditions…'
              : 'Filled by the approver when deciding'
          }
        />
      </Card>
      <QuoteTotalsCard quote={quote} editable={editable} />
      <ApprovalChain quote={quote} />
      <AccountStandingCard quote={quote} />
      <NegotiationTrailCard session={session} refresh={refresh} />
      <ConfirmDialog spec={confirmSpec} onClose={() => setConfirmSpec(null)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  statusRow: {flexDirection: 'row', alignItems: 'center', gap: ms(8), marginBottom: vs(10), flexWrap: 'wrap'},
  viewAs: {flexDirection: 'row', alignItems: 'center', gap: ms(8), marginBottom: vs(10)},
  roleTrack: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: '#E7E2D2',
    borderRadius: ms(12),
    padding: ms(3),
  },
  role: {flex: 1, height: vs(36), borderRadius: ms(10), alignItems: 'center', justifyContent: 'center'},
  draftActions: {flexDirection: 'row', gap: ms(10), marginBottom: vs(6)},
  gap10: {marginBottom: vs(10)},
  steps: {flexDirection: 'row', gap: ms(6), marginBottom: vs(12)},
  step: {flex: 1, borderRadius: ms(12), padding: ms(8), borderWidth: 1.5},
  stepHint: {fontSize: fs(11)},
});
