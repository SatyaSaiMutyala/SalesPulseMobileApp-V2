import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import {AppText, Button, Card, Icon, Screen} from '../../components/ui';
import {GUTTER, colors, fs, ms, s, vs} from '../../theme';
import { FormOrderStep } from './FormOrderStep';
import { FormParametersStep } from './FormParametersStep';
import { FormWhatStep } from './FormWhatStep';
import {
  BAND_COLORS,
  FORM_STEPS,
  bandOf,
  clone,
  missingOf,
  scoreOf,
} from './helpers';
import { CheckRow, Gauge, ScoreBars } from './parts';

type Props = {
  /** The draft being raised or edited. */
  request: any;
  setRequest: (request: any) => void;
  step: number;
  setStep: (step: number) => void;
  /** Saves the draft on the server; with `submit`, also sends it for review. Resolves true when done. */
  save: (request: any, submit?: boolean) => Promise<boolean>;
  /** The server is saving. */
  saving?: boolean;
  onSubmitted: () => void;
};

/** Four-step form for raising (or editing) a new-test request. */
export function RequestForm({
  request,
  setRequest,
  step,
  setStep,
  save,
  saving,
  onSubmitted,
}: Props) {
  const missing = missingOf(request);
  const blockers = missing.filter(item => item.h);
  const score = scoreOf(request);
  const band = bandOf(request);

  const setValue = (path: string, value: any) => {
    const next = clone(request);
    const keys = path.split('.');
    let node = next;
    for (let i = 0; i < keys.length - 1; i++) {
      node = node[keys[i]];
    }
    node[keys[keys.length - 1]] = value;
    // The request-level processing choice is the default for every parameter.
    if (path === 'proc') {
      next.params.forEach((param: any) => (param.proc = value));
    }
    setRequest(next);
  };

  const mutate = (change: (draft: any) => void) => {
    const next = clone(request);
    change(next);
    setRequest(next);
  };

  // Closing keeps the draft only if something worth keeping was entered.
  const saveAndClose = () => {
    if (saving) {
      return;
    }
    if (
      request.name.trim() ||
      request.purpose.trim() ||
      request.doctors.some((doctor: any) => doctor.name.trim())
    ) {
      // The form stays open if the server refuses, so nothing typed is lost.
      save({ ...request, name: request.name.trim() }).then(saved => saved && setRequest(null));
      return;
    }
    setRequest(null);
  };

  const submit = () => {
    if (blockers.length || saving) {
      return;
    }
    save({ ...request, name: request.name.trim() }, true).then(saved => {
      if (saved) {
        setRequest(null);
        onSubmitted();
      }
    });
  };

  const stepProps = { request, setValue, mutate };

  return (
    <Screen ownScroller
      title={request.edit ? 'Edit request' : 'Raise a request'}
      subtitle={`${request.id} · ${request.params.length} parameter${
        request.params.length > 1 ? 's' : ''
      } · ${request.branch}`}
      back
      onBack={saveAndClose}
      scroll={false}
    >
      <ScrollView automaticallyAdjustKeyboardInsets bounces={false} overScrollMode="never"
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.steps}>
          {FORM_STEPS.map((label, index) => {
            const open = missing.filter(item => item.s === index + 1).length;
            const current = step === index + 1;
            return (
              <Pressable
                key={label}
                onPress={() => setStep(index + 1)}
                style={[
                  styles.step,
                  {
                    backgroundColor: current ? colors.goldSoft : colors.white,
                    borderColor: current ? colors.gold : colors.line,
                  },
                ]}
              >
                <View style={styles.stepTop}>
                  <View
                    style={[
                      styles.stepDot,
                      {
                        backgroundColor: open
                          ? colors.neutralPill
                          : colors.okBg,
                      },
                    ]}
                  >
                    <AppText
                      sm
                      bold
                      color={open ? colors.ink : colors.ok}
                      style={styles.stepDotText}
                    >
                      {open ? index + 1 : '✓'}
                    </AppText>
                  </View>
                  {open > 0 && (
                    <View style={styles.stepBadge}>
                      <AppText
                        sm
                        bold
                        color={colors.bad}
                        style={styles.stepBadgeText}
                      >
                        {open}
                      </AppText>
                    </View>
                  )}
                </View>
                <AppText sm bold style={styles.stepLabel}>
                  {label}
                </AppText>
              </Pressable>
            );
          })}
        </View>

        <Card style={styles.card}>
          <View style={styles.scoreHead}>
            <Gauge pts={score.pts} av={50} tone={band[1]} size={76} />
            <View style={styles.flex}>
              <AppText bold color={BAND_COLORS[band[1]]}>
                {band[0]}
              </AppText>
              <AppText sm muted>
                {score.pts} of 50 available at Draft. The rest is scored by the
                other desks.
              </AppText>
            </View>
          </View>
          <ScoreBars request={request} />
        </Card>

        {step === 1 && <FormWhatStep {...stepProps} />}
        {step === 2 && <FormParametersStep {...stepProps} />}
        {step === 3 && <FormOrderStep {...stepProps} />}
        {step === 4 && (
          <>
            <AppText bold lg>
              Declare and submit
            </AppText>
            <AppText sm muted style={styles.mb8}>
              Two declarations, then it routes to the Commercial desk.
            </AppText>
            <CheckRow
              on={!!request.d1}
              title={`I, ${request.by}, declare the doctors, their order counts and the attach rates stated here are accurate to the best of my knowledge.`}
              sub="The volume of record is the sum of what you named. Figures that do not materialise are reviewed against this declaration at the first quarterly menu review."
              onToggle={() => setValue('d1', request.d1 ? 0 : 1)}
            />
            <CheckRow
              on={!!request.d2}
              title={`I, ${request.by}, have no personal or financial interest in this being approved.`}
              sub="Includes any arrangement with a supplier, referral lab or the requesting doctor."
              onToggle={() => setValue('d2', request.d2 ? 0 : 1)}
            />
            <Card tint={blockers.length ? 1 : 0} style={styles.readyCard}>
              <AppText sm>
                {blockers.length
                  ? `${blockers.length} thing${
                      blockers.length > 1 ? 's' : ''
                    } to fix before you can submit. They are listed below; tap one to jump to it.`
                  : 'Ready to submit. On submission it routes to the Commercial desk (CGO). Steps 1–3 are yours and are scored out of 50; the other desks score the rest.'}
              </AppText>
            </Card>
          </>
        )}

        <Card style={styles.card}>
          <AppText bold>What is still missing · {missing.length}</AppText>
          {missing.length ? (
            missing.map((item, index) => (
              <Pressable
                key={index}
                onPress={() => setStep(item.s)}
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
              </Pressable>
            ))
          ) : (
            <AppText sm color={colors.ok}>
              ✓ Nothing missing
            </AppText>
          )}
          <AppText sm muted style={styles.legend}>
            Red dot: blocks submitting. Amber: lowers the score but does not
            block. The scoring weights here are illustrative; the live rules
            were not visible.
          </AppText>
        </Card>

        <AppText sm muted style={styles.mb8}>
          Saves as a draft when you close.
        </AppText>
        <View style={styles.actions}>
          <Button
            variant="outline"
            title="Save and close"
            onPress={saveAndClose}
          />
          {step > 1 && (
            <Button
              variant="outline"
              title="← Back"
              onPress={() => setStep(step - 1)}
            />
          )}
        </View>
        {step < 4 ? (
          <Button
            title={`Next: ${FORM_STEPS[step]} →`}
            onPress={() => setStep(step + 1)}
          />
        ) : (
          <Button
            variant="gold"
            title="Submit request"
            loading={saving}
            disabled={blockers.length > 0}
            onPress={submit}
          />
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: {paddingTop: ms(16), paddingHorizontal: s(GUTTER), paddingBottom: vs(24)},
  steps: { flexDirection: 'row', gap: ms(6), marginBottom: vs(10) },
  step: {
    flex: 1,
    minHeight: vs(58),
    padding: ms(6),
    borderRadius: ms(10),
    borderWidth: 1.5,
  },
  stepTop: { flexDirection: 'row', alignItems: 'center', gap: ms(4) },
  stepDot: {
    width: s(20),
    height: s(20),
    borderRadius: 99,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepDotText: { fontSize: fs(11) },
  stepBadge: {
    minWidth: s(18),
    height: s(18),
    borderRadius: 99,
    paddingHorizontal: s(4),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.badBg,
  },
  stepBadgeText: { fontSize: fs(10) },
  stepLabel: { fontSize: fs(11), marginTop: vs(3) },
  card: { padding: ms(12) },
  scoreHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ms(12),
    marginBottom: vs(8),
  },
  mb8: { marginBottom: vs(8) },
  readyCard: { padding: ms(10) },
  missingRow: { flexDirection: 'row', gap: ms(8), paddingVertical: vs(5) },
  legend: { marginTop: vs(6) },
  actions: { flexDirection: 'row', gap: ms(8), marginBottom: vs(8) },
});
