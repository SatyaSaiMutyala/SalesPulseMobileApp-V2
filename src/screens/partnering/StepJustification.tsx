import React from 'react';
import {Pressable, StyleSheet} from 'react-native';
import {AppText, Card, Field, Icon} from '../../components/ui';
import {FITQ, JB, n, RISKQ} from '../../services/partnering';
import {colors, ms, vs} from '../../theme';
import {clone, RequestForm} from './helpers';
import {StepTitle, SubHead} from './parts';

type QuestionnaireProps = {
  form: RequestForm;
  /** `fit` or `risk`: the request's array of chosen option indexes. */
  answersKey: 'fit' | 'risk';
  questions: [string, string[]][];
};

/** Scored questions: the option's index is the points it earns. */
function Questionnaire({form, answersKey, questions}: QuestionnaireProps) {
  const {request, readOnly, change} = form;
  return (
    <>
      {questions.map((question, index) => (
        <Card key={question[0]} style={styles.card}>
          <AppText bold sm style={styles.question}>
            {question[0]}
          </AppText>
          {question[1].map((option, points) => {
            const chosen = n(request[answersKey][index]) === points;
            return (
              <Pressable
                key={points}
                disabled={readOnly}
                onPress={() => {
                  const next = clone(request);
                  next[answersKey][index] = points;
                  change(next);
                }}
                style={styles.option}>
                <Icon
                  name={chosen ? 'radio-button-on' : 'radio-button-off'}
                  color={chosen ? colors.green : colors.mute}
                  size={20}
                />
                <AppText sm bold={chosen} style={styles.flex}>
                  {points} — {option}
                </AppText>
              </Pressable>
            );
          })}
        </Card>
      ))}
    </>
  );
}

/** Step 7 — the ten justification blocks, strategic fit and risk readiness. */
export default function StepJustification({form}: {form: RequestForm}) {
  const {request, readOnly, change} = form;
  return (
    <>
      <StepTitle num="07" title="Justification" sub="The ten blocks that carry the case" />
      <SubHead
        title="Justification"
        sub="Ten blocks, 220 characters minimum each. Numbers without these do not reach the CMD."
      />
      {JB.map((block, index) => {
        const length = request.just[index].trim().length;
        return (
          <Card key={index} style={styles.card}>
            <AppText bold>
              {String(index + 1).padStart(2, '0')} · {block[0]}
            </AppText>
            <AppText sm muted style={styles.prompt}>
              {block[1]}
            </AppText>
            <Field
              label=""
              value={request.just[index]}
              multiline
              placeholder="Answer the question above with specifics — names, dates, counts, sources."
              onChangeText={text => {
                if (readOnly) {
                  return;
                }
                const next = clone(request);
                next.just[index] = text;
                change(next);
              }}
            />
            <AppText sm bold color={length >= 220 ? colors.ok : colors.mute}>
              {length} / 220
            </AppText>
          </Card>
        );
      })}
      <SubHead title="Strategic fit" sub="Scored out of 20 and carried into the viability score." />
      <Questionnaire form={form} answersKey="fit" questions={FITQ} />
      <SubHead title="Risk & execution readiness" sub="Scored out of 15." />
      <Questionnaire form={form} answersKey="risk" questions={RISKQ} />
    </>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  card: {padding: ms(10)},
  question: {marginBottom: vs(4)},
  option: {flexDirection: 'row', gap: ms(8), alignItems: 'center', paddingVertical: vs(6)},
  prompt: {marginBottom: vs(6)},
});
