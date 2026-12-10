import React, {useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {isApiError} from '../../api/types';
import {AppText, Button, Card, DateField, Field, Icon, Pill, SectionHeader, SelectField, formatDate, showSnack} from '../../components/ui';
import {selectUser} from '../../features/auth/authSlice';
import {useLeadContractMutation, useLeadOptionsQuery} from '../../features/leads/leadsApi';
import {useAppSelector} from '../../store/hooks';
import {colors, ms, s, vs} from '../../theme';
import {LeadDocuments} from './LeadDocuments';
import {OpportunityRecordSheet} from './OpportunityRecordSheet';
import {CheckRow, RuleRow} from './StageChecks';
import {
  PAYMENT_OPTIONS,
  isPostpaid,
  payCode,
  SIGNING_AUTHORITIES,
  STAGE_CHECKS,
  TODAY,
  VERIFY_CHECKLIST,
  clientCodeValid,
  daysBetween,
  nextStage,
  readyToMove,
  stageRules,
} from './pipelineHelpers';

type Props = {
  lead: any;
  /** Patches the lead; `logText` adds an activity-log entry dated today. */
  update: (patch: any, logText?: string) => void;
  toast: (text: string) => void;
};

/** Shown to a sales person where the next step is management's, in place of a button they cannot use. */
function AdminNote({text}: {text: string}) {
  return (
    <View style={adminNote.box} accessibilityRole="text">
      <Icon name="lock-closed" size={16} color={colors.warn} />
      <AppText sm color={colors.warn} style={adminNote.text}>
        {text}
      </AppText>
    </View>
  );
}

const adminNote = StyleSheet.create({
  box: {
    flexDirection: 'row',
    gap: ms(8),
    alignItems: 'flex-start',
    backgroundColor: colors.warnBg,
    borderRadius: ms(12),
    padding: ms(12),
    marginTop: vs(10),
  },
  text: {flex: 1},
});

const PRICING_PATHS: [string, string][] = [
  ['same', 'L2L Prices'],
  ['quote', 'Special quote'],
];

const VERIFY_ANSWERS: [number, string][] = [
  [1, '✓ Verified'],
  [2, 'Issue'],
];

/** The "what it takes to reach the next stage" card of a lead that is not yet an account. */
export function LeadStagePanel({lead, update, toast}: Props) {
  const navigation = useNavigation<any>();
  const me = useAppSelector(selectUser);
  // The server decides these (management only; the checker named is never the lead's owner).
  const canVerify = !!lead.can?.verify;
  const canTdplSign = !!lead.can?.tdpl_sign;
  const canSetup = !!lead.can?.setup;
  // The contract's e-signature is run by the server: these say which step this person may start.
  const canSendContract = !!lead.can?.send_contract;
  const canResendContract = !!lead.can?.resend_contract;
  const canSendTdplLink = !!lead.can?.send_tdpl_link;
  // Signing by hand in place of the client or of TDPL: a demo shortcut the server allows only outside production.
  const demoSign = !!lead.can?.demo_sign;
  // The signing mails as the server recorded them: the client's (es) and TDPL's (es1).
  const clientMail = lead.es || null;
  const tdplMail = lead.es1 || null;
  const [runContract, {isLoading: sendingContract}] = useLeadContractMutation();
  const [contractError, setContractError] = useState('');
  const [creditLimit, setCreditLimit] = useState(String(lead.cl || 30000));
  const [firstSample, setFirstSample] = useState(lead.fs || '');
  const [firstSampleError, setFirstSampleError] = useState('');
  // Contract check: the remark typed for each item marked as an issue, and who signs off.
  const [remarks, setRemarks] = useState<Record<string, string>>({...(lead.vn || {})});
  const {data: options} = useLeadOptionsQuery();
  // Anyone but the person who prepared the contract can be the checker.
  const checkers: string[] = (((options as any)?.checkers as string[]) || []).filter(name => name !== lead.o);
  const [checker, setChecker] = useState(me?.name && me.name !== lead.o ? me.name : '');
  // My Opportunities: the opportunity record (as the website), open or not.
  const [recordOpen, setRecordOpen] = useState(false);

  const rules = stageRules(lead);
  const ready = readyToMove(lead);
  const next = nextStage(lead.st);
  const verified = lead.vc || {};
  const issueCount = VERIFY_CHECKLIST.filter(([key]) => verified[key] === 2).length;
  const verifiedCount = VERIFY_CHECKLIST.filter(([key]) => verified[key] === 1).length;
  const signedOff = !!lead.vs;
  // The lead's quotes and its parked one (latest approved or accepted) come from the server.
  const quotes: any[] = lead.quotes || [];
  const parked: string = lead.parked || '';

  const moveNext = () => {
    if (!next) {
      return;
    }
    // The server sets the dates and answers with "Moved to ...", or says which rule is not met.
    update({st: next[0]}, 'Moved to ' + next[1]);
  };

  /** Starts an e-signature step. The server emails the link and, on "send", moves the lead. */
  const contractStep = async (step: 'send' | 'resend' | 'tdpl-send') => {
    setContractError('');
    try {
      const done = await runContract({id: lead.id, step}).unwrap();
      showSnack(done.message);
    } catch (reason) {
      setContractError(isApiError(reason) ? reason.message : 'The signing link could not be sent. Please try again.');
    }
  };

  const toggleCheck = (key: string) => update({ck: {...(lead.ck || {}), [key]: !(lead.ck && lead.ck[key])}});

  const saveFirstSample = () => {
    if (!firstSample) {
      setFirstSampleError('Pick the date the first sample was received.');
    } else if (firstSample > TODAY) {
      setFirstSampleError('Date cannot be in the future');
    } else {
      setFirstSampleError('');
      update({fs: firstSample, ls: firstSample}, 'First sample received ' + formatDate(firstSample));
    }
  };

  return (
    <Card tint={2}>
      <SectionHeader
        title={
          lead.st === 'ver'
            ? 'Contract verification'
            : lead.st === 'cli'
            ? 'Waiting for the client’s signature'
            : next
            ? 'To move to ' + next[1]
            : 'Next stage'
        }
      />

      {lead.st === 'neg' && (
        <>
          <AppText sm muted style={styles.label}>
            Pricing path
          </AppText>
          <View style={styles.halfRow}>
            {PRICING_PATHS.map(([key, label]) => {
              const on = lead.pp === key;
              return (
                <Pressable
                  key={key}
                  onPress={() => update({pp: key, ca: ''})}
                  style={[styles.half, on && styles.optionOn]}>
                  <AppText bold color={on ? colors.white : colors.ink}>
                    {label}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
          {lead.pp === 'same' && (
            <CheckRow
              on={lead.ca === 'L2L'}
              text="Customer has agreed to the L2L prices"
              onToggle={() => update({ca: lead.ca === 'L2L' ? '' : 'L2L'})}
            />
          )}
          {lead.pp === 'quote' && (
            <>
              {quotes.length ? (
                quotes.map((q: any) => (
                  <Pressable
                    key={q.id}
                    onPress={() => navigation.navigate('Quote', {id: q.id})}
                    accessibilityRole="button"
                    accessibilityLabel={'Open quote ' + q.id}
                    style={styles.quote}>
                    <View style={styles.flex}>
                      <AppText sm bold>
                        {q.id}
                        {q.v ? ' · v' + q.v : ''}
                        {q.id === parked ? ' · parked' : ''}
                      </AppText>
                      <AppText sm muted>
                        {q.lines} line(s) · {q.on}
                      </AppText>
                    </View>
                    <Pill
                      label={q.st}
                      tone={q.st === 'Approved' || q.st === 'Accepted' ? 'ok' : q.st === 'Rejected' ? 'bad' : 'warn'}
                    />
                  </Pressable>
                ))
              ) : (
                <AppText sm muted>
                  No quotes yet for this customer.
                </AppText>
              )}
              <View style={styles.quoteAction}>
                <Button
                  small
                  variant="outline"
                  title={quotes.length ? 'Prepare another quote' : 'Prepare a quote'}
                  onPress={() => navigation.navigate('NewQuote', {cust: lead.n, lead: lead.id})}
                />
              </View>
              {/* Not a tick: it is true once management approves a quote, or a counter is accepted. */}
              <RuleRow
                ok={!!parked}
                text={parked ? 'Price parked from ' + parked : 'A quote approved or accepted (price parked)'}
              />
              <CheckRow
                on={!!parked && lead.ca === parked}
                text={parked ? 'Customer has agreed to the prices on ' + parked : 'Customer has agreed to the approved prices'}
                onToggle={() => (parked ? update({ca: lead.ca === parked ? '' : parked}) : toast('There is no approved quote yet.'))}
              />
            </>
          )}
        </>
      )}

      {lead.st === 'con' && (
        <>
          <AppText sm muted style={styles.label}>
            Payment option
          </AppText>
          <View style={styles.halfRow}>
            {Object.entries(PAYMENT_OPTIONS).map(([key, label]) => {
              const on = payCode(lead.pay) === key;
              return (
                <Pressable key={key} onPress={() => update({pay: key})} style={[styles.half, on && styles.optionOn]}>
                  <AppText bold color={on ? colors.white : colors.ink}>
                    {label}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
          {isPostpaid(lead.pay) && (
            <View style={styles.creditRow}>
              <View style={styles.flex}>
                <Field
                  label="Credit limit (₹)"
                  value={creditLimit}
                  onChangeText={setCreditLimit}
                  keyboardType="numeric"
                />
              </View>
              <View style={styles.creditSave}>
                <Button small title="Save" onPress={() => update({cl: +creditLimit || 0})} />
              </View>
            </View>
          )}
          {!!lead.pay && (
            <>
              <AppText bold style={styles.subhead}>
                Documents
              </AppText>
              {/* Real files: attached from the camera, photos or files, and kept on the server. */}
              <LeadDocuments lead={lead} canChange />
              <AppText bold style={styles.signingHead}>
                Signing authority
              </AppText>
              <View style={styles.signingRow}>
                {SIGNING_AUTHORITIES.map(([key, label]) => {
                  const on = lead.sa === key;
                  return (
                    <Pressable
                      key={key}
                      onPress={() => update({sa: key})}
                      style={[styles.chip, styles.signingChip, on && styles.optionOn]}>
                      <AppText sm bold color={on ? colors.white : colors.ink}>
                        {label}
                      </AppText>
                    </Pressable>
                  );
                })}
              </View>
            </>
          )}
        </>
      )}

      {lead.st === 'ver' && (
        <>
          <AppText sm muted style={styles.label}>
            Checked at HQ by someone other than the person who prepared the contract ({lead.o}), before it goes to the
            client for signature.
          </AppText>
          <View style={styles.wrapRow}>
            <Pill label={'Payment: ' + (lead.pay ? PAYMENT_OPTIONS[payCode(lead.pay)] || lead.pay : '—')} tone="neutral" />
            <Pill
              label={'Signing: ' + (SIGNING_AUTHORITIES.find(entry => entry[0] === lead.sa) || [0, '—'])[1]}
              tone="neutral"
            />
          </View>
          <AppText bold style={styles.subhead}>
            Documents to check
          </AppText>
          <LeadDocuments lead={lead} canChange={false} />
          <AppText bold style={styles.subhead}>
            {'Checklist  '}
            <AppText sm muted>
              {verifiedCount} of {VERIFY_CHECKLIST.length} verified
              {issueCount ? ` · ${issueCount} issue${issueCount > 1 ? 's' : ''}` : ''}
            </AppText>
          </AppText>
          {VERIFY_CHECKLIST.map(([key, label]) => (
            <View key={key} style={styles.verifyItem}>
              <AppText>{label}</AppText>
              <View style={styles.verifyAnswers}>
                {VERIFY_ANSWERS.map(([answer, answerLabel]) => {
                  const on = verified[key] === answer;
                  const tone = answer === 1 ? colors.ok : colors.bad;
                  return (
                    <Pressable
                      key={answer}
                      disabled={signedOff || !canVerify}
                      onPress={() => update({vc: {...verified, [key]: on ? 0 : answer}})}
                      style={[
                        styles.verifyBtn,
                        on && {backgroundColor: answer === 1 ? colors.okBg : colors.badBg, borderColor: tone},
                        (signedOff || !canVerify) && styles.locked,
                      ]}>
                      <AppText sm bold color={on ? tone : colors.ink}>
                        {answerLabel}
                      </AppText>
                    </Pressable>
                  );
                })}
              </View>
              {/* Every issue needs a remark: it tells sales what to fix. */}
              {verified[key] === 2 && canVerify && !signedOff && (
                <Field
                  label={'Remark: ' + label}
                  value={remarks[key] || ''}
                  onChangeText={text => setRemarks({...remarks, [key]: text})}
                  placeholder="What is wrong, and what should sales fix?"
                />
              )}
            </View>
          ))}
          {!canVerify && !signedOff && (
            <Card tint={1} style={styles.innerCard}>
              <AppText sm muted>
                HQ is checking this contract. You will see the result here.
              </AppText>
            </Card>
          )}
          {issueCount > 0 && !signedOff && canVerify && (
            <Card tint={3} style={styles.innerCard}>
              <AppText bold>
                {issueCount} issue{issueCount > 1 ? 's' : ''} found.
              </AppText>
              <AppText sm muted style={styles.issueNote}>
                Return the contract to sales to fix before it can be sent.
              </AppText>
              <Button
                small
                variant="outline"
                title="Return to sales"
                onPress={() => {
                  const missing = VERIFY_CHECKLIST.some(([key]) => verified[key] === 2 && !(remarks[key] || '').trim());
                  if (missing) {
                    showSnack('Add a remark for each issue first.', 'error');
                    return;
                  }
                  // The server writes the remarks into the activity log and clears the checks.
                  update({st: 'con', vn: remarks});
                }}
              />
            </Card>
          )}
          {signedOff ? (
            <Card tint={0} style={styles.innerCard}>
              <AppText bold>
                ✓ Verified and signed by {lead.vby} on {lead.vat}
              </AppText>
              <View style={styles.spacer} />
              {canVerify && (
                <Button small variant="outline" title="Withdraw sign-off" onPress={() => update({vs: 0})} />
              )}
            </Card>
          ) : canVerify ? (
            <View style={styles.signOff}>
              <AppText bold style={styles.label}>
                Checker sign-off
              </AppText>
              {/* The checker is someone other than the person who prepared the contract. */}
              <SelectField
                label="Verified by"
                value={checker}
                options={checkers}
                onChange={setChecker}
                placeholder="Select the checker"
              />
              <CheckRow
                on={!!lead.vdc}
                text="I have checked this contract and its uploads against protocol and confirm it is ready to send."
                onToggle={() => update({vdc: !lead.vdc})}
              />
              <Button
                title="Sign off"
                disabled={!(verifiedCount === VERIFY_CHECKLIST.length && lead.vdc && checker)}
                onPress={() => update({vs: 1, vby: checker})}
              />
            </View>
          ) : null}
        </>
      )}

      {lead.st === 'cli' && (
        <>
          {clientMail?.at ? (
            <AppText style={styles.center}>
              {`Signing link emailed to ${clientMail.to || 'the client'} on ${clientMail.at}. Waiting ${
                lead.sent ? daysBetween(TODAY, lead.sent) : 0
              } day(s) for the client to sign.`}
            </AppText>
          ) : (
            <AppText style={styles.center} color={colors.warn}>
              No signing email has been sent to the client yet.
            </AppText>
          )}
          <AppText sm muted style={styles.clientNote}>
            The client signs from the link in the email. The contract then moves to TDPL Approval by itself.
          </AppText>
          {canResendContract ? (
            <View style={styles.btnRow}>
              <Button
                small
                variant="outline"
                title={clientMail?.at ? 'Resend signing link' : 'Email signing link'}
                loading={sendingContract}
                onPress={() => contractStep('resend')}
              />
              {demoSign && (
                <Button
                  small
                  variant="gold"
                  title="Demo only: client has signed"
                  onPress={() => update({st: 'pen'}, 'Client signed. Moved to TDPL Approval')}
                />
              )}
            </View>
          ) : (
            <AdminNote text="Nothing for you to do here. Management can send the link again if the client asks." />
          )}
          {!!contractError && (
            <AppText sm color={colors.bad} style={styles.center}>
              {contractError}
            </AppText>
          )}
        </>
      )}

      {lead.st === 'pen' && (
        <>
          <AppText sm muted style={styles.penIntro}>
            Client e-signed on <AppText bold>{lead.cs || '—'}</AppText>.
            {lead.ck && lead.ck.ts ? '' : ' Waiting for TDPL’s authorised signatory.'}
          </AppText>
          {STAGE_CHECKS.pen.map(([key, label]) => (
            <RuleRow key={key} ok={!!(lead.ck && lead.ck[key])} text={label} />
          ))}
          {lead.ck && lead.ck.ts ? (
            <AppText sm muted style={styles.center}>
              TDPL has signed. The system completed both items and created the client code {lead.code || ''}.
            </AppText>
          ) : (
            <>
              <AppText sm muted style={styles.penNote}>
                {tdplMail?.at
                  ? `Signing link emailed to ${tdplMail.name || 'TDPL’s authorised signatory'}${tdplMail.to ? ' (' + tdplMail.to + ')' : ''} on ${tdplMail.at}. `
                  : 'No signing link has been emailed to TDPL’s authorised signatory yet. '}
                Both items fill in by themselves, and the client code is created, when they sign from that link.
              </AppText>
              {canSendTdplLink && (
                <Button
                  small
                  variant="outline"
                  title={tdplMail?.at ? 'Resend TDPL signing link' : 'Email TDPL signing link'}
                  loading={sendingContract}
                  onPress={() => contractStep('tdpl-send')}
                />
              )}
              {canTdplSign && demoSign && (
                <View style={styles.demoBtn}>
                  <Button
                    small
                    variant="outline"
                    title="Demo only: sign as TDPL authorised signatory"
                    onPress={() => update({ck: {...(lead.ck || {}), ts: 1, em: 1}}, 'TDPL signed. Client code created')}
                  />
                </View>
              )}
              {!!contractError && (
                <AppText sm color={colors.bad} style={styles.center}>
                  {contractError}
                </AppText>
              )}
            </>
          )}
        </>
      )}

      {lead.st === 'set' && (
        <>
          <AppText sm muted style={styles.setIntro}>
            {canSetup ? 'Complete these first:' : 'The back office sets the account up:'}
          </AppText>
          {STAGE_CHECKS.set.map(([key, label]) =>
            canSetup ? (
              <CheckRow key={key} on={!!(lead.ck && lead.ck[key])} text={label} onToggle={() => toggleCheck(key)} />
            ) : (
              <RuleRow key={key} ok={!!(lead.ck && lead.ck[key])} text={label} />
            ),
          )}
          <RuleRow
            ok={clientCodeValid(lead)}
            text="Client code created and valid"
            sub={lead.code ? 'Code ' + lead.code : 'Created automatically when TDPL signs'}
          />
        </>
      )}

      {lead.st === 'smp' && (
        <>
          <AppText sm muted style={styles.label}>
            The account becomes active when its first sample is received.
          </AppText>
          <DateField
            label="First sample received on"
            value={firstSample}
            onChange={date => {
              setFirstSample(date);
              setFirstSampleError('');
            }}
            // A sample that has been received cannot be in the future.
            max={TODAY}
            error={firstSampleError}
          />
          <Button small title="Save date" onPress={saveFirstSample} />
        </>
      )}

      {['leads', 'opp', 'neg', 'con', 'set', 'smp'].includes(lead.st) && (
        <View style={styles.rules}>
          <AppText sm bold>
            {lead.st === 'opp'
              ? `Ready for next stage · ${rules.filter(rule => rule[1]).length} of ${rules.length} rules met`
              : 'Rules to move'}
          </AppText>
          {lead.st === 'opp' && (
            <View style={styles.oppBar}>
              <View
                style={[styles.oppBarFill, {width: `${Math.round((rules.filter(rule => rule[1]).length / rules.length) * 100)}%`}]}
              />
            </View>
          )}
          {rules.map(([label, ok], i) => (
            <RuleRow key={i} ok={ok} text={label} />
          ))}
        </View>
      )}

      {lead.st === 'opp' && lead.can?.edit !== false && (
        <View style={styles.action}>
          <Button
            variant="outline"
            icon="document-text"
            title={rules.some(rule => rule[1]) ? 'Open opportunity record' : 'Add opportunity details'}
            onPress={() => setRecordOpen(true)}
          />
        </View>
      )}
      {lead.st === 'opp' && (
        <OpportunityRecordSheet
          visible={recordOpen}
          lead={lead}
          onClose={() => setRecordOpen(false)}
          onSave={(patch, move, met) => {
            setRecordOpen(false);
            // One save: the record, and the move when asked (the server checks the same nine rules).
            update(
              move && next ? {...patch, st: next[0]} : patch,
              `Opportunity record updated · ${met} of ${rules.length} rules met`,
            );
            if (!move) {
              toast('Opportunity saved');
            }
          }}
        />
      )}

      {/* Stages a sales person moves themselves. Client Setup is finished by management. */}
      {lead.st !== 'cli' && lead.st !== 'ver' && lead.st !== 'pen' && (lead.st !== 'set' || canSetup) && (
        <View style={styles.action}>
          <Button title={next ? `Move to ${next[1]} →` : 'Done'} disabled={!ready || !next} onPress={moveNext} />
        </View>
      )}
      {lead.st === 'set' && !canSetup && (
        <AdminNote text="Pending with management. They load the rate list, set up billing and move the account to First Sample." />
      )}
      {lead.st === 'ver' && signedOff && canSendContract && (
        <View style={styles.action}>
          {!lead.em && (
            <AppText sm color={colors.warn} style={styles.center}>
              This lead has no email. Add the client’s email in the profile first: the signing link is sent to it.
            </AppText>
          )}
          <Button title="Send to client for signature →" loading={sendingContract} onPress={() => contractStep('send')} />
          <AppText sm muted style={styles.center}>
            The contract is emailed to the client. The lead moves to Client Approval once the mail has gone out.
          </AppText>
          {!!contractError && (
            <AppText sm color={colors.bad} style={styles.center}>
              {contractError}
            </AppText>
          )}
        </View>
      )}
      {lead.st === 'ver' && signedOff && !canSendContract && (
        <AdminNote text="Verified. Management emails the contract to the client for signature." />
      )}
      {lead.st === 'pen' && !canTdplSign && (
        <AdminNote text="Pending TDPL approval. TDPL’s authorised signatory signs from an emailed link; the client code is then created and the account moves to Client Setup." />
      )}
      {lead.st === 'pen' && canTdplSign && !!(lead.ck && lead.ck.ts) && (
        <View style={styles.action}>
          <Button
            title="Move to Client Setup →"
            onPress={() => update({st: 'set'}, 'Moved to Client Setup')}
          />
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  oppBar: {height: vs(8), borderRadius: ms(4), backgroundColor: colors.line, overflow: 'hidden', marginVertical: vs(6)},
  oppBarFill: {height: '100%', backgroundColor: colors.green},
  demoBtn: {marginTop: vs(8)},
  flex: {flex: 1},
  center: {textAlign: 'center'},
  label: {marginBottom: vs(6)},
  halfRow: {flexDirection: 'row', gap: ms(8), marginBottom: vs(8)},
  half: {
    flex: 1,
    height: vs(44),
    borderRadius: ms(12),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.white,
    borderWidth: 1.5,
    borderColor: colors.fieldBorder,
  },
  optionOn: {backgroundColor: colors.green, borderColor: colors.green},
  chip: {
    paddingHorizontal: s(12),
    borderRadius: ms(12),
    justifyContent: 'center',
    backgroundColor: colors.white,
    borderWidth: 1.5,
    borderColor: colors.fieldBorder,
  },
  signingChip: {height: vs(40)},
  verifierChip: {height: vs(38)},
  quote: {flexDirection: 'row', alignItems: 'center', gap: ms(10), paddingVertical: vs(6)},
  quoteAction: {flexDirection: 'row', gap: ms(8), marginVertical: vs(8)},
  creditRow: {flexDirection: 'row', gap: ms(8), alignItems: 'flex-end'},
  creditSave: {width: s(110), marginBottom: vs(14)},
  subhead: {marginTop: vs(6)},
  signingHead: {marginTop: vs(8)},
  signingRow: {flexDirection: 'row', flexWrap: 'wrap', gap: ms(8), marginTop: vs(6)},
  wrapRow: {flexDirection: 'row', flexWrap: 'wrap', gap: ms(8), marginBottom: vs(8)},
  verifyItem: {paddingVertical: vs(8), borderTopWidth: 1, borderColor: colors.line},
  verifyAnswers: {flexDirection: 'row', gap: ms(8), marginTop: vs(6)},
  verifyBtn: {
    paddingHorizontal: s(14),
    height: vs(36),
    borderRadius: ms(10),
    justifyContent: 'center',
    backgroundColor: colors.white,
    borderWidth: 1.5,
    borderColor: colors.fieldBorder,
  },
  locked: {opacity: 0.6},
  innerCard: {marginTop: vs(8)},
  issueNote: {marginVertical: vs(4)},
  spacer: {height: vs(8)},
  signOff: {marginTop: vs(10)},
  clientNote: {textAlign: 'center', marginVertical: vs(8)},
  btnRow: {flexDirection: 'row', gap: ms(8)},
  penIntro: {textAlign: 'center', marginBottom: vs(6)},
  penNote: {textAlign: 'center', marginVertical: vs(6)},
  setIntro: {marginBottom: vs(4)},
  rules: {marginTop: vs(6)},
  action: {marginTop: vs(8)},
});
