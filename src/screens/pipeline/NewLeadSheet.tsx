import React, {useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {AppText, Button, ChoiceChips, Field, Sheet} from '../../components/ui';
import {geoLookup} from '../../services/geo';
import {useAppStore} from '../../store/AppStore';
import {colors, ms, vs} from '../../theme';
import {INR} from '../../utils/format';
import {BUSINESS_TYPES, OWNERS, SOURCES, STATES, TODAY} from './pipelineHelpers';

type Props = {
  visible: boolean;
  onClose: () => void;
  corp?: boolean;
  /** Called with the new lead's id once it is created. */
  onDone: (id: string) => void;
};

const STEP_TITLES = ['Business details', 'Address', 'Primary contact', 'Business values'];

/** Four-step "New lead" wizard: business, address (filled from the PIN code), contact, values. */
export function NewLeadSheet({visible, onClose, corp, onDone}: Props) {
  const {setPl} = useAppStore();
  const blank: Record<string, string> = {
    n: '',
    t: corp ? 'Corporate' : '',
    o: OWNERS[1],
    src: 'Field visit',
    c: '',
    des: '',
    ph: '',
    em: '',
    val: '',
    spd: '',
    wp: '',
    close: '',
    payp: '',
    scope: '',
    comp: '',
    pin: '',
    addr: '',
    s: '',
    loc: '',
    tr: '',
    ar: '',
    rg: '',
    zone: '',
  };
  const [form, setForm] = useState<Record<string, string>>(blank);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [step, setStep] = useState(0);

  const setField = (key: string) => (value: string) => {
    setForm({...form, [key]: value});
    if (errors[key]) {
      setErrors({...errors, [key]: ''});
    }
  };

  const geo: any = geoLookup(form.pin);
  const pinEntered = /^\d{6}$/.test(form.pin);

  const validate = (current: number): boolean => {
    const found: Record<string, string> = {};
    if (current === 0) {
      if (!form.n.trim()) {
        found.n = 'Business name is required';
      }
      if (!form.t) {
        found.t = 'Select a business type';
      }
    }
    if (current === 1) {
      if (!pinEntered) {
        found.pin = 'Enter the 6-digit PIN code';
      } else if (!geo.ok && !form.s) {
        found.s = 'Select a state';
      }
    }
    if (current === 2) {
      if (!form.c.trim()) {
        found.c = 'Contact person is required';
      }
      if (!form.ph) {
        found.ph = 'Phone number is required';
      } else if (!/^\d{10}$/.test(form.ph)) {
        found.ph = 'Enter a 10-digit mobile number';
      }
      if (form.em && !/^\S+@\S+\.\S+$/.test(form.em)) {
        found.em = 'Enter a valid email';
      }
    }
    if (current === 3) {
      if (!(+form.val > 0)) {
        found.val = 'Expected sale per month is required';
      }
      if (form.wp && (+form.wp < 0 || +form.wp > 100)) {
        found.wp = 'Enter 0 to 100';
      }
      if (form.close && !/^\d{4}-\d{2}-\d{2}$/.test(form.close)) {
        found.close = 'Use YYYY-MM-DD';
      } else if (form.close && form.close < TODAY) {
        found.close = 'Pick today or a later date';
      }
    }
    setErrors(found);
    return !Object.keys(found).length;
  };

  const next = () => {
    if (!validate(step)) {
      return;
    }
    if (step < 3) {
      setStep(step + 1);
      return;
    }
    const id = 'LEAD-' + (4000 + Math.floor(900 * Math.random()));
    setPl(list => [
      {
        id,
        n: form.n.trim(),
        t: form.t,
        o: form.o,
        src: form.src,
        c: form.c,
        des: form.des,
        ph: form.ph,
        em: form.em,
        val: +form.val || 0,
        spd: +form.spd || 0,
        wp: +form.wp || 0,
        close: form.close,
        payp: form.payp,
        scope: form.scope,
        comp: form.comp,
        pin: form.pin,
        addr: form.addr,
        // What the Geo Master knows wins over what was typed.
        loc: geo.loc || form.loc,
        tr: geo.tr || form.tr,
        trc: geo.trc,
        ar: geo.ar || form.ar,
        rg: geo.rg || form.rg,
        city: geo.rg || form.rg,
        s: geo.s || form.s,
        zone: geo.z || form.zone,
        log: [['Created in My Leads', TODAY]],
        st: 'leads',
        since: TODAY,
        last: TODAY,
      },
      ...list,
    ]);
    setForm(blank);
    setErrors({});
    setStep(0);
    onClose();
    onDone(id);
  };

  /** Address part: read-only when the Geo Master supplied it, typed otherwise. */
  const geoField = (label: string, formKey: string, geoKey: string) => {
    const fromGeo = geo.ok && geo[geoKey];
    return (
      <Field
        label={label}
        value={fromGeo ? geo[geoKey] : form[formKey]}
        onChangeText={setField(formKey)}
        readOnly={!pinEntered || !!fromGeo}
        placeholder={pinEntered ? 'Type here' : 'From PIN code'}
      />
    );
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="New lead"
      scrollKey={step}
      footer={
        <>
          {step ? (
            <Button
              variant="outline"
              icon="arrow-back"
              title="Back"
              onPress={() => {
                setErrors({});
                setStep(step - 1);
              }}
            />
          ) : (
            <Button variant="outline" title="Cancel" onPress={onClose} />
          )}
          <Button variant="gold" title={step < 3 ? 'Next' : 'Create lead'} onPress={next} />
        </>
      }>
      <AppText mono sm muted>
        STEP {step + 1} OF 4 · {STEP_TITLES[step].toUpperCase()}
      </AppText>
      <View style={styles.progress}>
        {[0, 1, 2, 3].map(i => (
          <View key={i} style={[styles.progressBar, {backgroundColor: i <= step ? colors.green : '#DDD8C8'}]} />
        ))}
      </View>

      {step === 0 && (
        <>
          <Field label="Business name *" value={form.n} onChangeText={setField('n')} error={errors.n} />
          <ChoiceChips label="Business type *" value={form.t} onChange={setField('t')} options={BUSINESS_TYPES} />
          {!!errors.t && (
            <AppText sm bold color={colors.bad} style={styles.chipError}>
              {errors.t}
            </AppText>
          )}
          <ChoiceChips label="Owner" value={form.o} onChange={setField('o')} options={OWNERS} />
          <ChoiceChips label="Source" value={form.src} onChange={setField('src')} options={SOURCES} />
        </>
      )}

      {step === 1 && (
        <>
          <Field
            label="PIN code *"
            value={form.pin}
            onChangeText={text => {
              // A new PIN clears everything that was derived from or typed for the old one.
              setForm({
                ...form,
                pin: text.replace(/\D/g, '').slice(0, 6),
                loc: '',
                tr: '',
                ar: '',
                rg: '',
                zone: '',
                s: '',
              });
              setErrors({});
            }}
            keyboardType="numeric"
            error={errors.pin}
            hint="6 digits"
          />
          {pinEntered && (
            <AppText sm bold color={geo.full ? colors.ok : colors.warn} style={styles.pinNote}>
              {geo.full
                ? '✓ Filled from the Geo Master'
                : geo.ok
                ? 'This PIN is not in the Geo Master yet. State and zone come from the PIN prefix; type the rest.'
                : 'PIN code not recognised. Choose the state and type the rest.'}
            </AppText>
          )}
          {geoField('Locality', 'loc', 'loc')}
          {geoField('Sales territory', 'tr', 'tr')}
          <View style={styles.pair}>
            <View style={styles.flex}>{geoField('Area', 'ar', 'ar')}</View>
            <View style={styles.flex}>{geoField('Region', 'rg', 'rg')}</View>
          </View>
          {pinEntered && !geo.ok ? (
            <>
              <ChoiceChips label="State *" value={form.s} onChange={setField('s')} options={STATES} />
              {!!errors.s && (
                <AppText sm bold color={colors.bad} style={styles.chipError}>
                  {errors.s}
                </AppText>
              )}
              <Field label="Zone" value={form.zone} onChangeText={setField('zone')} placeholder="Type here" />
            </>
          ) : (
            <View style={styles.pair}>
              <View style={styles.stateCol}>
                <Field label="State" value={geo.s || ''} onChangeText={() => {}} readOnly placeholder="From PIN code" />
              </View>
              <View style={styles.flex}>
                <Field label="Zone" value={geo.z || ''} onChangeText={() => {}} readOnly placeholder="From PIN code" />
              </View>
            </View>
          )}
          <Field
            label="Street address"
            value={form.addr}
            onChangeText={setField('addr')}
            multiline
            placeholder="Door no., building, street, landmark"
          />
        </>
      )}

      {step === 2 && (
        <>
          <Field label="Contact person *" value={form.c} onChangeText={setField('c')} error={errors.c} />
          <Field label="Designation" value={form.des} onChangeText={setField('des')} />
          <Field
            label="Phone *"
            value={form.ph}
            onChangeText={text => setField('ph')(text.replace(/\D/g, '').slice(0, 10))}
            keyboardType="phone-pad"
            error={errors.ph}
            hint="10-digit mobile"
          />
          <Field label="Email" value={form.em} onChangeText={setField('em')} error={errors.em} />
        </>
      )}

      {step === 3 && (
        <>
          <Field
            label="Expected sale per month (₹) *"
            value={form.val}
            onChangeText={text => setField('val')(text.replace(/\D/g, ''))}
            keyboardType="numeric"
            error={errors.val}
          />
          {+form.val > 0 && (
            <AppText sm muted style={styles.chipError}>
              {INR(+form.val)} a month · {INR(12 * +form.val)} a year
            </AppText>
          )}
          <Field
            label="Expected samples per day"
            value={form.spd}
            onChangeText={text => setField('spd')(text.replace(/\D/g, ''))}
            keyboardType="numeric"
          />
          <Field
            label="Win probability (%)"
            value={form.wp}
            onChangeText={text => setField('wp')(text.replace(/\D/g, '').slice(0, 3))}
            keyboardType="numeric"
            error={errors.wp}
          />
          <Field
            label="Expected close date"
            value={form.close}
            onChangeText={setField('close')}
            error={errors.close}
            hint="YYYY-MM-DD"
          />
          <ChoiceChips
            label="Payment option expected"
            value={form.payp}
            onChange={option => setField('payp')(form.payp === option ? '' : option)}
            options={['Cash', 'Prepaid', 'Postpaid']}
          />
          <Field label="Products / scope of interest" value={form.scope} onChangeText={setField('scope')} multiline />
          <Field label="Current lab / competitor" value={form.comp} onChangeText={setField('comp')} />
        </>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  stateCol: {flex: 2.3},
  progress: {flexDirection: 'row', gap: ms(6), marginTop: vs(8), marginBottom: vs(16)},
  progressBar: {flex: 1, height: 6, borderRadius: 3},
  chipError: {marginTop: vs(-8), marginBottom: vs(10)},
  pinNote: {marginTop: vs(-6), marginBottom: vs(10)},
  pair: {flexDirection: 'row', gap: ms(10)},
});
