import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {AppText, DateField, Field, Icon} from '../../components/ui';
import {todayISO} from '../../utils/dates';
import {ORGT, PURP, STATES, TYPES} from '../../services/camps';
import {colors, ms, vs} from '../../theme';
import {FormChoice, FormField, StepLabel, WizardStepProps} from './CampWizardBits';
import {digitsOnly, str} from './campHelpers';

/** Step 1: camp type, the camp itself and the organiser. */
export function CampStepBasics(wizard: WizardStepProps) {
  const {form, errors, setForm, setErrors, setField} = wizard;
  // A camp is asked for ahead of time: the first day is tomorrow at the earliest.
  const now = todayISO();
  const next = new Date(Date.UTC(+now.slice(0, 4), +now.slice(5, 7) - 1, +now.slice(8, 10) + 1));
  const tomorrow = next.toISOString().slice(0, 10);
  return (
    <>
      <StepLabel text="What kind of camp is it?" />
      {TYPES.map((type: any[]) => {
        const on = form.type === type[0];
        return (
          <Pressable
            key={type[0]}
            onPress={() => {
              const next = {...form, type: type[0]};
              // A free camp prices every test at ₹0.
              if (type[0] === 'free') {
                next.lines = form.lines.map((line: any) => ({...line, cp: 0}));
              }
              setForm(next);
              setErrors({...errors, type: ''});
            }}
            style={[
              styles.type,
              {
                borderColor: on ? colors.green : errors.type ? colors.bad : colors.line,
                backgroundColor: on ? '#EAF4EE' : colors.white,
              },
            ]}>
            <Icon
              name={on ? 'radio-button-on' : 'radio-button-off'}
              color={on ? colors.green : colors.mute}
              size={22}
            />
            <View style={styles.flex}>
              <AppText bold>{type[1]}</AppText>
              <AppText sm muted>
                {type[2]}
              </AppText>
            </View>
          </Pressable>
        );
      })}
      {!!errors.type && (
        <AppText sm bold color={colors.bad} style={styles.typeError}>
          {errors.type}
        </AppText>
      )}
      <StepLabel text="The camp" />
      <FormField wizard={wizard} name="title" label="Camp title" placeholder="e.g. Free thyroid screening" />
      <FormChoice wizard={wizard} name="purpose" label="Purpose" options={PURP} />
      <FormField wizard={wizard} name="time" label="Timing" placeholder="e.g. 8:00 am to 12:00 pm" />
      <DateField
        label="First day"
        value={str(form.d1)}
        min={tomorrow}
        onChange={date => setField('d1', date)}
        error={errors.d1 || undefined}
        hint="Any day after today"
      />
      <DateField
        label="Last day"
        value={str(form.d2)}
        min={str(form.d1) || tomorrow}
        onChange={date => setField('d2', date)}
        error={errors.d2 || undefined}
      />
      <StepLabel text="Organiser" />
      <FormField wizard={wizard} name="org" label="Organiser name" placeholder="Company, society, club or doctor" />
      <FormChoice wizard={wizard} name="orgt" label="Organiser type" options={ORGT} />
      <FormField wizard={wizard} name="contact" label="Contact person" />
      <Field
        label="Mobile number"
        value={str(form.phone)}
        onChangeText={text => setField('phone', digitsOnly(text).slice(0, 10))}
        keyboardType="phone-pad"
        placeholder="10 digits"
        error={errors.phone || undefined}
      />
    </>
  );
}

/** Step 2: where the camp is and how much business it could bring. */
export function CampStepWhere(wizard: WizardStepProps) {
  return (
    <>
      <StepLabel text="Where" />
      <FormChoice wizard={wizard} name="state" label="State" options={STATES} />
      <FormField wizard={wizard} name="area" label="Area / locality" placeholder="e.g. Kukatpally" />
      <FormField wizard={wizard} name="venue" label="Venue name" />
      <FormField wizard={wizard} name="addr" label="Venue address" />
      <StepLabel text="Potential" />
      <FormField
        wizard={wizard}
        name="catch"
        label="People living or working nearby"
        numeric
        hint="Rough catchment around the venue"
      />
      <FormField wizard={wizard} name="footfall" label="Expected footfall" numeric hint="People expected to attend" />
      <FormField
        wizard={wizard}
        name="samples"
        label="Expected samples collected"
        numeric
        hint="Cannot be more than the footfall"
      />
      <FormField
        wizard={wizard}
        name="conv"
        label="Expected to convert to follow-up business %"
        numeric
        hint="Share of attendees who will book tests later"
      />
      <FormField wizard={wizard} name="fav" label="Average follow-up bill ₹" numeric />
      <FormChoice wizard={wizard} name="comp" label="Competition nearby" options={['None', 'Low', 'Medium', 'High']} />
      <FormChoice
        wizard={wizard}
        name="past"
        label="Has a camp been held at this venue before?"
        options={['Yes', 'No']}
      />
      {wizard.form.past === 'Yes' && (
        <FormField wizard={wizard} name="pastn" label="What happened last time" multiline />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  type: {
    flexDirection: 'row',
    gap: ms(10),
    padding: ms(12),
    borderRadius: ms(14),
    borderWidth: 1.5,
    marginBottom: vs(8),
  },
  typeError: {marginBottom: vs(8)},
});
