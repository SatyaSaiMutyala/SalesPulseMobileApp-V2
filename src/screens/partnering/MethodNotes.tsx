import React from 'react';
import {StyleSheet, View} from 'react-native';
import {AppText, Card, SectionHeader} from '../../components/ui';
import {POL} from '../../services/partnering';
import {colors, ms, vs} from '../../theme';

function Explainer({title, text, tint}: {title: string; text: string; tint: number}) {
  return (
    <Card tint={tint} style={styles.card}>
      <AppText bold>{title}</AppText>
      <AppText sm>{text}</AppText>
    </Card>
  );
}

/** "How the numbers work" tab: the calculation chain and the review pitfalls. */
export default function MethodNotes() {
  const chain: [string, string][] = [
    ['Walk-in demand', 'doctors × prescriptions/day × pathology-advised % × capture %'],
    ['Host demand', 'host footfall/day × conversion %'],
    ['Total patients/day', 'walk-in + host + committed B2B + (camp patients/month ÷ working days)'],
    [
      'Realised revenue per patient',
      'list ARPP × (B2C% + B2B% × B2B realisation + corp% × corp realisation) + home-collection share × charge',
    ],
    [
      'Variable cost per patient',
      'reagent % of realised + logistics/sample + HC share × HC cost + partner share % + corporate overhead %',
    ],
    ['Contribution per patient', 'realised revenue − variable cost'],
    ['Monthly EBITDA', 'patients/day × working days × ramp factor × contribution + cost avoided − fixed opex'],
    ['Breakeven volume', '(fixed opex − cost avoided) ÷ (working days × contribution per patient)'],
    ['Depreciation', 'asset capex ÷ ' + POL.dep + ' months, straight line — expense lines carry none'],
    ['Cash tax', POL.tax + '% × (EBITDA − depreciation − losses carried forward from earlier months)'],
    ['Free cash flow', 'EBITDA − cash tax'],
    [
      'Cash flow series',
      'month 0 = −(capex + deposit + pre-op); month m = free cash flow; month ' +
        POL.hz +
        ' adds deposit + ' +
        POL.res +
        '% asset residual',
    ],
    ['Payback', 'first month where cumulative free cash flow ≥ 0, terminal value excluded'],
    ['IRR', 'monthly rate where NPV of the cash flow = 0, annualised as (1+r)¹² − 1'],
    ['NPV', 'discounted at (1.18)^(1/12) − 1 per month over ' + POL.hz + ' months'],
  ];

  return (
    <>
      <SectionHeader title="Why the module refuses a bare number" />
      <Card>
        <AppText sm>
          {
            'A request that says "we expect 80 patients a day" cannot be reviewed — only believed or disbelieved. The module therefore asks for the drivers behind the number and computes the number itself, so a reviewer can argue with a capture rate rather than with a conclusion.'
          }
        </AppText>
        <AppText sm style={styles.second}>
          Every figure below flows from what the raiser enters in steps 2 to 6. Nothing is benchmarked in from
          outside, and nothing financial is stored — it is recomputed from the inputs each time a screen is opened,
          so a change to policy cannot leave a stale payback behind.
        </AppText>
      </Card>
      <SectionHeader title="The chain" />
      <Card style={styles.card}>
        {chain.map((link, index) => (
          <View key={link[0]} style={[styles.link, {borderTopWidth: index ? 1 : 0}]}>
            <AppText sm bold>
              {link[0]}
            </AppText>
            <AppText sm mono muted>
              {link[1]}
            </AppText>
          </View>
        ))}
      </Card>
      <SectionHeader title="Two things worth knowing about the arithmetic" />
      <Explainer
        title="Terminal value is in IRR, not payback"
        text={`Month ${POL.hz} receives the refundable deposit plus ${POL.res}% residual on asset capex. That enters IRR and NPV, because it is real money recovered — but it is deliberately excluded from payback, which asks when trading returns the cash, not when the fittings are sold.`}
        tint={0}
      />
      <Explainer
        title="IRR can be undefined"
        text={
          'The rate is found by bisection over the cash flow. If the series never changes sign — a request that never returns the money — there is no rate to find and the module reports "—" rather than inventing one.'
        }
        tint={1}
      />
      <SectionHeader title="Three habits that break a case at review" />
      <Explainer
        title="Ramp optimism"
        text="Assuming 85% of steady state by month 4. Our own centres take eight to ten months. The module carries the ramp explicitly so it can be challenged."
        tint={2}
      />
      <Explainer
        title="List price as revenue"
        text="Half of a typical centre's volume is referral business at 55–65% realisation. Using list ARPP overstates revenue by about a fifth."
        tint={3}
      />
      <Explainer
        title="Silent cannibalisation"
        text="A new node inside 6 km of an existing one moves volume rather than creating it. Unstated, it turns a network gain into a network cost."
        tint={0}
      />
    </>
  );
}

const styles = StyleSheet.create({
  card: {padding: ms(12)},
  second: {marginTop: vs(8)},
  link: {paddingVertical: vs(7), borderColor: colors.line},
});
