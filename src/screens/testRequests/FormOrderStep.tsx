import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText, Button, Card, ChoiceChips, SelectField } from '../../components/ui';
import { ms, vs } from '../../theme';
import { EntryHead, PathField, StepProps } from './formBits';
import {
  COMPETITOR_SOURCES,
  ORDER_BASIS,
  WIN_ON,
  blankCompetitor,
  blankDoctor,
  ordersPerMonth,
} from './helpers';
import { CustomerAccountSheet, DoctorSheet } from './Lookups';
import { CheckRow } from './parts';

/** Step 3 — the prescribing doctors, and volume going to competitors. */
export function FormOrderStep({ request, setValue, mutate }: StepProps) {
  const bind = { request, setValue };
  /** The doctor card a contact or a customer account is being picked for. */
  const [doctorFor, setDoctorFor] = useState<number | null>(null);
  const [accountFor, setAccountFor] = useState<number | null>(null);
  return (
    <>
      <AppText bold lg>
        Who will order it
      </AppText>
      <AppText sm muted style={styles.intro}>
        The volume of this test is the sum of what the doctors you can name
        actually order. Two named prescribers beat forty claimed.
      </AppText>
      {!request.doctors.some((doctor: any) => doctor.name.trim()) && (
        <Card tint={3} style={styles.notice}>
          <AppText sm>
            <AppText sm bold>
              No named doctors, so the volume is nil.
            </AppText>{' '}
            Add at least one prescribing doctor below.
          </AppText>
        </Card>
      )}
      <View style={styles.totalRow}>
        <AppText bold>Prescribing doctors</AppText>
        <AppText bold>{ordersPerMonth(request)} orders / month</AppText>
      </View>
      {request.doctors.map((doctor: any, index: number) => (
        <Card key={index} tint={index % 2 ? 2 : undefined} style={styles.card}>
          <EntryHead
            title={doctor.name || 'Doctor ' + (index + 1)}
            onRemove={() => mutate(draft => draft.doctors.splice(index, 1))}
          />
          <View style={styles.lookup}>
            <Button small variant="outline" icon="search" title="Choose from your contacts" onPress={() => setDoctorFor(index)} />
          </View>
          <PathField
            {...bind}
            label="Doctor *"
            path={`doctors.${index}.name`}
            placeholder="Dr. full name"
          />
          <PathField
            {...bind}
            label="Specialty"
            path={`doctors.${index}.spec`}
          />
          <PathField
            {...bind}
            label="Hospital / clinic"
            path={`doctors.${index}.hosp`}
          />
          <PathField
            {...bind}
            label="Customer account"
            path={`doctors.${index}.cust`}
          />
          <View style={styles.lookupAfter}>
            <Button small variant="outline" icon="search" title="Choose from your pipeline" onPress={() => setAccountFor(index)} />
          </View>
          <PathField
            {...bind}
            label="Test orders / month"
            path={`doctors.${index}.orders`}
            numeric
          />
          <ChoiceChips
            label="Basis for that figure"
            value={doctor.basis}
            onChange={value => setValue(`doctors.${index}.basis`, value)}
            options={ORDER_BASIS}
          />
          <CheckRow
            on={!!doctor.pick}
            title="On our pick-up route"
            onToggle={() => setValue(`doctors.${index}.pick`, !doctor.pick)}
          />
          <CheckRow
            on={!!doctor.now}
            title="Ordering this elsewhere now"
            onToggle={() => setValue(`doctors.${index}.now`, !doctor.now)}
          />
        </Card>
      ))}
      <Button
        variant="outline"
        title="＋ Add a doctor"
        onPress={() => mutate(draft => draft.doctors.push(blankDoctor()))}
      />
      <AppText bold style={styles.competitorsTitle}>
        Volume known to go to competitors
      </AppText>
      <AppText sm muted style={styles.competitorsSub}>
        Optional — leave empty if we are not losing it anywhere
      </AppText>
      {request.comps.map((comp: any, index: number) => (
        <Card key={index} tint={index % 2 ? 2 : undefined} style={styles.card}>
          <EntryHead
            title={comp.lab || 'Competitor ' + (index + 1)}
            onRemove={() => mutate(draft => draft.comps.splice(index, 1))}
          />
          <PathField
            {...bind}
            label="Competitor laboratory"
            path={`comps.${index}.lab`}
          />
          <PathField
            {...bind}
            label="Orders lost / month"
            path={`comps.${index}.lost`}
            numeric
          />
          <PathField
            {...bind}
            label="Their price (₹)"
            path={`comps.${index}.price`}
            numeric
          />
          <ChoiceChips
            label="How do you know?"
            value={comp.how}
            onChange={value => setValue(`comps.${index}.how`, value)}
            options={COMPETITOR_SOURCES}
          />
          <PathField
            {...bind}
            label="Evidence"
            path={`comps.${index}.evid`}
            placeholder="What you saw or were told"
          />
        </Card>
      ))}
      <Button
        variant="outline"
        title="＋ Add a competitor"
        onPress={() => mutate(draft => draft.comps.push(blankCompetitor()))}
      />
      <View style={styles.spacer} />
      <SelectField
        label="We win this on"
        value={request.win}
        onChange={value => setValue('win', value)}
        options={WIN_ON}
        placeholder="Choose what we win on"
      />
      <DoctorSheet
        visible={doctorFor !== null}
        onClose={() => setDoctorFor(null)}
        onPick={contact =>
          mutate(draft => {
            const doctor = draft.doctors[doctorFor as number];
            if (!doctor) {
              return;
            }
            doctor.name = [contact.sal, contact.name].filter(Boolean).join(' ');
            // The contact's business is both where the doctor sits and, unless typed already, the account.
            doctor.hosp = contact.biz || doctor.hosp;
            if (!String(doctor.cust || '').trim()) {
              doctor.cust = contact.biz || '';
            }
            if (!String(doctor.spec || '').trim()) {
              doctor.spec = contact.des || '';
            }
          })
        }
      />
      <CustomerAccountSheet
        visible={accountFor !== null}
        onClose={() => setAccountFor(null)}
        onPick={customer =>
          mutate(draft => {
            const doctor = draft.doctors[accountFor as number];
            if (doctor) {
              doctor.cust = customer.name;
            }
          })
        }
      />
    </>
  );
}

const styles = StyleSheet.create({
  intro: { marginBottom: vs(8) },
  notice: { padding: ms(10) },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginVertical: vs(6),
  },
  card: { padding: ms(12) },
  lookup: { marginTop: vs(8), marginBottom: vs(10), alignItems: 'flex-start' },
  lookupAfter: { marginTop: vs(-4), marginBottom: vs(12), alignItems: 'flex-start' },
  competitorsTitle: { marginTop: vs(14) },
  competitorsSub: { marginBottom: vs(6) },
  spacer: { height: vs(12) },
});
