import React from 'react';
import {StyleSheet, View} from 'react-native';
import {AppText, Button, Card, Sheet} from '../../components/ui';
import type {TeamMember} from '../../features/team/teamApi';
import {colors, s, vs} from '../../theme';
import {MemberActions} from './MemberActions';
import {memberByNo, reportsOf} from './teamUtils';

type Props = {
  /** The member to show; null hides the sheet. */
  member: TeamMember | null;
  /** Every member, for the reporting lines. */
  members: TeamMember[];
  onClose: () => void;
};

/** Team member details: ID, contact details, actions and assumed reporting lines. */
export function MemberSheet({member, members, onClose}: Props) {
  return (
    <Sheet
      visible={!!member}
      onClose={onClose}
      title={member ? member.name : ''}
      footer={<Button variant="outline" title="Close" onPress={onClose} />}>
      {member && <MemberDetails member={member} members={members} />}
    </Sheet>
  );
}

function MemberDetails({member, members}: {member: TeamMember; members: TeamMember[]}) {
  // The tree knows the reporting lines (a manager given by code is resolved there).
  const inTree = memberByNo(members, member.n) || member;
  const boss = inTree.boss ? memberByNo(members, inTree.boss) : undefined;
  const reports = reportsOf(members, member.n);
  const duplicate = member.dup;
  const twin = members.find(other => other.n !== member.n && !!member.code && other.code.toUpperCase() === member.code.toUpperCase());
  const rows: [string, string][] = [
    ['Designation', member.role],
    ['Location', member.loc || 'Not set'],
    ['Phone', member.ph || 'Not set'],
    ['Email', member.email === null ? 'Not set' : member.email || '—'],
  ];
  return (
    <>
      <AppText sm muted>
        {(member.code || 'No employee ID') + (duplicate ? ' · duplicate ID' : '')}
      </AppText>
      {duplicate && (
        <Card tint={1}>
          <AppText sm>
            {`This ID (${member.code}) is also used by ${twin ? twin.name : 'another member'}. IDs should be unique.`}
          </AppText>
        </Card>
      )}
      {rows.map(([label, value]) => (
        <View key={label} style={styles.row}>
          <AppText sm muted style={styles.rowLabel}>
            {label}
          </AppText>
          <AppText sm style={styles.flex}>
            {value}
          </AppText>
        </View>
      ))}
      <View style={styles.actions}>
        <MemberActions member={member} />
      </View>
      {!!boss && (
        <>
          <AppText mono sm muted bold style={styles.reportsTo}>
            REPORTS TO
          </AppText>
          <AppText>{boss.name}</AppText>
        </>
      )}
      {reports.length > 0 && (
        <>
          <AppText mono sm muted bold style={styles.directReports}>
            DIRECT REPORTS
          </AppText>
          {reports.map(report => (
            <AppText key={report.n}>{report.name}</AppText>
          ))}
        </>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  row: {
    flexDirection: 'row',
    paddingVertical: vs(7),
    borderTopWidth: 1,
    borderColor: colors.line,
  },
  rowLabel: {width: s(96)},
  actions: {marginVertical: vs(10)},
  reportsTo: {marginTop: vs(6)},
  directReports: {marginTop: vs(10)},
});
