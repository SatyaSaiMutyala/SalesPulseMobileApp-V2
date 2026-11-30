import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {AppText, Icon} from '../../components/ui';
import type {TeamMember} from '../../features/team/teamApi';
import {colors, ms, s, vs} from '../../theme';
import {avatarColor, initialsOf, reportsOf} from './teamUtils';

type Props = {
  member: TeamMember;
  /** Every member, to find who reports to this one. */
  members: TeamMember[];
  /** 0 for the root; each level is indented and gets a guide line. */
  depth: number;
  /** Member numbers whose direct reports are shown. */
  expanded: Set<number>;
  onToggle: (n: number) => void;
  onOpen: (member: TeamMember) => void;
};

/** One person in the reporting tree, followed by their reports when expanded. */
export function HierarchyNode({
  member,
  members,
  depth,
  expanded,
  onToggle,
  onOpen,
}: Props) {
  const reports = reportsOf(members, member.n);
  const open = expanded.has(member.n);
  return (
    <View style={depth ? styles.indent : undefined}>
      <Pressable
        onPress={() => onOpen(member)}
        style={[styles.row, !!depth && styles.rowNested]}>
        <View
          style={[
            styles.avatar,
            {
              backgroundColor:
                !member.boss ? '#2A6A4E' : avatarColor(member.name),
            },
          ]}>
          <AppText sm bold color={colors.white}>
            {initialsOf(member.name)}
          </AppText>
        </View>
        <View style={styles.flex}>
          <AppText bold>{member.name}</AppText>
          <AppText sm muted>
            {member.role}
            {member.loc ? ' · ' + member.loc : ''}
          </AppText>
        </View>
        {reports.length > 0 && (
          <Pressable hitSlop={10} onPress={() => onToggle(member.n)}>
            <View style={styles.toggle}>
              <AppText sm bold color={colors.green}>
                {reports.length}
              </AppText>
              <Icon
                name={open ? 'chevron-up' : 'chevron-down'}
                color={colors.green}
                size={20}
              />
            </View>
          </Pressable>
        )}
      </Pressable>
      {open &&
        reports.map(report => (
          <HierarchyNode
            key={report.n}
            member={report}
            members={members}
            depth={depth + 1}
            expanded={expanded}
            onToggle={onToggle}
            onOpen={onOpen}
          />
        ))}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  indent: {marginLeft: s(16)},
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ms(10),
    paddingVertical: vs(8),
    borderColor: colors.line,
  },
  rowNested: {borderLeftWidth: 2, paddingLeft: s(8)},
  avatar: {
    width: s(36),
    height: s(36),
    borderRadius: s(18),
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggle: {flexDirection: 'row', alignItems: 'center', gap: ms(2)},
});
