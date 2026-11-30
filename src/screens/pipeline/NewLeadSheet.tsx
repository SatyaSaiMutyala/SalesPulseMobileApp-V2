import React, {useEffect, useMemo, useRef, useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {isApiError} from '../../api/types';
import {AppText, Button, ChoiceChips, DateField, Field, SelectField, Sheet, showSnack} from '../../components/ui';
import {useCreateLeadMutation, useLeadOptionsQuery, usePinLookupQuery} from '../../features/leads/leadsApi';
import {
  useGeoAreasQuery,
  useGeoLocalitiesQuery,
  useGeoRegionsQuery,
  useGeoStatesQuery,
  useGeoTerritoriesQuery,
  useGeoZonesQuery,
} from '../../features/masters/mastersApi';
import {colors, ms, vs} from '../../theme';
import {INR} from '../../utils/format';
import {TODAY} from './pipelineHelpers';

type Props = {
  visible: boolean;
  onClose: () => void;
  corp?: boolean;
  /** Called with the new lead's id once it is created. */
  onDone: (id: string) => void;
};

const STEP_TITLES = ['Business details', 'Address', 'Primary contact', 'Business values'];

/** Which step each field is on, so a problem the server finds can be shown on the right step. */
const FIELD_STEP: Record<string, number> = {
  n: 0,
  t: 0,
  lt: 0,
  o: 0,
  src: 0,
  pin: 1,
  zone: 1,
  s: 1,
  rg: 1,
  tr: 1,
  loc: 1,
  addr: 1,
  sal: 2,
  c: 2,
  des: 2,
  dept: 2,
  auth: 2,
  ph: 2,
  em: 2,
  val: 3,
  spd: 3,
  wp: 3,
  close: 3,
  payp: 3,
  scope: 3,
  comp: 3,
};

/** What a new address starts as; also what a new PIN code resets the address to. */
const NO_ADDRESS = {zone: '', s: '', sCode: '', rg: '', rgCode: '', ar: '', tr: '', trc: '', loc: ''};

/**
 * Four-step "New lead" wizard: business, address, contact, values.
 *
 * No list of choices is written in the app: every dropdown gets its choices from the server,
 * which reads them from the database (Dropdown Master and Geo Master). The
 * address is a chain: Zone → State → Region → Sales territory → Locality. Typing a PIN code
 * fills the whole chain; picking a locality fills the PIN code.
 */
export function NewLeadSheet({visible, onClose, corp, onDone}: Props) {
  const {data: options} = useLeadOptionsQuery();
  const [createLead, {isLoading: saving}] = useCreateLeadMutation();
  const blank: Record<string, string> = {
    n: '',
    t: corp ? 'Corporate' : '',
    lt: '',
    // Empty = the signed-in person. Only management can choose someone else.
    o: '',
    src: '',
    sal: '',
    c: '',
    des: '',
    dept: '',
    auth: '',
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
    ...NO_ADDRESS,
  };
  const [form, setForm] = useState<Record<string, string>>(blank);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [step, setStep] = useState(0);
  /** True when the PIN code was typed (so the Geo Master should fill the chain from it). */
  const [pinTyped, setPinTyped] = useState(false);

  const setField = (key: string) => (value: string) => {
    setForm(current => ({...current, [key]: value}));
    if (errors[key]) {
      setErrors(current => ({...current, [key]: ''}));
    }
  };
  /** Several fields at once, clearing their errors. */
  const patch = (changes: Record<string, string>) => {
    setForm(current => ({...current, ...changes}));
    setErrors(current => {
      const next = {...current};
      Object.keys(changes).forEach(key => delete next[key]);
      return next;
    });
  };

  // ---- Address chain: each list is asked for only once the level above it is chosen. ----
  // `mine: 1` asks only for the places this person may place a lead in (their Employee Master
  // locations). The server ignores it for management and for people with no locations on record.
  const {data: zones = [], isFetching: zonesLoading} = useGeoZonesQuery({filter: {mine: 1}}, {skip: !visible});
  const {data: states = [], isFetching: statesLoading} = useGeoStatesQuery(
    {filter: {zone: form.zone, mine: 1}},
    {skip: !form.zone},
  );
  const {data: regions = [], isFetching: regionsLoading} = useGeoRegionsQuery(
    {filter: {state: form.sCode, mine: 1}},
    {skip: !form.sCode},
  );
  const {data: areas = []} = useGeoAreasQuery({filter: {region: form.rgCode}}, {skip: !form.rgCode});
  const {data: territories = [], isFetching: territoriesLoading} = useGeoTerritoriesQuery(
    {filter: {region: form.rgCode, mine: 1}},
    {skip: !form.rgCode},
  );
  const {data: localities = [], isFetching: localitiesLoading} = useGeoLocalitiesQuery(
    {filter: {territory: form.trc, mine: 1}},
    {skip: !form.trc},
  );

  // ---- PIN code: the Geo Master knows the whole chain for a PIN; for a PIN it does not hold
  // yet, India Post gives the locality, state and zone. A PIN neither knows is not accepted.
  const pinEntered = /^\d{6}$/.test(form.pin);
  const {currentData: pinRows, isFetching: pinLoading} = usePinLookupQuery(form.pin, {skip: !pinEntered || !pinTyped});
  const pinAnswered = pinTyped && pinEntered && !pinLoading && !!pinRows;
  const pinPlaces = (pinRows || []).filter(row => row.allowed !== false);
  const pinRow = pinPlaces[0] || null;
  /** Localities India Post lists for this PIN, when it is the one that answered. */
  const postLocalities = pinRow?.source === 'post' ? pinPlaces.map(row => row.locality || '').filter(Boolean) : [];
  const appliedPin = useRef('');
  useEffect(() => {
    if (pinTyped && pinEntered && pinRow && pinRow.pin_code === form.pin && appliedPin.current !== form.pin) {
      appliedPin.current = form.pin;
      setForm(current => ({
        ...current,
        zone: pinRow.zone || '',
        s: pinRow.state.name || '',
        sCode: pinRow.state.code || '',
        rg: pinRow.region.name || '',
        rgCode: pinRow.region.code || '',
        ar: pinRow.area.name || '',
        tr: pinRow.territory.name || '',
        trc: pinRow.territory.code || '',
        loc: pinRow.locality || '',
      }));
      setErrors({});
    }
  }, [pinRow, pinTyped, pinEntered, form.pin]);
  // Neither the Geo Master nor India Post knows this PIN.
  const pinUnknown = pinAnswered && pinRows.length === 0;
  // The PIN is a real place, but not one of this person's locations.
  const pinOutside = pinAnswered && pinRows.length > 0 && !pinRow;

  const localityOptions = useMemo(
    () =>
      localities
        .filter(row => row.locality)
        .map(row => ({label: row.locality as string, value: String(row.id), note: 'PIN ' + row.pin_code})),
    [localities],
  );

  const validate = (current: number): boolean => {
    const found: Record<string, string> = {};
    if (current === 0) {
      if (!form.n.trim()) {
        found.n = 'Business name is required.';
      }
      if (!form.t) {
        found.t = 'Please select a business type.';
      }
    }
    if (current === 1) {
      if (!pinEntered) {
        found.pin = 'Enter the 6-digit PIN code.';
      } else if (pinTyped && pinLoading) {
        found.pin = 'Still looking up the PIN code, a moment…';
      } else if (pinUnknown) {
        found.pin = 'PIN code not recognised. Check the 6 digits.';
      } else if (pinOutside) {
        found.pin = 'This PIN code is outside your locations.';
      }
      if (!form.s) {
        found.s = 'Please select a state.';
      }
    }
    if (current === 2) {
      if (!form.c.trim()) {
        found.c = 'Contact person is required.';
      }
      if (!form.ph) {
        found.ph = 'Phone number is required.';
      } else if (!/^\d{10}$/.test(form.ph)) {
        found.ph = 'Enter a 10-digit mobile number.';
      }
      if (form.em && !/^\S+@\S+\.\S+$/.test(form.em)) {
        found.em = 'Enter a valid email address.';
      }
    }
    if (current === 3) {
      if (!(+form.val > 0)) {
        found.val = 'Expected sale per month is required.';
      }
      if (form.wp && (+form.wp < 0 || +form.wp > 100)) {
        found.wp = 'Enter 0 to 100.';
      }
      if (form.close && form.close < TODAY) {
        found.close = 'Pick today or a later date.';
      }
    }
    setErrors(found);
    return !Object.keys(found).length;
  };

  const reset = () => {
    setForm(blank);
    setErrors({});
    setStep(0);
    setPinTyped(false);
    appliedPin.current = '';
  };

  const next = () => {
    if (!validate(step)) {
      return;
    }
    if (step < 3) {
      setStep(step + 1);
      return;
    }
    if (saving) {
      return;
    }
    createLead({
      n: form.n.trim(),
      t: form.t,
      lt: form.lt || undefined,
      o: form.o || undefined,
      src: form.src || undefined,
      sal: form.sal || undefined,
      c: form.c.trim(),
      des: form.des,
      dept: form.dept || undefined,
      auth: form.auth || undefined,
      ph: form.ph,
      em: form.em.trim() || undefined,
      val: +form.val || 0,
      spd: +form.spd || undefined,
      wp: +form.wp || undefined,
      close: form.close || undefined,
      payp: form.payp,
      scope: form.scope,
      comp: form.comp,
      pin: form.pin,
      addr: form.addr,
      zone: form.zone,
      s: form.s,
      rg: form.rg,
      city: form.rg,
      ar: form.ar,
      tr: form.tr,
      trc: form.trc,
      loc: form.loc,
    })
      .unwrap()
      .then(result => {
        showSnack(result.message);
        reset();
        onClose();
        onDone(result.data.id);
      })
      .catch(error => {
        // The snackbar has shown the message; put each problem under its field too.
        if (isApiError(error) && error.errors) {
          const found: Record<string, string> = {};
          Object.entries(error.errors).forEach(([field, messages]) => {
            found[field] = messages[0];
          });
          setErrors(found);
          const steps = Object.keys(found)
            .map(field => FIELD_STEP[field])
            .filter(n => n !== undefined);
          if (steps.length) {
            setStep(Math.min(...steps));
          }
        }
      });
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
          <Button
            variant="gold"
            title={step < 3 ? 'Next' : saving ? 'Creating…' : 'Create lead'}
            loading={saving}
            onPress={next}
          />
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
          <SelectField
            label="Business type *"
            value={form.t}
            onChange={setField('t')}
            options={options?.types || []}
            loading={!options}
            placeholder="Select business type"
            // The corporate pipeline only takes corporate leads.
            disabled={corp}
            clearable={false}
            error={errors.t}
          />
          <SelectField
            label="Legal business type"
            value={form.lt}
            onChange={setField('lt')}
            options={options?.legal_types || []}
            placeholder="Select legal type"
            loading={!options}
            error={errors.lt}
          />
          {options?.can_pick_owner ? (
            <SelectField
              label="Owner"
              value={form.o || options.me}
              onChange={setField('o')}
              options={options.owners}
              clearable={false}
              error={errors.o}
            />
          ) : (
            <Field label="Owner" value={options?.me || ''} readOnly />
          )}
          <SelectField
            label="Lead source"
            value={form.src}
            onChange={setField('src')}
            options={options?.sources || []}
            loading={!options}
            placeholder="Select source"
            error={errors.src}
          />
        </>
      )}

      {step === 1 && (
        <>
          <Field
            label="PIN code *"
            value={form.pin}
            onChangeText={text => {
              // A new PIN clears everything that was filled from or chosen for the old one.
              appliedPin.current = '';
              setPinTyped(true);
              setForm(current => ({...current, ...NO_ADDRESS, pin: text.replace(/\D/g, '').slice(0, 6)}));
              setErrors({});
            }}
            keyboardType="numeric"
            error={errors.pin}
            hint="6 digits. The rest of the address fills in from it."
          />
          {pinTyped && pinEntered && (
            <AppText
              sm
              bold
              color={pinLoading ? colors.mute : pinOutside || pinUnknown ? colors.bad : pinRow?.source === 'post' ? colors.warn : colors.ok}
              style={styles.pinNote}>
              {pinLoading
                ? 'Looking up the PIN code…'
                : pinOutside
                ? 'This PIN code is outside your locations. Use a place from your own territory, or ask management to add the lead.'
                : pinUnknown
                ? 'PIN code not recognised. Check the 6 digits.'
                : pinRow?.source === 'post'
                ? 'This PIN is not in the Geo Master yet. Locality, state and zone come from India Post; choose the rest below.'
                : pinRow
                ? '✓ Filled from the Geo Master. You can change any of it.'
                : ''}
            </AppText>
          )}
          <SelectField
            label="Zone"
            value={form.zone}
            options={zones.map(zone => zone.name)}
            onChange={zone => patch({...NO_ADDRESS, zone})}
            placeholder="Select zone"
            loading={zonesLoading && !zones.length}
            error={errors.zone}
          />
          <SelectField
            label="State *"
            value={form.sCode}
            options={states.map(state => ({label: state.name, value: state.code}))}
            onChange={(code, option) =>
              patch({...NO_ADDRESS, zone: form.zone, sCode: code, s: option && typeof option !== 'string' ? option.label : ''})
            }
            placeholder="Select state"
            disabled={!form.zone}
            disabledHint="Choose a zone first"
            loading={statesLoading && !states.length}
            error={errors.s}
          />
          <SelectField
            label="Region"
            value={form.rgCode}
            options={regions.map(region => ({label: region.name, value: region.code}))}
            onChange={(code, option) =>
              patch({
                ar: '',
                tr: '',
                trc: '',
                loc: '',
                rgCode: code,
                rg: option && typeof option !== 'string' ? option.label : '',
              })
            }
            placeholder="Select region"
            disabled={!form.sCode}
            disabledHint="Choose a state first"
            loading={regionsLoading && !regions.length}
            error={errors.rg}
          />
          <SelectField
            label="Sales territory"
            value={form.trc}
            options={territories.map(territory => ({
              label: territory.name,
              value: territory.code,
              note: territory.hq_pin ? 'HQ PIN ' + territory.hq_pin : undefined,
            }))}
            onChange={(code, option) => {
              const territory = territories.find(row => row.code === code);
              patch({
                loc: '',
                trc: code,
                tr: option && typeof option !== 'string' ? option.label : '',
                // The area is the level between region and territory; it follows the territory.
                ar: areas.find(area => area.code === territory?.area_code)?.name || '',
              });
            }}
            placeholder="Select sales territory"
            disabled={!form.rgCode}
            disabledHint="Choose a region first"
            loading={territoriesLoading && !territories.length}
            error={errors.tr}
          />
          {/* Until a sales territory is chosen, a PIN that India Post answered offers its own localities. */}
          {postLocalities.length > 0 && !form.trc ? (
            <SelectField
              label="Locality"
              value={form.loc}
              options={postLocalities}
              onChange={loc => patch({loc})}
              placeholder="Select locality"
              error={errors.loc}
            />
          ) : (
          <SelectField
            label="Locality"
            value={localityOptions.find(option => option.label === form.loc)?.value || ''}
            options={localityOptions}
            onChange={id => {
              const row = localities.find(item => String(item.id) === id);
              // Picking a locality sets its PIN code. It was chosen, not typed, so nothing is looked up again.
              setPinTyped(false);
              patch({loc: row?.locality || '', ...(row ? {pin: row.pin_code} : {})});
            }}
            placeholder="Select locality"
            disabled={!form.trc}
            disabledHint="Choose a sales territory first"
            loading={localitiesLoading && !localities.length}
            error={errors.loc}
          />
          )}
          <Field
            label="Street address"
            value={form.addr}
            onChangeText={setField('addr')}
            multiline
            placeholder="Door no., building, street, landmark"
            error={errors.addr}
          />
        </>
      )}

      {step === 2 && (
        <>
          <SelectField
            label="Salutation"
            value={form.sal}
            onChange={setField('sal')}
            options={options?.salutations || []}
            placeholder="Select"
            loading={!options}
            error={errors.sal}
          />
          <Field label="Contact person *" value={form.c} onChangeText={setField('c')} error={errors.c} />
          <SelectField
            label="Department"
            value={form.dept}
            onChange={setField('dept')}
            options={options?.departments || []}
            placeholder="Select department"
            loading={!options}
            error={errors.dept}
          />
          <Field label="Designation" value={form.des} onChangeText={setField('des')} placeholder="e.g. Owner" />
          <SelectField
            label="Authority"
            value={form.auth}
            onChange={setField('auth')}
            options={options?.authorities || []}
            placeholder="Select authority"
            loading={!options}
            error={errors.auth}
          />
          <Field
            label="Phone *"
            value={form.ph}
            onChangeText={text => setField('ph')(text.replace(/\D/g, '').slice(0, 10))}
            keyboardType="phone-pad"
            error={errors.ph}
            hint="10-digit mobile"
          />
          <Field
            label="Email"
            value={form.em}
            onChangeText={setField('em')}
            keyboardType="email-address"
            autoCapitalize="none"
            error={errors.em}
          />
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
            <AppText sm muted style={styles.valueNote}>
              {INR(+form.val)} a month · {INR(12 * +form.val)} a year
            </AppText>
          )}
          <Field
            label="Expected samples per day"
            value={form.spd}
            onChangeText={text => setField('spd')(text.replace(/\D/g, ''))}
            keyboardType="numeric"
            error={errors.spd}
          />
          <Field
            label="Win probability (%)"
            value={form.wp}
            onChangeText={text => setField('wp')(text.replace(/\D/g, '').slice(0, 3))}
            keyboardType="numeric"
            error={errors.wp}
          />
          <DateField
            label="Expected close date"
            value={form.close}
            onChange={setField('close')}
            // A close date is in the future.
            min={TODAY}
            error={errors.close}
          />
          <ChoiceChips
            label="Payment option expected"
            value={form.payp}
            onChange={option => setField('payp')(form.payp === option ? '' : option)}
            options={options?.payment_options?.map(option => option.name) || []}
          />
          <Field
            label="Products / scope of interest"
            value={form.scope}
            onChangeText={setField('scope')}
            multiline
            error={errors.scope}
          />
          <Field label="Current lab / competitor" value={form.comp} onChangeText={setField('comp')} error={errors.comp} />
        </>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  progress: {flexDirection: 'row', gap: ms(6), marginTop: vs(8), marginBottom: vs(16)},
  progressBar: {flex: 1, height: 6, borderRadius: 3},
  valueNote: {marginTop: vs(-8), marginBottom: vs(10)},
  pinNote: {marginTop: vs(-6), marginBottom: vs(10)},
});
