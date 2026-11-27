import React from 'react';
import {ChoiceChips} from '../../components/ui';
import {RequestForm} from './helpers';
import {StepTitle, SubHead} from './parts';

/** Step 2 — catchment size and prescriber base. */
export default function StepCatchment({form}: {form: RequestForm}) {
  const {request, readOnly, setPath, field} = form;
  return (
    <>
      <StepTitle num="02" title="Catchment" sub="The market this node will serve" />
      <SubHead
        title="Catchment size"
        sub="Every figure must be traceable to a survey, a walk or a public source. Name it in step 7."
      />
      {field('Catchment radius', 'ct.radius', {u: 'km'})}
      {field('Population in radius', 'ct.pop', {u: 'ppl'})}
      {field('Households', 'ct.hh')}
      <ChoiceChips
        label="Socio-economic profile"
        value={request.ct.ses}
        onChange={option => {
          if (!readOnly) {
            setPath('ct.ses', option);
          }
        }}
        options={['A', 'B', 'C', 'D']}
      />
      <SubHead
        title="Prescriber base"
        sub="The engine that generates walk-ins. Count them; do not estimate them."
      />
      {field('Practising doctors', 'ct.docs', {h: 'Counted clinic-by-clinic within the radius'})}
      {field('Clinics / polyclinics', 'ct.clinics')}
      {field('Pharmacies', 'ct.pharm')}
      {field('Hospitals / nursing homes', 'ct.hosp')}
      {field('Total beds in catchment', 'ct.beds')}
      {field('Competing collection points', 'ct.comp')}
      {field('Nearest TrustLab node', 'ct.near', {u: 'km'})}
      {field('Expected cannibalisation', 'ct.cannib', {
        u: '%',
        h: 'Share of the new volume that shifts from an existing TrustLab node',
      })}
      {field('Competitors — name them', 'ct.names', {
        t: 'text',
        ph: 'Names of the labs and collection points in the radius',
      })}
    </>
  );
}
