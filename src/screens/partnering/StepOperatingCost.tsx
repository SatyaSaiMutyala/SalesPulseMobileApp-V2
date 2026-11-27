import React from 'react';
import {inr} from '../../services/partnering';
import {RequestForm} from './helpers';
import LineItems from './LineItems';
import {DataTable, Note, StepTitle, SubHead} from './parts';

/** Step 6 — fixed monthly cost, variable cost per patient and the unit economics. */
export default function StepOperatingCost({form}: {form: RequestForm}) {
  const {result, field} = form;
  const unitLines: [string, number][] = [
    ['Realised revenue per patient', result.rpp],
    ['Less: reagents & hub processing', -result.cT],
    ['Less: logistics per sample', -result.cL],
    ['Less: home collection cost', -result.cH],
    ['Less: partner revenue share', -result.cP],
    ['Less: corporate & hub overhead', -result.cO],
    ['Contribution per patient', result.con],
  ];

  return (
    <>
      <StepTitle num="06" title="Operating cost" sub="Fixed monthly cost and variable cost per patient" />
      <SubHead title="Fixed monthly operating cost" sub="Charged in full from month 1, whatever the ramp." />
      <LineItems form={form} listKey="ox" />
      <SubHead title="Variable cost per patient" />
      {field('Test cost — reagents & hub processing', 'vc.test', {
        u: '%',
        h: 'Inter-unit charge for processing the sample, as a share of realised revenue',
      })}
      {field('Logistics per sample', 'vc.log', {u: '₹'})}
      {field('Partner / franchise revenue share', 'vc.part', {
        u: '%',
        h: 'Zero for a company-owned node on a plain lease',
      })}
      {field('Home collection cost per visit', 'vc.hc', {u: '₹'})}
      {field('Corporate & hub overhead allocation', 'vc.ovh', {
        u: '%',
        h: 'Share of central cost this node carries',
      })}
      <SubHead title="Unit economics" />
      <DataTable
        bold={[6]}
        rows={unitLines.map(([label, amount]) => [
          label,
          (amount < 0 ? '-' : '') + inr(Math.abs(amount)),
          result.rpp > 0 ? ((Math.abs(amount) / result.rpp) * 100).toFixed(1) + '%' : '',
        ])}
      />
      <Note
        kind="g"
        text={`Breakeven volume. Fixed cost of ${inr(result.fixed - result.ben)} (net of cost avoided) divided by ${inr(
          result.con,
        )} contribution over ${result.wd} working days needs ${
          result.bePpd === null ? 'more than any volume' : result.bePpd + ' patients a day'
        }. The plan carries ${Math.round(result.ppd)}.`}
      />
    </>
  );
}
