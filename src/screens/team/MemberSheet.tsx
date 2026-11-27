import React from 'react';
import {StyleSheet, View} from 'react-native';
import {AppText, Button, Card, Sheet} from '../../components/ui';
import {colors, s, vs} from '../../theme';
import {MemberActions} from './MemberActions';
import {DUPLICATE_CODES, memberByNo, MEMBERS, reportsOf} from './teamUtils';

type Props = {
  /** The member to show; null hides the sheet. */
  member: any | null;
  onClose: () => void;
};

/** Team member details: ID, contact details, actions and assumed reporting lines. */
export function MemberSheet({member, onClose}: Props) {
  return (
    <Sheet
      visible={!!member}
      onClose={onClose}
      title={member ? member.name : ''}
      footer={<Button variant="outline" title="Close" onPress={onClose} />}>
      {member && <MemberDetails member={member} />}
    </Sheet>
  );
}

function MemberDetails({member}: {member: any}) {
  const boss = memberByNo(member.boss);
  const reports = reportsOf(member.n);
  const duplicate = DUPLICATE_CODES.has(member.code);
  const rows: [string, string][] = [
    ['Designation', member.role],
    ['Location', member.loc || 'Not set'],
    ['Phone', member.ph],
    ['Email', member.email === null ? 'Not set' : member.email || '—'],
  ];
  return (
    <>
      <AppText sm muted>
        {member.code}
        {duplicate ? ' · duplicate ID' : ''}
      </AppText>
      {duplicate && (
        <Card tint={1}>
          <AppText sm>
            This ID ({member.code}) is also used by{' '}
            {
              MEMBERS.find(
                other => other.code === member.code && other.n !== member.n,
              )?.name
            }
            . IDs should be unique.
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
      {member.n !== 1 && (
        <>
          <AppText mono sm muted bold style={styles.reportsTo}>
            REPORTS TO (ASSUMED)
          </AppText>
          <AppText>{boss?.name}</AppText>
        </>
      )}
      {reports.length > 0 && (
        <>
          <AppText mono sm muted bold style={styles.directReports}>
            DIRECT REPORTS (ASSUMED)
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
