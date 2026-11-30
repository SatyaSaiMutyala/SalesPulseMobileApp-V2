import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {
  AppText,
  Button,
  Card,
  ChoiceChips,
  DateField,
  Field,
  SelectField,
  Icon,
  Sheet,
} from '../../components/ui';
import {colors, ms, vs} from '../../theme';
import {
  CAMP_MODES,
  CONTACT_DEPARTMENTS,
  DECISION_ROLES,
  INCUMBENTS,
  INDUSTRIES,
  LEAD_SOURCES,
  LEAD_STATUSES,
  PACKAGES,
  SALES_MANAGERS,
  SITE_STATUSES,
  STATES,
  STEPS,
  TIMELINES,
  toNumber,
} from './corpLeadUtils';

/** What is wrong, by field (the app's own checks, or the server's answer). */
export type CorpLeadErrors = Record<string, string | undefined>;

type Props = {
  /** The lead being added / edited; null hides the sheet. */
  draft: any | null;
  onChange: (draft: any) => void;
  /** Wizard step, 0–4. */
  step: number;
  errors: CorpLeadErrors;
  onBack: () => void;
  onNext: () => void;
  onSave: () => void;
  /** The save is on its way. */
  saving?: boolean;
  onClose: () => void;
};

function CheckRow({
  on,
  label,
  onPress,
}: {
  on: boolean;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={styles.checkRow}>
      <Icon
        name={on ? 'checkbox' : 'square-outline'}
        color={on ? colors.green : colors.mute}
        size={24}
      />
      <AppText style={styles.flex}>{label}</AppText>
    </Pressable>
  );
}

/** Five-step add / edit wizard: Company, Opportunity, Sites, Contacts, Qualify. */
export function CorpLeadSheet({
  draft,
  onChange,
  step,
  errors,
  onBack,
  onNext,
  onSave,
  saving,
  onClose,
}: Props) {
  const set = (patch: any) => onChange({...draft, ...patch});
  const setText = (key: string) => (text: string) => set({[key]: text});
  const setNumber = (key: string) => (text: string) =>
    set({[key]: toNumber(text)});
  const patchSite = (index: number, patch: any) =>
    set({
      sites: draft.sites.map((site: any, i: number) =>
        i === index ? {...site, ...patch} : site,
      ),
    });
  // Marking one contact primary clears the flag on all the others.
  const patchContact = (index: number, patch: any) =>
    set({
      contacts: draft.contacts.map((contact: any, i: number) =>
        i === index
          ? {...contact, ...patch}
          : patch.primary
          ? {...contact, primary: false}
          : contact,
      ),
    });

  return (
    <Sheet
      visible={!!draft}
      onClose={onClose}
      title={
        draft
          ? `${draft.id ? 'Edit' : 'New'} corporate lead · ${step + 1}/5 ${
              STEPS[step]
            }`
          : ''
      }
      footer={
        draft && (
          <>
            {step > 0 ? (
              <Button variant="outline" title="← Back" onPress={onBack} />
            ) : (
              <Button variant="outline" title="Cancel" onPress={onClose} />
            )}
            {step < 4 ? (
              <Button title="Next →" onPress={onNext} />
            ) : (
              <Button variant="gold" title="Save lead" loading={saving} onPress={onSave} />
            )}
          </>
        )
      }>
      {draft && step === 0 && (
        <>
          <Field
            label="Employer name *"
            value={draft.name}
            onChangeText={setText('name')}
            error={errors.name}
          />
          <ChoiceChips
            label="Industry"
            value={draft.ind}
            onChange={setText('ind')}
            options={INDUSTRIES}
          />
          <ChoiceChips
            label="Lead source"
            value={draft.src}
            onChange={setText('src')}
            options={LEAD_SOURCES}
          />
          <Field
            label="Website"
            value={draft.web}
            onChangeText={setText('web')}
            placeholder="acme.com"
          />
          <Field
            label="GSTIN"
            value={draft.gst}
            onChangeText={setText('gst')}
            error={errors.gst}
            hint="15-character GSTIN"
          />
          <SelectField
            label="State"
            value={draft.state}
            onChange={setText('state')}
            options={STATES}
            placeholder="Choose the state"
            clearable
          />
          <Field label="City" value={draft.city} onChangeText={setText('city')} />
          <Field
            label="Registered address"
            value={draft.addr}
            onChangeText={setText('addr')}
            multiline
          />
          <SelectField
            label="Assigned sales manager"
            value={draft.mgr}
            onChange={setText('mgr')}
            options={SALES_MANAGERS}
            error={errors.mgr}
          />
        </>
      )}

      {draft && step === 1 && (
        <>
          <Field
            label="Total headcount"
            value={String(draft.hc)}
            onChangeText={setNumber('hc')}
            keyboardType="numeric"
          />
          <Field
            label="Eligible lives (AHC)"
            value={String(draft.ehc)}
            onChangeText={setNumber('ehc')}
            keyboardType="numeric"
            error={errors.ehc}
          />
          <Field
            label="No. of locations"
            value={String(draft.loc)}
            onChangeText={setNumber('loc')}
            keyboardType="numeric"
          />
          <Field
            label="Est. ARPE (₹)"
            value={String(draft.arpe)}
            onChangeText={setNumber('arpe')}
            keyboardType="numeric"
          />
          <ChoiceChips
            label="Preferred package"
            value={draft.pkg}
            onChange={setText('pkg')}
            options={PACKAGES}
          />
          <ChoiceChips
            label="Preferred camp mode"
            value={draft.camp}
            onChange={setText('camp')}
            options={CAMP_MODES}
          />
          <ChoiceChips
            label="Decision timeline"
            value={draft.tl}
            onChange={setText('tl')}
            options={TIMELINES}
          />
          <Field
            label="AHC renewal window"
            value={draft.renew}
            onChangeText={setText('renew')}
            placeholder="e.g. Jul 2026"
          />
          <ChoiceChips
            label="Current incumbent"
            value={draft.inc}
            onChange={setText('inc')}
            options={INCUMBENTS}
          />
        </>
      )}

      {draft && step === 2 && (
        <>
          {draft.sites.map((site: any, index: number) => (
            <Card key={index} style={styles.itemCard}>
              <View style={styles.itemHead}>
                <AppText bold>Site {index + 1}</AppText>
                <Pressable
                  onPress={() =>
                    set({
                      sites: draft.sites.filter(
                        (_: any, i: number) => i !== index,
                      ),
                    })
                  }>
                  <AppText bold color={colors.bad}>
                    Remove
                  </AppText>
                </Pressable>
              </View>
              <Field
                label="Location"
                value={site.loc || ''}
                onChangeText={loc => patchSite(index, {loc})}
                placeholder="e.g. Pune Plant"
              />
              <Field
                label="Headcount"
                value={String(site.hc || '')}
                onChangeText={text => patchSite(index, {hc: toNumber(text)})}
                keyboardType="numeric"
              />
              <Field
                label="Eligible"
                value={String(site.ehc || '')}
                onChangeText={text => patchSite(index, {ehc: toNumber(text)})}
                keyboardType="numeric"
              />
              <ChoiceChips
                label="Status"
                value={site.status}
                onChange={status => patchSite(index, {status})}
                options={SITE_STATUSES}
              />
            </Card>
          ))}
          <Button
            variant="outline"
            title="+ Add site"
            onPress={() => set({sites: [...draft.sites, {status: 'Eligible'}]})}
          />
        </>
      )}

      {draft && step === 3 && (
        <>
          {draft.contacts.map((contact: any, index: number) => (
            <Card key={index} style={styles.itemCard}>
              <View style={styles.itemHead}>
                <AppText bold>Contact {index + 1}</AppText>
                <Pressable
                  onPress={() =>
                    set({
                      contacts: draft.contacts.filter(
                        (_: any, i: number) => i !== index,
                      ),
                    })
                  }>
                  <AppText bold color={colors.bad}>
                    Remove
                  </AppText>
                </Pressable>
              </View>
              <Field
                label="Name"
                value={contact.name || ''}
                onChangeText={name => patchContact(index, {name})}
              />
              <Field
                label="Designation"
                value={contact.desig || ''}
                onChangeText={desig => patchContact(index, {desig})}
              />
              <ChoiceChips
                label="Department"
                value={contact.dept || ''}
                onChange={dept => patchContact(index, {dept})}
                options={CONTACT_DEPARTMENTS}
              />
              <ChoiceChips
                label="Role in decision"
                value={contact.role || ''}
                onChange={role => patchContact(index, {role})}
                options={DECISION_ROLES}
              />
              <Field
                label="Phone"
                value={contact.ph || ''}
                onChangeText={ph => patchContact(index, {ph})}
                keyboardType="phone-pad"
              />
              <CheckRow
                on={!!contact.primary}
                label="Primary contact"
                onPress={() => patchContact(index, {primary: true})}
              />
            </Card>
          ))}
          <Button
            variant="outline"
            title="+ Add contact"
            onPress={() =>
              set({
                // the first contact added becomes the primary one
                contacts: [...draft.contacts, {primary: !draft.contacts.length}],
              })
            }
          />
        </>
      )}

      {draft && step === 4 && (
        <>
          <ChoiceChips
            label="Status"
            value={draft.st}
            onChange={setText('st')}
            options={LEAD_STATUSES}
          />
          <Field
            label="Lead score (0–100)"
            value={String(draft.score)}
            onChangeText={text => set({score: Math.min(100, toNumber(text))})}
            keyboardType="numeric"
          />
          <CheckRow
            on={draft.ahc}
            label="AHC is a priority for them"
            onPress={() => set({ahc: !draft.ahc})}
          />
          <CheckRow
            on={draft.bud}
            label="Budget identified"
            onPress={() => set({bud: !draft.bud})}
          />
          <CheckRow
            on={draft.dm}
            label="Decision maker reached"
            onPress={() => set({dm: !draft.dm})}
          />
          <Field
            label="Next step"
            value={draft.next}
            onChangeText={setText('next')}
          />
          <DateField
            label="Follow-up date"
            value={draft.fup}
            onChange={fup => set({fup})}
            error={errors.fup}
            clearable
          />
          <Field
            label="Notes"
            value={draft.notes}
            onChangeText={setText('notes')}
            multiline
          />
        </>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  checkRow: {
    flexDirection: 'row',
    gap: ms(10),
    paddingVertical: vs(8),
    alignItems: 'center',
  },
  itemCard: {padding: ms(12)},
  itemHead: {flexDirection: 'row', justifyContent: 'space-between'},
});
