import React, {useState} from 'react';
import {ScrollView, StyleSheet, View} from 'react-native';
import {useNavigation, useRoute} from '@react-navigation/native';
import {AppText, Button, Screen, useToast} from '../../components/ui';
import {blank, calc, check, fmtN, ME, STEPS, T} from '../../services/camps';
import {useAppStore} from '../../store/AppStore';
import {colors, fs, ms, vs} from '../../theme';
import {CampStepBasics, CampStepWhere} from './CampStepBasics';
import {CampStepCost} from './CampStepCost';
import {CampStepReview} from './CampStepReview';
import {CampStepTests} from './CampStepTests';
import {WizardStepProps} from './CampWizardBits';
import {campView, clone} from './campHelpers';

/** Five-step wizard that raises a camp request, or edits and resubmits one (`route.params.edit` = camp id). */
export function CampNewScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const {camps, setCamps} = useAppStore();
  const {toast} = useToast();
  const editId: string | undefined = route.params && route.params.edit;

  const [form, setForm] = useState<any>(() => {
    const existing = editId && camps.find(camp => camp.id === editId);
    return existing ? clone(existing) : blank();
  });
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [testListOpen, setTestListOpen] = useState(false);
  const [materialListOpen, setMaterialListOpen] = useState(false);

  const setField = (key: string, value: any) => {
    setForm((current: any) => ({...current, [key]: value}));
    if (errors[key]) {
      setErrors({...errors, [key]: ''});
    }
  };

  const wizard: WizardStepProps = {form, errors, setForm, setErrors, setField, fin: calc(form)};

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

    if (editId) {
      setCamps(list =>
        list.map(camp => {
          if (camp.id !== editId) {
            return camp;
          }
          // A resubmission starts the approval again, as the next round.
          const revised = Object.assign(clone(camp), clone(form), {
            st: 'Pending',
            stage: 0,
            fs: null,
            rd: (camp.rd || 1) + 1,
          });
          T(
            revised,
            ME,
            'Revised and resubmitted (round ' + revised.rd + ')' + (form.note ? ': ' + form.note : ''),
          );
          return revised;
        }),
      );
      campView.role = 'sales';
      toast('Resubmitted ' + editId + ' for approval.');
      navigation.goBack();
      return;
    }

    const number = Math.max(0, ...camps.map(camp => +camp.id.slice(3))) + 1;
    const id = 'CR-' + String(number).padStart(4, '0');
    const created = Object.assign(
      {
        id,
        by: ME,
        st: 'Pending',
        stage: 0,
        trail: [[fmtN(), ME, 'Raised the camp request' + (form.note ? ': ' + form.note : '')]],
        rd: 1,
        nt: [],
      },
      clone(form),
    );
    setCamps(list => [created, ...list]);
    campView.role = 'sales';
    campView.atab = 'trail';
    navigation.replace('Camp', {id});
  };

  return (
    <Screen
      title={STEPS[step]}
      subtitle={editId ? 'Edit and resubmit ' + editId : 'New camp request'}
      back
      onBack={() => navigation.goBack()}
      scroll={false}
      sample={false}>
      <ScrollView key={step} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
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
          <Button variant="gold" title="Submit for approval" onPress={submit} />
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {padding: ms(16), paddingBottom: vs(24)},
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
