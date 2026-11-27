import React from 'react';
import {StyleSheet, View} from 'react-native';
import {AppText, Card, Pill} from '../../components/ui';
import {inr, inrL, n} from '../../services/partnering';
import {ms, vs} from '../../theme';
import {RequestForm} from './helpers';
import {DataTable, StepTitle, SubHead} from './parts';

/** Step 4 — price, realisation, channel mix and benefits beyond new revenue. */
export default function StepRevenue({form}: {form: RequestForm}) {
  const {request, result, field} = form;
  // Walk-in, B2B and corporate mix must add up to exactly 100%.
  const mixTotal = n(request.rv.mw) + n(request.rv.mb) + n(request.rv.mc);

  return (
    <>
      <StepTitle num="04" title="Revenue model" sub="Realisation, mix and ramp-up" />
      <SubHead title="Price and realisation" sub="List price is not revenue. Realisation is what lands." />
      {field('Average revenue per patient (list)', 'rv.arpp', {
        u: '₹',
        h: 'Gross value of the tests an average patient buys',
      })}
      {field('B2B realisation', 'rv.b2br', {u: '%', h: 'Net rate on doctor / clinic referral'})}
      {field('Corporate realisation', 'rv.corp', {u: '%'})}
      {field('Annual growth after year 1', 'rv.g', {u: '%'})}
      {field('Walk-in / B2C mix', 'rv.mw', {u: '%'})}
      {field('B2B / referral mix', 'rv.mb', {u: '%'})}
      {field('Corporate & camp mix', 'rv.mc', {u: '%'})}
      <View style={styles.mix}>
        <Pill
          label={mixTotal === 100 ? 'MIX CHECK: 100% BALANCED' : `MIX CHECK: ${mixTotal}% — MUST BE 100`}
          tone={mixTotal === 100 ? 'ok' : 'bad'}
        />
      </View>
      {field('Home collection share of patients', 'rv.hcs', {u: '%'})}
      {field('Home collection charge', 'rv.hcc', {u: '₹'})}
      <Card tint={1} style={styles.card}>
        <AppText sm muted>
          Realised revenue per patient
        </AppText>
        <AppText xl>{inr(result.rpp)}</AppText>
        <AppText sm muted>
          {inr(n(request.rv.arpp))} list × {(100 * result.blend).toFixed(1)}% blended realisation
        </AppText>
      </Card>
      <SubHead
        title="Benefits beyond new revenue"
        sub="Cost the network stops incurring because this node exists. Leave at zero unless you can evidence it."
      />
      {field('Outsourcing / referral spend avoided per month', 'rv.out', {
        u: '₹',
        h: 'Tests currently sent out or railed to the hub that this node absorbs',
      })}
      {field('Logistics cost saved per month', 'rv.log', {
        u: '₹',
        h: 'Empty legs, courier and cold-chain cost removed from existing routes',
      })}
      <SubHead title="Revenue at steady state" />
      <DataTable
        rows={[
          ['Patients per day', result.ppd.toFixed(1) + ` × ${result.wd} days`],
          ['Realised revenue per patient', inr(result.rpp)],
          ['Monthly revenue at 100% ramp', inr(result.steadyRev)],
          ['Annualised run rate', inrL(12 * result.steadyRev)],
        ]}
        bold={[2]}
      />
    </>
  );
}

const styles = StyleSheet.create({
  mix: {marginBottom: vs(12)},
  card: {padding: ms(12)},
});
