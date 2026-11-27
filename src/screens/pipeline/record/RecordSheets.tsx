import React from 'react';
import {StyleSheet, View} from 'react-native';
import {
  AppText,
  Button,
  Card,
  ChoiceChips,
  Field,
  Logo,
  Sheet,
} from '../../../components/ui';
import {geoLookup} from '../../../services/geo';
import {colors, ms, vs} from '../../../theme';
import {
  CONTRACT_DOCS,
  Cell,
  PAY_LABEL,
  SEGMENT_CODE,
  SectionProps,
  TODAY,
  paymentText,
} from './helpers';

/** The sheet that is open, with the values being edited in it. */
export type RecordEdit =
  | {k: 'biz'; lt: string; t: string; scope: string; comp: string}
  | {k: 'con'; c: string; des: string; dept: string; ph: string; em: string}
  | {
      k: 'adr';
      addr: string;
      city: string;
      pin: string;
      loc: string;
      tr: string;
      rg: string;
    }
  | {k: 'vcon'; nn: string};

/** An "other contact" being added (`i` = -1) or edited (`i` = its index). */
export type ContactDraft = {
  i: number;
  n: string;
  des: string;
  dept: string;
  ph: string;
  em: string;
};

type Props = Pick<SectionProps, 'lead' | 'update' | 'toast'> & {
  edit: RecordEdit | null;
  setEdit: (edit: RecordEdit | null) => void;
  contact: ContactDraft | null;
  setContact: (draft: ContactDraft | null) => void;
  lostOpen: boolean;
  setLostOpen: (open: boolean) => void;
};

const LEGAL_TYPES = [
  'Proprietorship',
  'Partnership',
  'LLP',
  'Private Limited',
  'Public Limited',
  'Trust / Society',
];

/** Every sheet the customer record can open. */
export function RecordSheets({
  lead,
  update,
  toast,
  edit,
  setEdit,
  contact,
  setContact,
  lostOpen,
  setLostOpen,
}: Props) {
  const close = () => setEdit(null);
  const otherContacts: any[] = lead.cts || [];
  const biz = edit && edit.k === 'biz' ? edit : null;
  const con = edit && edit.k === 'con' ? edit : null;
  const adr = edit && edit.k === 'adr' ? edit : null;
  const vcon = edit && edit.k === 'vcon' ? edit : null;
  const adrGeo = adr ? geoLookup(adr.pin) : null;

  const saveContact = () => {
    if (!contact) {
      return;
    }
    if (!contact.n.trim()) {
      toast('Enter a name');
      return;
    }
    const saved = {
      n: contact.n.trim(),
      des: contact.des,
      dept: contact.dept,
      ph: contact.ph,
      em: contact.em,
    };
    update(
      {
        cts:
          contact.i >= 0
            ? otherContacts.map((c, i) => (i === contact.i ? saved : c))
            : [...otherContacts, saved],
      },
      (contact.i >= 0 ? 'Contact updated: ' : 'Contact added: ') + saved.n,
    );
    setContact(null);
  };

  return (
    <>
      <Sheet
        visible={!!biz}
        onClose={close}
        title="Business details"
        footer={
          <>
            <Button variant="outline" title="Cancel" onPress={close} />
            <Button
              title="Save"
              onPress={() => {
                if (!biz) {
                  return;
                }
                update(
                  {lt: biz.lt, t: biz.t, scope: biz.scope, comp: biz.comp},
                  'Business details updated',
                );
                close();
              }}
            />
          </>
        }>
        {biz && (
          <>
            <ChoiceChips
              label="Legal type"
              value={biz.lt}
              onChange={option =>
                setEdit({...biz, lt: biz.lt === option ? '' : option})
              }
              options={LEGAL_TYPES}
            />
            <ChoiceChips
              label="Business type"
              value={biz.t}
              onChange={option => setEdit({...biz, t: option})}
              options={Object.keys(SEGMENT_CODE)}
            />
            <Field
              label="Products / scope of interest"
              value={biz.scope}
              onChangeText={text => setEdit({...biz, scope: text})}
              multiline
            />
            <Field
              label="Competitor"
              value={biz.comp}
              onChangeText={text => setEdit({...biz, comp: text})}
            />
          </>
        )}
      </Sheet>

      <Sheet
        visible={!!con}
        onClose={close}
        title="Primary contact"
        footer={
          <>
            <Button variant="outline" title="Cancel" onPress={close} />
            <Button
              title="Save"
              onPress={() => {
                if (!con) {
                  return;
                }
                if (!con.ph || /^\d{10}$/.test(con.ph)) {
                  update(
                    {
                      c: con.c,
                      des: con.des,
                      dept: con.dept,
                      ph: con.ph,
                      em: con.em,
                    },
                    'Primary contact updated',
                  );
                  close();
                } else {
                  toast('Enter a 10-digit mobile number');
                }
              }}
            />
          </>
        }>
        {con && (
          <>
            <Field
              label="Name"
              value={con.c}
              onChangeText={text => setEdit({...con, c: text})}
            />
            <Field
              label="Designation"
              value={con.des}
              onChangeText={text => setEdit({...con, des: text})}
            />
            <Field
              label="Department"
              value={con.dept}
              onChangeText={text => setEdit({...con, dept: text})}
            />
            <Field
              label="Mobile"
              value={con.ph}
              onChangeText={text => setEdit({...con, ph: text})}
              keyboardType="phone-pad"
              hint="10-digit mobile"
            />
            <Field
              label="Email"
              value={con.em}
              onChangeText={text => setEdit({...con, em: text})}
            />
          </>
        )}
      </Sheet>

      <Sheet
        visible={!!adr}
        onClose={close}
        title="Address & territory"
        footer={
          <>
            <Button variant="outline" title="Cancel" onPress={close} />
            <Button
              title="Save"
              onPress={() => {
                if (!adr) {
                  return;
                }
                const geo = geoLookup(adr.pin);
                // A blank PIN saves the street address only; a PIN must be recognised to be saved.
                if (!adr.pin || geo.ok) {
                  update(
                    geo.ok
                      ? {
                          addr: adr.addr,
                          pin: adr.pin,
                          loc: geo.loc,
                          tr: geo.tr,
                          rg: geo.rg,
                          city: geo.rg || lead.city,
                          s: geo.s || lead.s,
                        }
                      : {addr: adr.addr},
                    'Address updated',
                  );
                  close();
                } else {
                  toast('Enter a valid 6-digit PIN code');
                }
              }}
            />
          </>
        }>
        {adr && adrGeo && (
          <>
            <Field
              label="PIN code"
              value={adr.pin}
              onChangeText={text =>
                setEdit({...adr, pin: text.replace(/\D/g, '').slice(0, 6)})
              }
              keyboardType="numeric"
              hint="Enter this first. The rest is filled from the Geo Master."
            />
            {adrGeo.ok && (
              <Card tint={adrGeo.full ? 0 : 1} style={styles.geoCard}>
                <AppText
                  sm
                  bold
                  color={adrGeo.full ? colors.ok : colors.warn}>
                  {adrGeo.full
                    ? '✓ Found in the Geo Master'
                    : 'State and zone taken from the PIN prefix. This PIN is not loaded in the Geo Master yet.'}
                </AppText>
                <View style={styles.wrapRow}>
                  {(
                    [
                      ['Locality', adrGeo.loc],
                      ['Sales territory', adrGeo.tr],
                      ['Region', adrGeo.rg],
                      ['State', adrGeo.s],
                      ['Zone', adrGeo.z],
                    ] as [string, string][]
                  ).map(([label, value]) => (
                    <Cell key={label} label={label} value={value} />
                  ))}
                </View>
              </Card>
            )}
            <Field
              label="Street address"
              value={adr.addr}
              onChangeText={text => setEdit({...adr, addr: text})}
              multiline
              placeholder="Door no., building, street, landmark"
            />
          </>
        )}
      </Sheet>

      <Sheet
        visible={!!vcon}
        onClose={close}
        title={'Laboratory Service Agreement - ' + (PAY_LABEL[lead.pay] || '')}
        footer={<Button variant="outline" title="Close" onPress={close} />}>
        {vcon && (
          <>
            <AppText mono sm muted>
              TDPL/LEGAL/LSAC/26-27/{vcon.nn} · contract pack with{' '}
              {
                CONTRACT_DOCS.filter(doc => lead.docs && lead.docs[doc[0]])
                  .length
              }{' '}
              attachment(s)
            </AppText>
            <View style={styles.contract}>
              <Logo height={40} />
              <View style={styles.gap10} />
              <AppText bold>LABORATORY SERVICE AGREEMENT</AppText>
              <AppText sm style={styles.top8}>
                Between TrustLab Diagnostics Private Limited and {lead.n}
                {lead.code ? ' (client code ' + lead.code + ')' : ''}.
              </AppText>
              <AppText sm style={styles.top6}>
                Payment option: {paymentText(lead) || '—'}. Client signed:{' '}
                {lead.cs || '—'}. TDPL signed:{' '}
                {lead.tsd || 'date not recorded'}.
              </AppText>
              <AppText sm muted style={styles.top10}>
                The full contract text is held in the web version’s contract
                library.
              </AppText>
            </View>
          </>
        )}
      </Sheet>

      <Sheet
        visible={!!contact}
        onClose={() => setContact(null)}
        title={contact && contact.i >= 0 ? 'Edit contact' : 'Add contact'}
        footer={
          <>
            <Button
              variant="outline"
              title="Cancel"
              onPress={() => setContact(null)}
            />
            <Button title="Save" onPress={saveContact} />
          </>
        }>
        {contact && (
          <>
            <Field
              label="Name *"
              value={contact.n}
              onChangeText={text => setContact({...contact, n: text})}
            />
            <Field
              label="Designation"
              value={contact.des}
              onChangeText={text => setContact({...contact, des: text})}
            />
            <Field
              label="Department"
              value={contact.dept}
              onChangeText={text => setContact({...contact, dept: text})}
            />
            <Field
              label="Mobile"
              value={contact.ph}
              onChangeText={text => setContact({...contact, ph: text})}
              keyboardType="phone-pad"
            />
            <Field
              label="Email"
              value={contact.em}
              onChangeText={text => setContact({...contact, em: text})}
            />
          </>
        )}
      </Sheet>

      <Sheet
        visible={lostOpen}
        onClose={() => setLostOpen(false)}
        title="Mark as lost?"
        footer={
          <>
            <Button
              variant="outline"
              title="Cancel"
              onPress={() => setLostOpen(false)}
            />
            <Button
              variant="danger"
              title="Mark as lost"
              onPress={() => {
                update({lost: 1, st: 'dor', since: TODAY}, 'Marked as lost');
                setLostOpen(false);
                toast('Marked as lost');
              }}
            />
          </>
        }>
        <AppText>
          {lead.n} will leave the active accounts list. This is recorded in the
          activity log.
        </AppText>
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  wrapRow: {flexDirection: 'row', flexWrap: 'wrap'},
  geoCard: {padding: ms(12)},
  contract: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: ms(10),
    padding: ms(14),
    marginTop: vs(10),
  },
  gap10: {height: vs(10)},
  top6: {marginTop: vs(6)},
  top8: {marginTop: vs(8)},
  top10: {marginTop: vs(10)},
});
