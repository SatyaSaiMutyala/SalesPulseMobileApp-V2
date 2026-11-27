import React from 'react';
import {StyleSheet, View} from 'react-native';
import {AppText, Card, Grid, Kpi, SectionHeader} from '../../components/ui';
import {FM, POL} from '../../services/partnering';
import {colors, ms, vs} from '../../theme';
import {inrCr} from './helpers';
import {Note} from './parts';

const SCORE_PARTS: [string, number, string][] = [
  [
    'Financial',
    40,
    'Payback against the format gate (15), IRR against the hurdle (10), year-3 EBITDA margin (10), NPV relative to capital committed (5)',
  ],
  [
    'Market & catchment',
    25,
    'Prescriber base counted (8), population in radius (7), competitive intensity (5), cannibalisation of existing nodes (5)',
  ],
  [
    'Strategic fit',
    20,
    'Network fit, turnaround gain, institutional pull, brand visibility — 5 each, selected by the raiser and challenged at review',
  ],
  [
    'Risk & execution',
    15,
    'Lock-in terms (4), staffing readiness (4), regulatory readiness (4), capital exposure on exit (3)',
  ],
];

const AUTHORITY: [string, string, string][] = [
  [
    'Raiser',
    'Sales / BD',
    'Is the demand build honest, and is every figure traceable to something I did or saw?',
  ],
  [
    'CGO — Commercial',
    'Sai Eswar Mahankali · CEO',
    'Is this catchment real, is the capture rate defensible against our own history, and does the network gain more than the cannibalised node loses?',
  ],
  [
    'CFO — Finance',
    'Shuvam Dogra · Assistant Vice President',
    'Are capex and opex verified against actuals from comparable nodes? Do payback, IRR, NPV and margin hold? Is the deposit secured?',
  ],
  [
    'CMD — Sanction',
    'Venkata Suman · CMD',
    'Sole authority to commit capital. Sanction, sanction with conditions, or decline — recorded with the reason.',
  ],
];

/** "Investment policy" tab: hurdle rates, gates by format, score composition, approval authority. */
export default function PolicyBook() {
  const hurdles: [string, string, string][] = [
    ['Cost of capital', POL.coc + '%', 'Discount rate for NPV, per annum'],
    ['IRR hurdle', POL.irr + '%', 'Cost of capital plus execution risk premium'],
    ['Year-3 EBITDA margin', POL.y3 + '%', 'Floor for a node to be worth running'],
    ['Appraisal horizon', POL.hz + ' mo', 'With deposit and ' + POL.res + '% asset residual as terminal value'],
    ['Cash tax', POL.tax + '%', 'On EBITDA less depreciation, losses carried forward'],
    ['Depreciation life', POL.dep + ' mo', 'Straight line on asset capex only'],
    ['Asset residual', POL.res + '%', 'Of asset capex, recovered at month ' + POL.hz],
    ['Justification minimum', String(POL.just), 'Characters per block, all ten mandatory'],
  ];

  return (
    <>
      <Note text="These thresholds are the module's configuration, not a statute. They are set here so that every request is measured the same way; the CMD may sanction against a waiver, and each waiver is recorded on the request." />
      <SectionHeader title="Hurdle rates" />
      <Grid>
        {hurdles.map((hurdle, index) => (
          <Kpi key={hurdle[0]} label={hurdle[0]} value={hurdle[1]} sub={hurdle[2]} tint={index} />
        ))}
      </Grid>
      <SectionHeader title="Gates by format" />
      {FM.map(format => (
        <Card key={format[0]} style={styles.card}>
          <AppText bold>
            <AppText bold color={colors.green}>
              {format[0]}
            </AppText>
            {'  '}
            {format[1]}
          </AppText>
          <AppText sm muted>
            {format[6]}
          </AppText>
          <AppText sm style={styles.gates}>
            Payback ≤ {format[3]} mo · EBITDA breakeven ≤ {format[4]} mo · indicative capex {inrCr(format[5])}
          </AppText>
        </Card>
      ))}
      <SectionHeader title={`Score composition · out of 100, below ${POL.min} should not be submitted`} />
      {SCORE_PARTS.map(part => (
        <Card key={part[0]} style={styles.card}>
          <View style={styles.between}>
            <AppText bold>{part[0]}</AppText>
            <AppText bold>{part[1]}</AppText>
          </View>
          <AppText sm muted>
            {part[2]}
          </AppText>
        </Card>
      ))}
      <SectionHeader title="Approval authority" />
      {AUTHORITY.map(holder => (
        <Card key={holder[0]} style={styles.card}>
          <AppText bold>{holder[0]}</AppText>
          <AppText sm bold color={colors.green}>
            {holder[1]}
          </AppText>
          <AppText sm muted>
            {holder[2]}
          </AppText>
        </Card>
      ))}
      <AppText sm muted>
        Hurdle rates, gates, indicative capex and approval holders are read from the live Capex Desk policy. Scoring
        points inside each dimension are placeholders until Finance confirms them.
      </AppText>
    </>
  );
}

const styles = StyleSheet.create({
  card: {padding: ms(12)},
  gates: {marginTop: vs(4)},
  between: {flexDirection: 'row', justifyContent: 'space-between'},
});
