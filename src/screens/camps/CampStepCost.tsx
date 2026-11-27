import React from 'react';
import {Pressable, StyleSheet, TextInput, View} from 'react-native';
import {AppText, Icon} from '../../components/ui';
import {INR, LABS, MATS, PERMS} from '../../services/camps';
import {colors, fonts, fs, ms, s, vs} from '../../theme';
import {ActionButton, FigureStrip} from './CampParts';
import {FormChoice, FormField, StepLabel, WizardStepProps} from './CampWizardBits';
import {clone, digitsOnly, str} from './campHelpers';

type Props = WizardStepProps & {
  /** Whether the materials list is open */
  listOpen: boolean;
  setListOpen: (open: boolean) => void;
};

/** Step 4: team and costs, permissions in hand and the materials the camp needs. */
export function CampStepCost(props: Props) {
  const {form, errors, setForm, setErrors, setField, fin, listOpen, setListOpen} = props;
  const available = MATS.filter(name => !form.mats.some((material: any) => material.n === name));

  return (
    <>
      <FormField wizard={props} name="staff" label="Team at the camp" numeric hint="Phlebotomists and helpers" />
      <FormField
        wizard={props}
        name="rate"
        label="Cost per person per day ₹"
        numeric
        hint="Sample rate, change as needed"
      />
      <FormField
        wizard={props}
        name="cons"
        label="Consumables per sample ₹"
        numeric
        hint="Sample rate, change as needed"
      />
      <FormField wizard={props} name="trans" label="Transport ₹" numeric />
      <FormField wizard={props} name="coll" label="Banners and material ₹" numeric />
      <FormField wizard={props} name="fee" label="Venue fee and permits ₹" numeric />
      <FormField wizard={props} name="oth" label="Other cost ₹" numeric />
      <FormChoice wizard={props} name="lab" label="Samples will be processed at" options={LABS} />

      <StepLabel text="Permissions in hand" />
      {PERMS.map(permission => {
        const on = form.perms.includes(permission);
        return (
          <Pressable
            key={permission}
            onPress={() =>
              setField(
                'perms',
                on ? form.perms.filter((held: string) => held !== permission) : form.perms.concat(permission),
              )
            }
            style={styles.perm}>
            <Icon name={on ? 'checkbox' : 'square-outline'} color={on ? colors.green : colors.mute} size={24} />
            <AppText sm bold>
              {permission}
            </AppText>
          </Pressable>
        );
      })}

      <StepLabel text="Materials required" />
      {form.mats.length ? (
        form.mats.map((material: any, index: number) => (
          <View key={material.n} style={[styles.material, {borderTopWidth: index ? 1 : 0}]}>
            <AppText sm bold style={styles.flex}>
              {material.n}
            </AppText>
            <TextInput
              value={str(material.q)}
              onChangeText={text => {
                const next = clone(form);
                const digits = digitsOnly(text);
                next.mats[index].q = digits === '' ? '' : +digits;
                setForm(next);
                if (errors.mats) {
                  setErrors({...errors, mats: ''});
                }
              }}
              keyboardType="numeric"
              accessibilityLabel={'Quantity of ' + material.n}
              placeholder="Qty"
              style={styles.qty}
            />
            <Pressable
              onPress={() => {
                const next = clone(form);
                next.mats.splice(index, 1);
                setForm(next);
              }}
              accessibilityLabel={'Remove ' + material.n}>
              <AppText sm bold color={colors.bad}>
                Remove
              </AppText>
            </Pressable>
          </View>
        ))
      ) : (
        <AppText sm muted style={styles.materialsHint}>
          Add what the camp needs. List every material the camp needs now. After approval the Auditor checks it
          against stock, Procurement buys what is missing, and Material Management packs it.
        </AppText>
      )}
      {!!errors.mats && (
        <AppText sm bold color={colors.bad} style={styles.materialsError}>
          {errors.mats}
        </AppText>
      )}
      <View style={styles.gap} />
      <ActionButton title={listOpen ? 'Close the list' : '+ Add a material'} onPress={() => setListOpen(!listOpen)} />
      {listOpen && (
        <View style={styles.list}>
          {available.map((name, index) => (
            <Pressable
              key={name}
              onPress={() => {
                const next = clone(form);
                next.mats.push({n: name, q: ''});
                setForm(next);
                setListOpen(false);
                setErrors({...errors, mats: ''});
              }}
              style={[styles.listRow, {borderTopWidth: index ? 1 : 0}]}>
              <AppText sm>{name}</AppText>
            </Pressable>
          ))}
        </View>
      )}
      <FigureStrip
        rows={[
          ['Team cost', INR(fin.stf)],
          ['Consumables', INR(fin.con)],
          ['Total cost', INR(fin.cost)],
          ['Net after cost', INR(fin.net), fin.net < 0 ? 'neg' : 'pos'],
        ]}
      />
    </>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  perm: {flexDirection: 'row', gap: ms(10), alignItems: 'center', paddingVertical: vs(7)},
  material: {
    flexDirection: 'row',
    gap: ms(10),
    alignItems: 'center',
    paddingVertical: vs(6),
    borderColor: colors.line,
  },
  qty: {
    width: s(80),
    height: vs(44),
    borderWidth: 1.5,
    borderColor: colors.fieldBorder,
    borderRadius: ms(10),
    backgroundColor: colors.white,
    textAlign: 'center',
    fontFamily: fonts.regular,
    fontSize: fs(16),
    color: colors.ink,
    paddingVertical: 0,
  },
  materialsHint: {marginBottom: vs(8)},
  materialsError: {marginVertical: vs(8)},
  gap: {height: vs(8)},
  list: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: ms(12),
    overflow: 'hidden',
    backgroundColor: colors.white,
    marginTop: vs(8),
  },
  listRow: {padding: ms(11), borderColor: colors.line},
});
