import React, {useEffect, useReducer, useRef, useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {useNavigation, useRoute} from '@react-navigation/native';
import type {ApiError} from '../../api/types';
import {AppText, Button, Card, Field, Pill, Screen, showSnack, Skeleton, useToast} from '../../components/ui';
import {
  useDeleteQuoteMutation,
  useQuoteActionMutation,
  useQuoteCheckQuery,
  useQuoteQuery,
  useSaveQuoteDraftMutation,
} from '../../features/quotes/quotesApi';
import type {Quote, QuoteAction} from '../../features/quotes/quotesApi';
import {BN, ladOk, ready, tot} from '../../services/pricing';
import {colors, fs, ms, s, vs} from '../../theme';
import {ApprovalChain} from './ApprovalChain';
import {ApprovalCheckCard} from './ApprovalCheckCard';
import {PriceHistorySheet} from './PriceHistorySheet';
import {ConfirmDialog} from './ConfirmDialog';
import {StepHeader} from './PricingControls';
import {QuoteBasisCard} from './QuoteBasisCard';
import {QuoteLinesCard} from './QuoteLinesCard';
import {NegotiationTrailCard, QuoteTotalsCard} from './QuoteSummaryCards';
import {ConfirmSpec, QuoteSession, STATUS_TONE, str} from './pricingHelpers';
import {createQuoteSession, draftOf, makeLineActions} from './quoteSession';
import {repOf} from './repeatCheck';
import {TruCostCard} from './TruCost';

/**
 * Quote detail (route 'Quote', params `{id}`). Loads the quote from the server, then shows it
 * to build a draft, submit it, and negotiate it line by line.
 */
export function QuoteScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const id: string = route.params?.id;
  const {data, error, isLoading, refetch} = useQuoteQuery({id}, {skip: !id});

  if (!data) {
    const failure = error as ApiError | undefined;
    return (
      <Screen title="Price quote" subtitle={id} back onBack={() => navigation.goBack()} sample={false}>
        {isLoading || !failure ? (
          <Skeleton kind="detail" />
        ) : (
          <Card style={styles.failed}>
            <AppText bold style={styles.failedText}>
              {failure.message}
            </AppText>
            {failure.status !== 403 && failure.status !== 404 && (
              <View style={styles.retry}>
                <Button small variant="outline" icon="refresh" title="Try again" onPress={refetch} />
              </View>
            )}
          </Card>
        )}
      </Screen>
    );
  }

  return <QuoteView server={data} onRefresh={refetch} />;
}

function QuoteView({server, onRefresh}: {server: Quote; onRefresh: () => unknown}) {
  const navigation = useNavigation<any>();
  const {toast} = useToast();
  const [saveDraftCall, {isLoading: saving}] = useSaveQuoteDraftMutation();
  const [actionCall, {isLoading: acting}] = useQuoteActionMutation();
  const [deleteCall] = useDeleteQuoteMutation();
  // The Approval check (shared with its card): which lines repeat a price given in the last 6 months.
  const {data: check} = useQuoteCheckQuery(server.id, {skip: server.st === 'Draft' || !server.items?.length});
  const busy = saving || acting;
  // The working quote is edited in place (as the pricing service does); this forces the re-render.
  const [, refresh] = useReducer((count: number) => count + 1, 0);
  const [confirmSpec, setConfirmSpec] = useState<ConfirmSpec | null>(null);
  const [lineError, setLineError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  // The working copy is rebuilt whenever the server sends a newer quote (after a save or a step).
  const sessionRef = useRef<QuoteSession | null>(null);
  const builtFrom = useRef<Quote | null>(null);
  if (!sessionRef.current || builtFrom.current !== server) {
    sessionRef.current = createQuoteSession(server);
    builtFrom.current = server;
  }
  const session = sessionRef.current;
  const quote = session.q;

  const totals = tot(quote);
  /** Only the person who raised the quote can edit it, and only while it is a draft. */
  const editable = !!server.can.edit;
  const onLadder = quote.basis === 'ladder';
  const checklist = ready(quote);
  const canSubmit = editable && checklist.every((item: any) => item[1]);
  const submitted = quote.st !== 'Draft';
  const approverDeciding = server.role === 'approver' && server.can.decide;
  // As the website: only the pending lines within this approver's limit.
  const decidable = quote.items.filter((line: any) => line.st === 'Pending' && line.can_decide).length;
  // Repeats within 6 months are left pending by "Approve all": each is approved on its line, with a reason.
  const repeatsPending = quote.items.filter(
    (line: any, index: number) => line.st === 'Pending' && line.can_decide && !!repOf(check, index),
  ).length;
  const [approverNote, setApproverNote] = useState(str(server.notes.a));
  useEffect(() => setApproverNote(str(server.notes.a)), [server.notes.a]);

  const touch = () => {
    session.dirty = true;
    refresh();
  };

  /** Sends the draft's content (save = the Save draft button). Resolves true when the server has saved it. */
  const saveDraft = (save = false): Promise<boolean> =>
    saveDraftCall({id: quote.id, draft: {...draftOf(quote), ...(save ? {save: true} : {})}})
      .unwrap()
      .then(() => true)
      .catch(() => false); // the snackbar has shown why; what was typed stays on screen

  /** One step on the quote. The server decides and answers with the quote as it now is. */
  const act = (step: QuoteAction) => {
    if (busy) {
      return;
    }
    actionCall({id: quote.id, step})
      .unwrap()
      .then(result => showSnack(result.message))
      .catch(() => {});
  };
  const actions = makeLineActions({
    session,
    toast,
    act,
    confirm: setConfirmSpec,
    touch,
    refresh,
    isRepeat: line => !!repOf(check, quote.items.indexOf(line)),
  });

  const basisDone =
    !!quote.basis && (quote.basis !== 'overall' || +quote.mv > 0) && (!onLadder || ladOk(quote));
  const steps: [string, string, boolean][] = [
    ['Commitment basis', basisDone ? BN[quote.basis] || quote.basis : 'Choose one', basisDone],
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
              saveDraft().then(saved => saved && navigation.goBack());
            },
          ],
        ],
      });
    } else {
      navigation.goBack();
    }
  };

  const onSaveDraft = () => {
    saveDraft(true).then(saved => saved && showSnack(quote.id + ' saved as a draft.'));
  };

  const submit = () => {
    if (!canSubmit || busy) {
      return;
    }
    // What is on screen is saved first, so the server checks and sends exactly that.
    saveDraft().then(saved => saved && act({action: 'submit'}));
  };

  const removeDraft = () =>
    setConfirmSpec({
      t: 'Delete this draft?',
      m: quote.id + ' has not been sent. It will be removed.',
      b: [
        ['Keep', 'o', () => {}],
        [
          'Delete',
          'd',
          () => {
            deleteCall(quote.id)
              .unwrap()
              .then(result => {
                showSnack(result.message);
                navigation.goBack();
              })
              .catch(() => {});
          },
        ],
      ],
    });

  const pullRefresh = () => {
    setRefreshing(true);
    Promise.resolve(onRefresh()).finally(() => setRefreshing(false));
  };

  return (
    <Screen
      title={quote.cust}
      subtitle={`${quote.id} · ${quote.code} · ${quote.sub} price request`}
      subtitle2={quote.lead ? quote.lead + (quote.v ? ' · version ' + quote.v : '') : undefined}
      back
      onBack={goBack}
      sample={false}
      // A draft with unsaved changes is not refreshed over; anything else can be pulled.
      onRefresh={session.dirty ? undefined : pullRefresh}
      refreshing={refreshing}>
      <View style={styles.statusRow}>
        <Pill label={quote.st} tone={STATUS_TONE[quote.st]} />
        {!!quote.note && (
          <AppText sm muted>
            {quote.note}
          </AppText>
        )}
      </View>
      {/* Who this person is on this quote: decided by the server from the sign-in. */}
      <View style={styles.roleNote}>
        <AppText sm bold color={colors.green}>
          {server.role === 'approver'
            ? 'You are deciding this quote'
            : server.role === 'raiser'
            ? 'You raised this quote'
            : 'You can read this quote'}
        </AppText>
      </View>
      {/* The customer's earlier special prices, month by month (the website: click the customer's name). */}
      <Pressable onPress={() => setHistoryOpen(true)} accessibilityRole="button" style={styles.gap10}>
        <AppText sm bold color={colors.green}>
          Special prices given to this customer ›
        </AppText>
      </Pressable>
      {/* The website's "Deciding as" line: the approver's own position and limit, or admin with no limit. */}
      {server.role === 'approver' && (
        <AppText sm bold color={server.deciding ? colors.ink : '#7A4800'} style={styles.gap10}>
          {server.deciding ? 'Deciding as ' + server.deciding : 'Your position does not approve special prices.'}
        </AppText>
      )}
      {editable && (
        <View style={styles.draftActions}>
          <Button variant="outline" title={saving ? 'Saving…' : 'Save draft'} loading={saving} onPress={onSaveDraft} />
          <Button
            variant="gold"
            title={acting ? 'Sending…' : 'Submit for approval'}
            disabled={!canSubmit}
            loading={acting}
            onPress={submit}
          />
        </View>
      )}
      {editable && !canSubmit && (
        <AppText sm muted style={styles.gap10}>
          Finish the checklist below to submit.
        </AppText>
      )}
      {server.can.withdraw && (
        <View style={styles.gap10}>
          <Button variant="outline" title="Withdraw to edit" loading={acting} onPress={() => act({action: 'withdraw'})} />
        </View>
      )}
      {approverDeciding && decidable > 0 && (
        <View style={styles.gap10}>
          <Button
            variant="gold"
            title={`Approve all you can (${decidable})`}
            loading={acting}
            onPress={actions.approveAll}
          />
          {repeatsPending > 0 && (
            <AppText sm color={colors.warn} style={styles.gap10}>
              {`${repeatsPending} repeat${repeatsPending > 1 ? 's' : ''} within 6 months will stay pending: approve ${
                repeatsPending > 1 ? 'each' : 'it'
              } on its line, with a reason.`}
            </AppText>
          )}
        </View>
      )}
      {/* What the approver looks at before deciding (saved lines; drafts show it once saved). */}
      {quote.st !== 'Draft' && <ApprovalCheckCard quote={server} startOpen={approverDeciding} />}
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
        refresh={refresh}
        touch={touch}
      />
      {/* TruCost · cost to the company (management and the CMD only). */}
      <TruCostCard quote={server} />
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
          hint={editable ? 'Saved with the draft.' : undefined}
        />
        <Field
          label="Approver · whole quote"
          value={approverNote}
          onChangeText={setApproverNote}
          multiline
          readOnly={!approverDeciding}
          placeholder={
            approverDeciding
              ? 'Response to the salesperson: rationale, conditions…'
              : 'Filled by the approver when deciding'
          }
        />
        {approverDeciding && approverNote !== str(server.notes.a) && (
          <View style={styles.noteSave}>
            <Button small title="Save note" loading={acting} onPress={() => act({action: 'note', text: approverNote})} />
          </View>
        )}
      </Card>
      <QuoteTotalsCard quote={quote} editable={editable} />
      <ApprovalChain quote={quote} />
      <NegotiationTrailCard session={session} refresh={refresh} />
      {server.can.delete && (
        <View style={styles.deleteRow}>
          <Button variant="outline" icon="trash-outline" title="Delete this draft" onPress={removeDraft} />
        </View>
      )}
      <ConfirmDialog spec={confirmSpec} onClose={() => setConfirmSpec(null)} />
      <PriceHistorySheet
        visible={historyOpen}
        onClose={() => setHistoryOpen(false)}
        code={String(quote.code || '')}
        name={String(quote.cust || '')}
        onOpen={quoteNo => {
          setHistoryOpen(false);
          if (quoteNo !== quote.id) {
            navigation.push('Quote', {id: quoteNo});
          }
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  statusRow: {flexDirection: 'row', alignItems: 'center', gap: ms(8), marginBottom: vs(10), flexWrap: 'wrap'},
  loading: {paddingVertical: vs(60)},
  failed: {alignItems: 'center', padding: ms(24)},
  failedText: {textAlign: 'center'},
  // Button stretches with flex: 1, so it needs a row to size against.
  retry: {flexDirection: 'row', width: s(170), marginTop: vs(12)},
  roleNote: {marginBottom: vs(10)},
  noteSave: {flexDirection: 'row', width: s(150)},
  deleteRow: {flexDirection: 'row', marginTop: vs(4)},
  draftActions: {flexDirection: 'row', gap: ms(10), marginBottom: vs(6)},
  gap10: {marginBottom: vs(10)},
  steps: {flexDirection: 'row', gap: ms(6), marginBottom: vs(12)},
  step: {flex: 1, borderRadius: ms(12), padding: ms(8), borderWidth: 1.5},
  stepHint: {fontSize: fs(11)},
});
