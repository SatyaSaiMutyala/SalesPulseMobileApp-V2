import React, {useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {AppText, Button, Card, Field, Icon, Pill, SectionHeader} from '../../components/ui';
import {useAppStore} from '../../store/AppStore';
import {colors, ms, s, vs} from '../../theme';
import {CheckRow, RuleRow} from './StageChecks';
import {
  CONTRACT_DOCS,
  PAYMENT_OPTIONS,
  SIGNING_AUTHORITIES,
  STAGE_CHECKS,
  TODAY,
  VERIFIERS,
  VERIFY_CHECKLIST,
  clientCodeValid,
  daysBetween,
  docAttached,
  docRequired,
  newClientCode,
  nextStage,
  readyToMove,
  stageRules,
  stageSince,
} from './pipelineHelpers';

type Props = {
  lead: any;
  /** Patches the lead; `logText` adds an activity-log entry dated today. */
  update: (patch: any, logText?: string) => void;
  toast: (text: string) => void;
};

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
  const {pricing} = useAppStore();
  const [creditLimit, setCreditLimit] = useState(String(lead.cl || 30000));
  const [firstSample, setFirstSample] = useState(lead.fs || '');
  const [firstSampleError, setFirstSampleError] = useState('');

  const rules = stageRules(lead);
  const ready = readyToMove(lead);
  const next = nextStage(lead.st);
  const verified = lead.vc || {};
  const issueCount = VERIFY_CHECKLIST.filter(([key]) => verified[key] === 2).length;
  const verifiedCount = VERIFY_CHECKLIST.filter(([key]) => verified[key] === 1).length;
  const signedOff = !!lead.vs;
  const quotes = pricing.filter((q: any) => q.cust.toLowerCase() === String(lead.n).toLowerCase());

  const moveNext = () => {
    if (!next) {
      return;
    }
    const patch: any = {st: next[0], since: TODAY, last: TODAY};
    // Leaving verification means the contract has just been sent to the client.
    if (lead.st === 'ver') {
      patch.sent = TODAY;
    }
    update(patch, 'Moved to ' + next[1]);
    toast('Moved to ' + next[1]);
  };

  const toggleCheck = (key: string) => update({ck: {...(lead.ck || {}), [key]: !(lead.ck && lead.ck[key])}});

  const saveFirstSample = () => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(firstSample)) {
      setFirstSampleError('Use YYYY-MM-DD');
    } else if (firstSample > TODAY) {
      setFirstSampleError('Date cannot be in the future');
    } else {
      setFirstSampleError('');
      update({fs: firstSample, ls: firstSample}, 'First sample received ' + firstSample);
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
                  onPress={() => update({pp: key, ca: '', qok: false})}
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
                  <View key={q.id} style={styles.quote}>
                    <AppText sm>
                      {q.id} · {q.lines} line(s) <Pill label={q.st} tone={q.st === 'Approved' ? 'ok' : 'warn'} />
                    </AppText>
                  </View>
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
                  title="Prepare a quote"
                  onPress={() => navigation.navigate('NewQuote', {cust: lead.n, lead: lead.id, owner: lead.o})}
                />
              </View>
              <CheckRow
                on={!!lead.qok}
                text="A quote is approved or accepted (price parked)"
                onToggle={() => update({qok: !lead.qok})}
              />
              <CheckRow
                on={lead.ca === 'Q'}
                text="Customer has agreed to the approved prices"
                onToggle={() => update({ca: lead.ca === 'Q' ? '' : 'Q'})}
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
              const on = lead.pay === key;
              return (
                <Pressable key={key} onPress={() => update({pay: key})} style={[styles.half, on && styles.optionOn]}>
                  <AppText bold color={on ? colors.white : colors.ink}>
                    {label}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
          {lead.pay === 'CR' && (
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
              {CONTRACT_DOCS.map(doc => {
                const required = docRequired(lead, doc);
                const attached = docAttached(lead, doc[0]);
                return (
                  <View key={doc[0]} style={styles.doc}>
                    <Icon
                      name={attached ? 'checkmark-circle' : required ? 'alert-circle' : 'ellipse-outline'}
                      color={attached ? colors.ok : required ? colors.gold : colors.mute}
                      size={22}
                    />
                    <View style={styles.flex}>
                      <AppText>{doc[1]}</AppText>
                      <AppText sm muted>
                        {required ? 'Required' : 'Optional'}
                        {attached ? ' · attached' : ''}
                      </AppText>
                    </View>
                    <Pressable
                      onPress={() =>
                        update({docs: {...(lead.docs || {}), [doc[0]]: attached ? undefined : {mark: 1}}})
                      }
                      hitSlop={8}>
                      <AppText sm bold color={colors.green}>
                        {attached ? 'Remove' : 'Attach'}
                      </AppText>
                    </Pressable>
                  </View>
                );
              })}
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
            <Pill label={'Payment: ' + (lead.pay ? PAYMENT_OPTIONS[lead.pay] : '—')} tone="neutral" />
            <Pill
              label={'Signing: ' + (SIGNING_AUTHORITIES.find(entry => entry[0] === lead.sa) || [0, '—'])[1]}
              tone="neutral"
            />
          </View>
          <AppText bold>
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
                      disabled={signedOff}
                      onPress={() => update({vc: {...verified, [key]: on ? 0 : answer}})}
                      style={[
                        styles.verifyBtn,
                        on && {backgroundColor: answer === 1 ? colors.okBg : colors.badBg, borderColor: tone},
                        signedOff && styles.locked,
                      ]}>
                      <AppText sm bold color={on ? tone : colors.ink}>
                        {answerLabel}
                      </AppText>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ))}
          {issueCount > 0 && !signedOff && (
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
                  update({st: 'con', vc: {}, vs: 0, since: TODAY}, 'Returned to sales: verification issues');
                  toast('Returned to sales');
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
              <Button
                small
                variant="outline"
                title="Withdraw sign-off"
                onPress={() => update({vs: 0, vby: '', vat: '', vdc: false})}
              />
            </Card>
          ) : (
            <View style={styles.signOff}>
              <AppText bold style={styles.label}>
                Checker sign-off
              </AppText>
              <View style={styles.wrapRow}>
                {/* The checker cannot be the person who prepared the contract. */}
                {VERIFIERS.filter(name => name !== lead.o).map(name => {
                  const on = lead.vby === name;
                  return (
                    <Pressable
                      key={name}
                      onPress={() => update({vby: name})}
                      style={[styles.chip, styles.verifierChip, on && styles.optionOn]}>
                      <AppText sm bold color={on ? colors.white : colors.ink}>
                        {name}
                      </AppText>
                    </Pressable>
                  );
                })}
              </View>
              <CheckRow
                on={!!lead.vdc}
                text="I have checked this contract and its uploads against protocol and confirm it is ready to send."
                onToggle={() => update({vdc: !lead.vdc})}
              />
              <Button
                title="Sign off"
                disabled={!(verifiedCount === VERIFY_CHECKLIST.length && lead.vby && lead.vdc)}
                onPress={() => update({vs: 1, vat: TODAY}, 'Verified and signed off by ' + lead.vby)}
              />
            </View>
          )}
        </>
      )}

      {lead.st === 'cli' && (
        <>
          <AppText style={styles.center}>
            Emailed to <AppText bold>{lead.em || 'the client'}</AppText> on{' '}
            <AppText bold>{lead.sent || stageSince(lead)}</AppText> for e-signature. Waiting{' '}
            <AppText bold>{lead.sent ? daysBetween(TODAY, lead.sent) : 0} day(s)</AppText>.
          </AppText>
          <AppText sm muted style={styles.clientNote}>
            Nothing for sales to tick here. When the client signs, this contract moves to TDPL Approval on its own.
          </AppText>
          <View style={styles.btnRow}>
            <Button small variant="outline" title="Resend link" onPress={() => toast('Signing link resent')} />
            <Button
              small
              variant="gold"
              title="Demo: client signs"
              onPress={() =>
                update({st: 'pen', cs: TODAY, since: TODAY, last: TODAY}, 'Client e-signed. Moved to TDPL Approval')
              }
            />
          </View>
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
                Both items fill in by themselves when TDPL signs.
              </AppText>
              <Button
                small
                variant="outline"
                title="Demo only: sign as TDPL authorised signatory"
                onPress={() =>
                  update(
                    {ck: {ts: 1, em: 1}, tsd: TODAY, code: lead.code || newClientCode(lead)},
                    'TDPL signed. Client code created',
                  )
                }
              />
            </>
          )}
        </>
      )}

      {lead.st === 'set' && (
        <>
          <AppText sm muted style={styles.setIntro}>
            Complete these first:
          </AppText>
          {STAGE_CHECKS.set.map(([key, label]) => (
            <CheckRow key={key} on={!!(lead.ck && lead.ck[key])} text={label} onToggle={() => toggleCheck(key)} />
          ))}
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
          <Field
            label="First sample received on"
            value={firstSample}
            onChangeText={setFirstSample}
            error={firstSampleError}
            hint="YYYY-MM-DD"
          />
          <Button small title="Save date" onPress={saveFirstSample} />
        </>
      )}

      {['leads', 'opp', 'neg', 'con', 'set', 'smp'].includes(lead.st) && (
        <View style={styles.rules}>
          <AppText sm bold>
            Rules to move
          </AppText>
          {rules.map(([label, ok], i) => (
            <RuleRow key={i} ok={ok} text={label} />
          ))}
        </View>
      )}

      {lead.st !== 'cli' && lead.st !== 'ver' && lead.st !== 'pen' && (
        <View style={styles.action}>
          <Button title={next ? `Move to ${next[1]} →` : 'Done'} disabled={!ready || !next} onPress={moveNext} />
        </View>
      )}
      {lead.st === 'ver' && signedOff && (
        <View style={styles.action}>
          <Button title="Send to client for signature →" onPress={moveNext} />
        </View>
      )}
      {lead.st === 'pen' && !!(lead.ck && lead.ck.ts) && (
        <View style={styles.action}>
          <Button
            title="Move to Client Setup →"
            onPress={() => update({st: 'set', since: TODAY, last: TODAY}, 'Moved to Client Setup')}
          />
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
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
  quote: {paddingVertical: vs(4)},
  quoteAction: {flexDirection: 'row', gap: ms(8), marginVertical: vs(8)},
  creditRow: {flexDirection: 'row', gap: ms(8), alignItems: 'flex-end'},
  creditSave: {width: s(110), marginBottom: vs(14)},
  subhead: {marginTop: vs(6)},
  doc: {flexDirection: 'row', alignItems: 'center', gap: ms(8), paddingVertical: vs(7)},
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
