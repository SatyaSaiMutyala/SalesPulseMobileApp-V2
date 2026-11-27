import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {AppText, Card, Field} from '../../components/ui';
import {n} from '../../services/partnering';
import {colors, ms, vs} from '../../theme';
import {clone, RequestForm} from './helpers';
import {Note, StepTitle, SubHead} from './parts';

const MODES: [string, string][] = [
  ['build', 'Build up from the catchment'],
  ['cap', 'Enter a capacity-based figure'],
];

const RAMP_WINDOWS = ['Months 1–3', 'Months 4–6', 'Months 7–12', 'Month 13 onward'];

/** Step 3 — how patients per day is derived, and the ramp-up. */
export default function StepDemand({form}: {form: RequestForm}) {
  const {request, result, readOnly, change, setPath, field} = form;
  const demand = request.dm;

  // [source, arithmetic shown to the reviewer, patients per day]
  const build: [string, string, number][] = [
    [
      'Doctor-referred walk-ins',
      `${n(request.ct.docs)} doctors × ${n(demand.rx)} Rx/day × ${n(demand.path)}% pathology-advised × ${n(
        demand.cap,
      )}% captured`,
      result.doc,
    ],
    ['Host outlet conversion', `${n(demand.hf)} host footfall/day × ${n(demand.hc)}% conversion`, result.host],
    ['B2B / institutional', 'Committed institutional volume per day', result.b2b],
    ['Camps & corporate drives', `${n(demand.camp)} camp patients/month ÷ ${result.wd} days`, result.camp],
  ];
  const shareOf = (patients: number) => (result.ppd > 0 ? Math.round((patients / result.ppd) * 100) + '%' : '0%');

  return (
    <>
      <StepTitle num="03" title="Demand build" sub="How patients per day is derived, not guessed" />
      <SubHead title="How patients per day is arrived at" />
      <View style={styles.modes}>
        {MODES.map(([mode, label]) => (
          <Pressable
            key={mode}
            disabled={readOnly}
            onPress={() => setPath('dm.mode', mode)}
            style={[styles.mode, {backgroundColor: demand.mode === mode ? colors.green : colors.white}]}>
            <AppText sm bold color={demand.mode === mode ? colors.white : colors.ink} style={styles.center}>
              {label}
            </AppText>
          </Pressable>
        ))}
      </View>
      {demand.mode === 'build' ? (
        <>
          <Note
            kind="g"
            text="Walk-ins are derived from the prescriber base entered in step 2. Change a driver and every number downstream moves with it."
          />
          <SubHead title="Demand drivers" />
          {field('Prescriptions per doctor / day', 'dm.rx', {h: 'Validated with a sample of the doctors counted'})}
          {field('Pathology-advised share', 'dm.path', {u: '%'})}
          {field('Capture rate', 'dm.cap', {u: '%', h: 'Share of advised patients who come to us'})}
          {field('Working days per month', 'dm.wd')}
          {field('Host outlet footfall / day', 'dm.hf', {h: 'Shop-in-shop and pick-up points only'})}
          {field('Host conversion', 'dm.hc', {u: '%'})}
          {field('Committed B2B walk-ins / day', 'dm.b2b')}
          {field('Camp & corporate patients / month', 'dm.camp')}
          <SubHead title="The build" sub="This is the arithmetic a reviewer will interrogate first." />
          <Card style={styles.buildCard}>
            {build.map(([source, arithmetic, patients]) => (
              <View key={source} style={styles.buildRow}>
                <View style={styles.between}>
                  <AppText sm bold>
                    {source}
                  </AppText>
                  <AppText sm bold>
                    {patients.toFixed(1)} · {shareOf(patients)}
                  </AppText>
                </View>
                <AppText sm muted>
                  {arithmetic}
                </AppText>
              </View>
            ))}
            <View style={styles.totalRow}>
              <AppText bold>Total steady-state demand</AppText>
              <AppText bold>{result.ppd.toFixed(1)} / day</AppText>
            </View>
          </Card>
        </>
      ) : (
        <>
          <Note
            kind="g"
            text="Use this for nodes limited by capacity rather than demand, such as a home collection hub (phlebotomist-hours) or a hospital contract."
          />
          {field('Patients per day (capacity-based)', 'dm.capp', {h: 'State the capacity arithmetic in step 7'})}
          {field('Working days per month', 'dm.wd')}
        </>
      )}
      <SubHead
        title="Ramp-up"
        sub="Percentage of steady-state volume achieved in each window. Defaults are placeholders."
      />
      {RAMP_WINDOWS.map((window, index) => (
        <Field
          key={window}
          label={window + ' (%)'}
          value={String(request.ramp[index])}
          keyboardType="numeric"
          onChangeText={text => {
            if (readOnly) {
              return;
            }
            const next = clone(request);
            next.ramp[index] = Math.min(100, +text.replace(/\D/g, '') || 0);
            change(next);
          }}
        />
      ))}
      <Note text="Beyond month 12 volume also compounds at the annual growth rate set in step 4. A ramp faster than the format norm is the single most common reason a case fails at CFO review." />
    </>
  );
}

const styles = StyleSheet.create({
  modes: {flexDirection: 'row', gap: ms(8), marginBottom: vs(10)},
  mode: {
    flex: 1,
    minHeight: vs(44),
    padding: ms(6),
    borderRadius: ms(12),
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.line,
  },
  center: {textAlign: 'center'},
  buildCard: {padding: ms(12)},
  buildRow: {paddingVertical: vs(6), borderBottomWidth: 1, borderColor: colors.line},
  between: {flexDirection: 'row', justifyContent: 'space-between'},
  totalRow: {flexDirection: 'row', justifyContent: 'space-between', paddingTop: vs(8)},
});
