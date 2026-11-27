import React from 'react';
import {StyleSheet, View} from 'react-native';
import {AppText} from '../../components/ui';
import {days, INR, NUM, tn} from '../../services/camps';
import {colors, vs} from '../../theme';
import {DetailRows, SectionCard} from './CampParts';
import {dateRange} from './campHelpers';

/** "Camp details" and "Potential" cards. */
export function CampOverviewCards({camp}: {camp: any}) {
  return (
    <>
      <SectionCard title="Camp details" icon="business">
        <DetailRows
          rows={[
            ['Purpose', camp.purpose],
            ['Organiser', camp.org, `${camp.orgt} · ${camp.contact}, ${camp.phone}`],
            ['Dates and timing', dateRange(camp) + ' · ' + camp.time],
            ['Venue', camp.venue, camp.addr],
            ['Area', camp.area + ', ' + camp.state],
          ]}
        />
      </SectionCard>
      <SectionCard title="Potential" icon="trending-up">
        <DetailRows
          rows={[
            ['Catchment', NUM(camp.catch) + ' people nearby'],
            ['Expected footfall', NUM(camp.footfall) + ' people, ' + NUM(camp.samples) + ' samples'],
            ['Competition', camp.comp],
            ['Earlier camp here', camp.past + (camp.pastn ? '. ' + camp.pastn : '')],
            ...(camp.note ? [["Salesperson's note", camp.note]] : []),
          ]}
        />
      </SectionCard>
    </>
  );
}

type PackagesProps = {
  camp: any;
  isApprover: boolean;
  /** Base price of a line for the position the approver decides as (null when none is on file) */
  floorOf: (line: any) => number | null;
};

/** "Packages and price": each line's listed and camp price; approvers also see their base price. */
export function CampPackagesCard({camp, isApprover, floorOf}: PackagesProps) {
  return (
    <SectionCard title="Packages and price" icon="cube">
      {camp.lines.map((line: any, index: number) => {
        const floor = isApprover ? floorOf(line) : undefined;
        return (
          <View key={line.n} style={[styles.line, {borderTopWidth: index ? 1 : 0}]}>
            <AppText sm bold>
              {tn(line.n)}
            </AppText>
            <AppText sm>
              Listed {INR(line.lp)} · camp price{' '}
              <AppText sm bold>
                {INR(line.cp)}
              </AppText>{' '}
              · {line.lp ? Math.round(100 * (1 - line.cp / line.lp)) : 0}% off
            </AppText>
            <AppText sm muted>
              Expected {NUM(line.vol)} · revenue {INR(line.cp * line.vol)}
            </AppText>
            {isApprover &&
              (camp.type === 'free' ? (
                <AppText sm muted>
                  Your base price: n/a, free camp
                </AppText>
              ) : floor == null ? (
                <AppText sm muted>
                  No base price on file
                </AppText>
              ) : (
                <AppText sm bold color={line.cp < floor ? colors.bad : colors.ok}>
                  Your base price {INR(floor)}
                </AppText>
              ))}
          </View>
        );
      })}
      <AppText sm muted style={styles.paidBy}>
        Paid by: {camp.pay}
      </AppText>
    </SectionCard>
  );
}

/** "Resources and cost", and the approver's conditions when there are any. */
export function CampCostCards({camp, fin}: {camp: any; fin: any}) {
  const dayCount = days(camp);
  return (
    <>
      <SectionCard title="Resources and cost" icon="people">
        <DetailRows
          rows={[
            [
              'Team',
              `${camp.staff} people × ${INR(camp.rate)} a day × ${dayCount} day${dayCount > 1 ? 's' : ''} = ${INR(
                fin.stf,
              )}`,
            ],
            ['Consumables', `${INR(camp.cons)} × ${NUM(camp.samples)} samples = ${INR(fin.con)}`],
            ['Transport', INR(camp.trans)],
            ['Banners and material', INR(camp.coll)],
            ['Venue fee / permits', INR(camp.fee)],
            ['Other', INR(camp.oth)],
            ['Total cost', INR(fin.cost)],
            ['Samples go to', camp.lab],
            ['Permissions', camp.perms.length ? camp.perms.join(', ') : 'None needed'],
          ]}
        />
      </SectionCard>
      {!!camp.cond && (
        <SectionCard title="Approval conditions" icon="document-text">
          <AppText bold sm>
            {camp.cond}
          </AppText>
          <AppText sm muted style={styles.setBy}>
            Set by {camp.condBy || 'the approver'}
            {camp.st === 'Conditionally approved' ? '. Waiting for the salesperson to accept.' : ''}
          </AppText>
        </SectionCard>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  line: {paddingVertical: vs(8), borderColor: colors.line},
  paidBy: {marginTop: vs(8)},
  setBy: {marginTop: vs(6)},
});
