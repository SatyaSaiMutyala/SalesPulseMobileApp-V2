import React, {useEffect, useState} from 'react';
import {ScrollView, StyleSheet, View} from 'react-native';
import {useNavigation, useRoute} from '@react-navigation/native';
import {AppText, Button, Screen, Skeleton, showSnack} from '../../components/ui';
import {isApiError} from '../../api/types';
import {
  useCampOptionsQuery,
  useCampQuery,
  useCreateCampMutation,
  useResubmitCampMutation,
} from '../../features/camps/campsApi';
import {applyCampOptions, blank, calc, check, STEPS} from '../../services/camps';
import {GUTTER, colors, fs, ms, s, vs} from '../../theme';
import {CampStepBasics, CampStepWhere} from './CampStepBasics';
import {CampStepCost} from './CampStepCost';
import {CampStepReview} from './CampStepReview';
import {CampStepTests} from './CampStepTests';
import {WizardStepProps} from './CampWizardBits';
import {campView, clone} from './campHelpers';

/** The request's own fields: what the form sends (the workflow's fields stay on the server). */
const FORM_KEYS = Object.keys(blank());

/**
 * Five-step wizard that raises a camp request, or edits and resubmits one (`route.params.edit`
 * = camp id). The choices come from the server, and so does the final check: the phone checks
 * each step as it goes, and the server checks everything again and prices the request.
 */
export function CampNewScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const editId: string | undefined = route.params && route.params.edit;

  const {data: options} = useCampOptionsQuery();
  const {data: existing} = useCampQuery(editId || '', {skip: !editId});
  const [createCamp, {isLoading: creating}] = useCreateCampMutation();
  const [resubmitCamp, {isLoading: resubmitting}] = useResubmitCampMutation();
  if (options) {
    applyCampOptions(options);
  }

  const [form, setForm] = useState<any>(() => blank());
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [testListOpen, setTestListOpen] = useState(false);
  const [materialListOpen, setMaterialListOpen] = useState(false);

  // Editing: the form starts as the request the server has.
  const [loadedId, setLoadedId] = useState('');
  useEffect(() => {
    if (editId && existing && existing.id === editId && loadedId !== editId) {
      const start: any = blank();
      FORM_KEYS.forEach(key => {
        if (existing[key] !== undefined && existing[key] !== null) {
          start[key] = clone(existing[key]);
        }
      });
      // The material ticks belong to the last round, not to the revised request.
      start.mats = (start.mats || []).map((material: any) => ({n: material.n, q: material.q}));
      start.note = '';
      setForm(start);
      setLoadedId(editId);
    }
  }, [editId, existing, loadedId]);

  const setField = (key: string, value: any) => {
    setForm((current: any) => ({...current, [key]: value}));
    if (errors[key]) {
      setErrors({...errors, [key]: ''});
    }
  };

  const wizard: WizardStepProps = {form, errors, setForm, setErrors, setField, fin: calc(form)};
  // New requests start with the server's default rates.
  if (!editId && options && form.rate === 800 && options.defaults.rate !== 800) {
    form.rate = options.defaults.rate;
  }

  const next = () => {
    const found = check(form, step);
    if (Object.keys(found).length) {
      setErrors(found);
    } else {
      setErrors({});
      setStep(step + 1);
    }
  };

  const submit = () => {
    // Re-check every step; jump back to the first one with a problem.
    for (let index = 0; index < 4; index++) {
      const found = check(form, index);
      if (Object.keys(found).length) {
        found.sub = 'Some details are missing on this step. Please complete them.';
        setStep(index);
        setErrors(found);
        return;
      }
    }

    const body: Record<string, any> = {};
    FORM_KEYS.forEach(key => {
      body[key] = form[key];
    });
    const sending = editId ? resubmitCamp({id: editId, form: body}) : createCamp(body);
    sending
      .unwrap()
      .then(result => {
        showSnack(result.message);
        campView.atab = 'trail';
        if (editId) {
          navigation.goBack();
        } else {
          navigation.replace('Camp', {id: result.data.id});
        }
      })
      .catch(reason => {
        // The server found something the phone did not: show it on its own step.
        if (isApiError(reason) && reason.errors) {
          const found: Record<string, string> = {};
          Object.entries(reason.errors).forEach(([key, messages]) => {
            if (key !== '_step') {
              found[key] = messages[0];
            }
          });
          found.sub = reason.message;
          const at = Number(reason.errors._step?.[0]);
          if (!Number.isNaN(at)) {
            setStep(at);
          }
          setErrors(found);
        }
      });
  };

  if (!options || (editId && loadedId !== editId)) {
    return (
      <Screen title={editId ? 'Edit and resubmit' : 'New camp request'} subtitle={editId} back sample={false} onBack={() => navigation.goBack()}>
        <Skeleton kind="detail" />
      </Screen>
    );
  }

  return (
    <Screen ownScroller
      title={STEPS[step]}
      subtitle={editId ? 'Edit and resubmit ' + editId : 'New camp request'}
      back
      onBack={() => navigation.goBack()}
      scroll={false}
      sample={false}>
      <ScrollView automaticallyAdjustKeyboardInsets bounces={false} overScrollMode="never" key={step} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.steps}>
          {STEPS.map((label, index) => (
            <View
              key={label}
              style={[
                styles.stepTile,
                {
                  backgroundColor: index === step ? colors.goldSoft : index < step ? '#EAF4EE' : colors.white,
                  borderColor: index === step ? colors.gold : index < step ? '#BFDCCB' : colors.line,
                },
              ]}>
              <AppText sm bold color={index < step ? colors.ok : colors.ink}>
                {index < step ? '✓' : index + 1}
              </AppText>
              <AppText sm bold style={styles.stepText}>
                {label}
              </AppText>
            </View>
          ))}
        </View>
        {!!errors.sub && (
          <AppText sm bold color={colors.bad} style={styles.stepError}>
            {errors.sub}
          </AppText>
        )}
        {step === 0 && <CampStepBasics {...wizard} />}
        {step === 1 && <CampStepWhere {...wizard} />}
        {step === 2 && <CampStepTests {...wizard} listOpen={testListOpen} setListOpen={setTestListOpen} />}
        {step === 3 && (
          <CampStepCost {...wizard} listOpen={materialListOpen} setListOpen={setMaterialListOpen} />
        )}
        {step === 4 && <CampStepReview {...wizard} />}
      </ScrollView>
      <View style={styles.bar}>
        <Button variant="outline" title="Cancel" onPress={() => navigation.goBack()} />
        {step > 0 && (
          <Button
            variant="outline"
            title="Back"
            onPress={() => {
              setErrors({});
              setStep(step - 1);
            }}
          />
        )}
        {step < 4 ? (
          <Button title="Next" onPress={next} />
        ) : (
          <Button variant="gold" title="Submit for approval" loading={creating || resubmitting} onPress={submit} />
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {paddingTop: ms(16), paddingHorizontal: s(GUTTER), paddingBottom: vs(24)},
  steps: {flexDirection: 'row', gap: ms(5), marginBottom: vs(14)},
  stepTile: {flex: 1, padding: ms(6), borderRadius: ms(10), borderWidth: 1.5},
  stepText: {fontSize: fs(10)},
  stepError: {marginBottom: vs(10)},
  bar: {
    flexDirection: 'row',
    gap: ms(8),
    padding: ms(12),
    borderTopWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
  },
});
