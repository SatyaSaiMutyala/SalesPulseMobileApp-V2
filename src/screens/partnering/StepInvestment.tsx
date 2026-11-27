import React from 'react';
import {StyleSheet} from 'react-native';
import {AppText, Card, Grid, Kpi} from '../../components/ui';
import {inr, inrL, n} from '../../services/partnering';
import {ms} from '../../theme';
import {RequestForm} from './helpers';
import LineItems from './LineItems';
import {Note, StepTitle, SubHead} from './parts';

/** Step 5 — capex schedule, deposit and pre-operative cost. */
export default function StepInvestment({form}: {form: RequestForm}) {
  const {request, result, format, field} = form;
  return (
    <>
      <StepTitle num="05" title="Investment" sub="Capex schedule, deposit and pre-operative cost" />
      <SubHead
        title="Capital expenditure"
        sub={`A ${format[1]} costing checklist. Enter the amount you actually hold a quote for; delete any line that does not apply.`}
      />
      <LineItems form={form} listKey="cx" />
      <Note text="Mark a line Asset only if it is capitalised and redeployable — assets carry a 25% residual value into the month-36 terminal value. Licences, marketing and trial runs are expenses and carry none." />
      <SubHead title="Other cash at risk" />
      {field('Refundable deposit', 'dep', {u: '₹', h: 'Recovered in full at month 36 in the cash model'})}
      {field('Pre-operative expenses', 'pre', {u: '₹', h: 'Rent and salary before go-live, trial runs, travel'})}
      <Card tint={1} style={styles.card}>
        <AppText sm muted>
          Total cash committed
        </AppText>
        <AppText xl>{inr(result.inv)}</AppText>
        <AppText sm muted>
          {inr(result.capex)} capex + {inr(n(request.dep))} deposit + {inr(n(request.pre))} pre-op
        </AppText>
      </Card>
      <SubHead title="Capital efficiency" />
      <Grid>
        <Kpi
          label="Capex per patient / day"
          value={result.ppd > 0 ? inr(result.inv / result.ppd) : '—'}
          sub="Lower is better. Compare against the format benchmark in Investment Policy."
          tint={0}
        />
        <Kpi
          label="Asset capex (redeployable)"
          value={inrL(result.asset)}
          sub={
            result.capex > 0
              ? Math.round((result.asset / result.capex) * 100) +
                '% of capex; ' +
                inr(result.resid) +
                ' residual at month 36'
              : ''
          }
          tint={2}
        />
        <Kpi
          label="Cash recoverable on exit"
          value={inrL(result.rec)}
          sub="Deposit refund plus asset residual"
          tint={1}
        />
      </Grid>
    </>
  );
}

const styles = StyleSheet.create({
  card: {padding: ms(12)},
});
