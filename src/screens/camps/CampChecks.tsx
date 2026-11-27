import React from 'react';
import {StyleSheet, View} from 'react-native';
import {AppText} from '../../components/ui';
import {INR} from '../../services/camps';
import {colors, ms, s, vs} from '../../theme';
import {SectionCard} from './CampParts';

/** [level, heading, finding] where level is ok / warn / no. */
export type CampCheck = ['ok' | 'warn' | 'no', string, string];

const plural = (count: number) => (count > 1 ? 's' : '');

/**
 * Quick checks an approver would make. The price-floor check is only shown to
 * approvers, since base prices depend on the position they decide as.
 */
export function buildChecks(
  camp: any,
  fin: any,
  isApprover: boolean,
  floorOf: (line: any) => number | null,
): CampCheck[] {
  const checks: CampCheck[] = [];
  const materials: any[] = camp.mats || [];

  if (isApprover) {
    if (camp.type === 'free') {
      checks.push(['ok', 'Price floor', 'Free camp, no price floor']);
    } else {
      const below = camp.lines.filter((line: any) => {
        const floor = floorOf(line);
        return floor != null && line.cp < floor;
      });
      const noFloor = camp.lines.filter((line: any) => floorOf(line) == null);
      checks.push(
        below.length
          ? ['no', 'Price floor', below.length + ' line' + plural(below.length) + ' below your base price']
          : noFloor.length
          ? ['warn', 'Price floor', noFloor.length + ' line' + plural(noFloor.length) + ' with no base price on file']
          : ['ok', 'Price floor', 'Every camp price is at or above your base price'],
      );
    }
  }

  checks.push(
    fin.roi >= 50
      ? ['ok', 'Return on cost', 'ROI ' + fin.roi + '%, net ' + INR(fin.net)]
      : fin.roi >= 0
      ? ['warn', 'Return on cost', 'ROI is only ' + fin.roi + '%']
      : ['no', 'Return on cost', 'The camp loses ' + INR(-fin.net)],
  );

  const sampleYield = camp.footfall ? Math.round((camp.samples / camp.footfall) * 100) : 0;
  checks.push(
    sampleYield >= 30
      ? ['ok', 'Sample yield', sampleYield + '% of footfall gives a sample']
      : ['warn', 'Sample yield', 'Only ' + sampleYield + '% of footfall is expected to give a sample'],
  );
  checks.push(
    camp.perms.length
      ? ['ok', 'Permissions', camp.perms.length + ' in hand']
      : ['warn', 'Permissions', 'None in hand'],
  );
  checks.push(
    materials.length
      ? ['ok', 'Materials', materials.length + ' item' + plural(materials.length) + ' listed']
      : ['no', 'Materials', 'No materials listed'],
  );
  checks.push(
    camp.comp === 'High'
      ? ['warn', 'Competition', 'High competition nearby']
      : ['ok', 'Competition', camp.comp + ' competition'],
  );
  return checks;
}

const BADGE = {
  ok: {bg: '#DDF1E6', fg: colors.ok, mark: '✓'},
  warn: {bg: '#FCEBC8', fg: '#6B4200', mark: '!'},
  no: {bg: '#F2DAD7', fg: '#8A1F12', mark: '✕'},
};

/** "At a glance" card: how many checks are clear and the list of findings. */
export function CampChecksCard({checks}: {checks: CampCheck[]}) {
  const clear = checks.filter(check => check[0] === 'ok').length;
  const toCheck = checks.length - clear;
  return (
    <SectionCard title="At a glance" tag="Sample checks" icon="checkbox">
      <AppText sm style={styles.summary}>
        <AppText bold>{clear}</AppText> clear
        {toCheck ? (
          <AppText sm>
            {' · '}
            <AppText bold color={checks.some(check => check[0] === 'no') ? colors.bad : '#8A5A00'}>
              {toCheck}
            </AppText>{' '}
            to check
          </AppText>
        ) : null}
      </AppText>
      {checks.map(([level, heading, finding]) => {
        const badge = BADGE[level];
        return (
          <View key={heading} style={styles.row}>
            <View style={[styles.badge, {backgroundColor: badge.bg}]}>
              <AppText sm bold color={badge.fg}>
                {badge.mark}
              </AppText>
            </View>
            <View style={styles.flex}>
              <AppText sm bold>
                {heading}
              </AppText>
              <AppText sm muted>
                {finding}
              </AppText>
            </View>
          </View>
        );
      })}
    </SectionCard>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  summary: {marginBottom: vs(6)},
  row: {
    flexDirection: 'row',
    gap: ms(10),
    paddingVertical: vs(7),
    borderTopWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
  },
  badge: {
    width: s(24),
    height: s(24),
    borderRadius: 99,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
