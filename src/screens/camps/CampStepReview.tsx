import React from 'react';
import {StyleSheet, View} from 'react-native';
import {AppText} from '../../components/ui';
import {elig, INR, NUM, PN, tcd, TYN} from '../../services/camps';
import {ms, vs} from '../../theme';
import {DetailRows, FigureStrip} from './CampParts';
import {FormField, WizardStepProps} from './CampWizardBits';
import {dateRange} from './campHelpers';

/** Step 5: the figures, a summary of the request and who it goes to for approval. */
export function CampStepReview(wizard: WizardStepProps) {
  const {form, fin} = wizard;
  return (
    <>
      <FigureStrip
        rows={[
          ['Footfall', NUM(form.footfall)],
          ['Camp revenue', INR(fin.cv)],
          ['Follow-up potential', INR(fin.fu)],
          ['Total cost', INR(fin.cost)],
          ['Net · ROI', INR(fin.net) + ' · ' + fin.roi + '%', fin.net < 0 ? 'neg' : 'pos'],
        ]}
      />
      <View style={styles.gap} />
      <DetailRows
        rows={[
          ['Camp', form.title + ' · ' + (TYN[form.type] || '')],
          ['When', dateRange(form) + ' · ' + form.time],
          ['Where', form.venue + ', ' + form.area + ', ' + form.state],
          ['Organiser', form.org + ' · ' + form.contact],
          ['Materials', form.mats.map((material: any) => material.n + ' (' + NUM(material.q) + ')').join('; ')],
          [
            'Packages',
            form.lines
              .map(
                (line: any) =>
                  (tcd(line.n) ? tcd(line.n) + ' ' : '') + line.n + ' (' + INR(line.cp) + ' × ' + NUM(line.vol) + ')',
              )
              .join('; '),
          ],
        ]}
      />
      <View style={styles.note}>
        <AppText sm>
          This will go to{' '}
          <AppText sm bold>
            {elig(form)
              .map(position => PN[position])
              .join(' or ')}
          </AppText>{' '}
          for approval. After approval: Auditor reviews the materials, Procurement checks what must be bought, then
          Material Management picks and packs.
        </AppText>
      </View>
      <FormField wizard={wizard} name="note" label="Note to the approver (optional)" multiline />
    </>
  );
}

const styles = StyleSheet.create({
  gap: {height: vs(12)},
  note: {backgroundColor: '#F7F4EA', borderRadius: ms(12), padding: ms(12), marginVertical: vs(14)},
});
