import React from 'react';
import {ScrollView, StyleSheet, View} from 'react-native';
import {AppText} from '../../components/ui';
import {FS} from '../../services/camps';
import {colors, fs, ms, s, vs} from '../../theme';

type Props = {
  camp: any;
  /** Names of the positions that can approve, e.g. "ZSM / RSM" */
  approvers: string;
};

/** Horizontal strip of the seven stages a camp request moves through, from raised to results. */
export function CampChain({camp, approvers}: Props) {
  const stages: [string, string][] = [
    ['Raised', 'Salesperson'],
    ['Approval', approvers],
    ['Auditor', 'Checks availability'],
    ['Procurement', 'Buys what is missing'],
    ['Material Mgmt', 'Picks and packs'],
    ['Ready', 'For the camp'],
    ['Results', 'Actual figures'],
  ];

  // Index of the stage in progress (7 = everything done) and, when stalled, why.
  let current = 1;
  let problem = '';
  if (camp.st === 'Approved') {
    current = camp.fs === 'done' ? (camp.act ? 7 : 6) : 2 + FS.indexOf(camp.fs);
  } else if (camp.st === 'Changes requested') {
    current = 0;
    problem = 'Needs changes';
  } else if (camp.st === 'Rejected') {
    current = 1;
    problem = 'Rejected';
  }

  const materials: any[] = camp.mats || [];
  // Procurement is skipped when the auditor found every material in stock.
  const procurementSkipped =
    camp.st === 'Approved' &&
    materials.length > 0 &&
    materials.every(material => material.av === 'yes') &&
    (camp.fs === 'mm' || camp.fs === 'done');

  return (
    <ScrollView bounces={false} overScrollMode="never"
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.scroll}
      contentContainerStyle={styles.content}>
      {stages.map((stage, index) => {
        const done = index < current || current === 7;
        const active = index === current && current !== 7;
        const skipped = index === 3 && procurementSkipped;
        const caption = skipped
          ? 'Skipped'
          : active
          ? problem ||
            (camp.st === 'Pending'
              ? 'Waiting for decision'
              : camp.st === 'Approved'
              ? current === 6
                ? 'Record the actuals'
                : 'In progress'
              : 'With salesperson')
          : done
          ? 'Done'
          : stage[1];
        const [bg, fg] = skipped
          ? [colors.neutralPill, colors.mute]
          : done
          ? ['#DDF1E6', colors.ok]
          : active
          ? problem
            ? ['#F2DAD7', '#8A1F12']
            : [colors.goldSoft, '#6B4200']
          : [colors.white, colors.mute];
        return (
          <View
            key={stage[0]}
            style={[
              styles.stage,
              {backgroundColor: bg, borderColor: active ? (problem ? '#C0392B' : colors.gold) : colors.line},
            ]}>
            <View style={styles.badge}>
              <AppText sm bold color={fg}>
                {skipped ? '–' : done ? '✓' : index + 1}
              </AppText>
            </View>
            <AppText sm bold>
              {stage[0]}
            </AppText>
            <AppText sm muted style={styles.caption}>
              {caption}
            </AppText>
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {flexGrow: 0, marginBottom: vs(12)},
  content: {gap: ms(6)},
  stage: {width: s(118), padding: ms(10), borderRadius: ms(14), borderWidth: 1.5},
  badge: {
    width: s(24),
    height: s(24),
    borderRadius: 99,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: vs(4),
  },
  caption: {fontSize: fs(11.5)},
});
