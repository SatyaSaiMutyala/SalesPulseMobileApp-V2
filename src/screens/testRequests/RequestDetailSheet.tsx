import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import {
  AppText,
  Button,
  Card,
  Field,
  Icon,
  Pill,
  Sheet,
} from '../../components/ui';
import { colors, fs, ms, s, vs } from '../../theme';
import { DetailSections } from './DetailSections';
import {
  BAND_COLORS,
  Decision,
  STAGES,
  STAGE_SCORES,
  bandOf,
  canAct,
  missingOf,
  ordersPerMonth,
  scoreOf,
  stageNo,
} from './helpers';
import { Gauge, ScoreBars, StatusPill } from './parts';

type Props = {
  /** The open request, or null when the sheet is closed. */
  request: any | null;
  desk: any;
  onClose: () => void;
  note: string;
  setNote: (note: string) => void;
  scoreText: string;
  setScoreText: (score: string) => void;
  error: string;
  onDecide: (decision: Decision) => void;
  onDeleteDraft: () => void;
  /** Open the draft in the form at the given step. */
  onEdit: (step: number) => void;
  onSubmit: () => void;
};

/** Request detail: stage strip, the desk's decision (when it is theirs), score and the request itself. */
export function RequestDetailSheet({
  request,
  desk,
  onClose,
  note,
  setNote,
  scoreText,
  setScoreText,
  error,
  onDecide,
  onDeleteDraft,
  onEdit,
  onSubmit,
}: Props) {
  const score = request && scoreOf(request);
  const band = request && bandOf(request);
  const mine = !!request && canAct(request, desk);
  // The CMD deciding at a stage that belongs to another desk.
  const overriding =
    !!request && mine && request.stage >= 1 && request.stage !== desk.st;
  const missing = request ? missingOf(request) : [];
  const scoring = request ? STAGE_SCORES[request.stage] : undefined;

  const footer =
    request &&
    (mine && request.stage === 0 ? (
      <>
        <Button variant="danger" title="Delete draft" onPress={onDeleteDraft} />
        <Button variant="outline" title="Edit" onPress={() => onEdit(1)} />
        <Button
          variant="gold"
          title="Submit request"
          disabled={missing.some(item => item.h)}
          onPress={onSubmit}
        />
      </>
    ) : (
      <Button variant="outline" title="Close" onPress={onClose} />
    ));

  return (
    <Sheet
      visible={!!request}
      onClose={onClose}
      title={request ? request.name || 'Unnamed request' : ''}
      footer={footer}
    >
      {request && score && band && (
        <>
          <View style={styles.pills}>
            <StatusPill request={request} />
            <Pill label={request.id} tone="neutral" />
            {!!request.sample && <Pill label="SAMPLE" tone="warn" />}
          </View>
          <AppText sm muted>
            {request.branch}
          </AppText>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.strip}
            contentContainerStyle={styles.stripContent}
          >
            {STAGES.map((stage, index) => {
              const done =
                request.status === 'approved' || index < request.stage;
              const current =
                index === request.stage && request.status === 'live';
              const stopped =
                index === request.stage &&
                request.status !== 'live' &&
                request.status !== 'approved';
              return (
                <View
                  key={index}
                  style={[
                    styles.stripItem,
                    {
                      backgroundColor: done
                        ? colors.okBg
                        : current
                        ? colors.goldSoft
                        : stopped
                        ? colors.badBg
                        : colors.neutralPill,
                    },
                  ]}
                >
                  <AppText sm muted style={styles.stripStage}>
                    STAGE {stageNo(index)}
                  </AppText>
                  <AppText sm bold>
                    {stage.n}
                  </AppText>
                </View>
              );
            })}
          </ScrollView>

          {mine && request.stage >= 1 ? (
            <Card tint={1}>
              <AppText bold>Your decision — {STAGES[request.stage].n}</AppText>
              <AppText sm style={styles.decisionSub}>
                {overriding
                  ? `This is with ${STAGES[request.stage].pn} (${
                      STAGES[request.stage].who
                    }). As CMD you can decide for them; it is recorded as a CMD decision.`
                  : 'This is with you. Read the request below, then decide.'}
              </AppText>
              {scoring && (
                <Field
                  label={`${scoring[1]} score (of ${scoring[2]})`}
                  value={scoreText}
                  onChangeText={setScoreText}
                  keyboardType="numeric"
                  hint={scoring[3]}
                />
              )}
              <Field
                label="Note"
                value={note}
                onChangeText={setNote}
                multiline
                placeholder="Required if you send it back, defer or reject."
              />
              {!!error && (
                <AppText color={colors.bad} style={styles.mb8}>
                  {error}
                </AppText>
              )}
              <Button
                title={
                  request.stage === 5
                    ? 'Approve — send to eDOS build'
                    : 'Approve → ' + STAGES[request.stage + 1].n
                }
                onPress={() => onDecide('ok')}
              />
              <View style={styles.gap8} />
              <Button
                variant="outline"
                title="Send back to requestor"
                onPress={() => onDecide('back')}
              />
              <View style={styles.gap8} />
              <View style={styles.buttonRow}>
                <Button
                  variant="outline"
                  title="Defer"
                  onPress={() => onDecide('def')}
                />
                <Button
                  variant="outline"
                  title="Reject"
                  onPress={() => onDecide('rej')}
                />
              </View>
            </Card>
          ) : (
            <Card>
              <AppText sm>
                {request.status === 'live' && request.stage >= 1
                  ? `With ${
                      STAGES[request.stage].pn || STAGES[request.stage].who
                    } (${STAGES[request.stage].who}) at Stage ${stageNo(
                      request.stage,
                    )}. Nothing here is yours to decide.`
                  : request.status !== 'live'
                  ? request.status === 'approved'
                    ? 'Approved and handed to the eDOS build.'
                    : request.status === 'rejected'
                    ? 'Rejected at ' +
                      STAGES[request.stage].n +
                      '. This request is closed.'
                    : 'Deferred. This request is parked.'
                  : mine
                  ? 'Your draft. Edit it, then submit.'
                  : `A draft by ${request.by}. Only the requestor can edit and submit it.`}
              </AppText>
            </Card>
          )}

          <Card style={styles.card12}>
            <View style={styles.scoreHead}>
              <Gauge pts={score.pts} av={score.av} tone={band[1]} size={76} />
              <View style={styles.flex}>
                <AppText bold color={BAND_COLORS[band[1]]}>
                  {band[0]}
                </AppText>
                <AppText sm muted>
                  {score.pts} of {score.av} scored so far
                  {score.av < 100 ? '. Later desks add the rest.' : '.'}
                </AppText>
              </View>
            </View>
            <ScoreBars request={request} />
            <AppText sm bold style={styles.mt6}>
              Viability ·{' '}
              {request.stage >= 3 && request.sc.eco != null
                ? 'Costed'
                : 'Not yet costed'}
            </AppText>
            <AppText sm muted>
              {ordersPerMonth(request)} test orders / month claimed.
              {request.stage >= 3 && request.sc.eco != null
                ? ' Finance has scored the economics.'
                : ' Finance loads the cost inputs at Economics; until then the meter shows claimed volume only.'}
            </AppText>
            <AppText sm muted style={styles.mt4}>
              Scoring weights are illustrative; the live rules were not visible.
            </AppText>
          </Card>

          {request.stage === 0 && request.status === 'live' && (
            <Card style={styles.card12}>
              <AppText bold>What is still missing · {missing.length}</AppText>
              {missing.length ? (
                missing.map((item, index) => (
                  <Pressable
                    key={index}
                    disabled={!mine}
                    onPress={() => onEdit(item.s)}
                    style={styles.missingRow}
                  >
                    <Icon
                      name="ellipse"
                      color={item.h ? colors.bad : colors.gold}
                      size={12}
                    />
                    <AppText sm style={styles.flex}>
                      {item.t}
                    </AppText>
                    {mine && <Icon name="chevron-forward" size={14} />}
                  </Pressable>
                ))
              ) : (
                <AppText sm color={colors.ok}>
                  ✓ Nothing missing
                </AppText>
              )}
            </Card>
          )}

          <DetailSections request={request} />

          {!!request.sample && (
            <AppText sm muted>
              Sample request: illustrative data.
            </AppText>
          )}
        </>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pills: {
    flexDirection: 'row',
    gap: ms(6),
    flexWrap: 'wrap',
    marginBottom: vs(6),
  },
  strip: { flexGrow: 0, marginVertical: vs(8) },
  stripContent: { gap: ms(4) },
  stripItem: {
    paddingHorizontal: s(8),
    paddingVertical: vs(5),
    borderRadius: ms(8),
  },
  stripStage: { fontSize: fs(10) },
  decisionSub: { marginVertical: vs(4) },
  mb8: { marginBottom: vs(8) },
  gap8: { height: vs(8) },
  buttonRow: { flexDirection: 'row', gap: ms(8) },
  card12: { padding: ms(12) },
  scoreHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ms(12),
    marginBottom: vs(8),
  },
  mt6: { marginTop: vs(6) },
  mt4: { marginTop: vs(4) },
  missingRow: { flexDirection: 'row', gap: ms(8), paddingVertical: vs(6) },
});
