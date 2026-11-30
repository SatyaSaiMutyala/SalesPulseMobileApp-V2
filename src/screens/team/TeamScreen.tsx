import React, {useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {
  AppText,
  Button,
  Card,
  ChoiceChips,
  EmptyState,
  Grid,
  Kpi,
  Pill,
  Screen,
  SearchBar,
  Segmented,
  Sheet,
  Skeleton,
} from '../../components/ui';
import {useTeamInfiniteQuery, useTeamTreeQuery} from '../../features/team/teamApi';
import type {TeamMember, TeamStats} from '../../features/team/teamApi';
import {useDebounced} from '../../hooks/useDebounced';
import {usePagedList} from '../../hooks/usePagedList';
import {colors, ms, s, vs} from '../../theme';
import {HierarchyNode} from './HierarchyNode';
import {MemberActions} from './MemberActions';
import {MemberSheet} from './MemberSheet';
import {avatarColor, initialsOf, rootsOf} from './teamUtils';

const PAGE_SIZE = 30;
const NO_STATS: TeamStats = {total: 0, shown: 0, roles: 0, missing: 0, duplicates: 0};
const NO_MEMBERS: TeamMember[] = [];
const NO_LIST: string[] = [];

/**
 * My Team: the member directory (list or cards) and the reporting hierarchy.
 * Read from the server (features/team/teamApi.ts): the team itself is kept on the website.
 */
export default function TeamScreen() {
  const navigation = useNavigation<any>();
  const [tab, setTab] = useState('t');
  const [layout, setLayout] = useState<'l' | 'g'>('l');
  const [query, setQuery] = useState('');
  const [role, setRole] = useState('');
  const [location, setLocation] = useState('');
  /** '' | 'miss' (missing details) | 'dup' (duplicate IDs) — set by tapping the KPI tiles. */
  const [flag, setFlag] = useState('');
  const [selected, setSelected] = useState<TeamMember | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  /** Members whose direct reports are hidden in the hierarchy (everything is open to start with). */
  const [collapsed, setCollapsed] = useState<Set<number>>(() => new Set());

  // The server is asked once typing pauses; it searches the whole team, not only the rows loaded.
  const search = useDebounced(query.trim(), 400);
  const list = usePagedList<TeamMember>(useTeamInfiniteQuery as any, {
    per_page: PAGE_SIZE,
    search,
    filter: {role: role || undefined, location: location || undefined, flag: flag || undefined},
  });
  const treeQuery = useTeamTreeQuery();
  const members = treeQuery.data || NO_MEMBERS;

  const visible = list.rows;
  const stats = (list.stats as TeamStats | undefined) || NO_STATS;
  const roles = list.options?.roles || NO_LIST;
  const locations = list.options?.locations || NO_LIST;
  const left = Math.max(0, list.total - visible.length);
  const activeFilters = [role, location].filter(Boolean).length;
  const roots = rootsOf(members);
  // HierarchyNode takes the set of open members.
  const expanded = new Set(members.map(member => member.n).filter(n => !collapsed.has(n)));

  const toggleExpanded = (n: number) => {
    const nextSet = new Set(collapsed);
    if (nextSet.has(n)) {
      nextSet.delete(n);
    } else {
      nextSet.add(n);
    }
    setCollapsed(nextSet);
  };

  return (
    <Screen
      title="My Team"
      subtitle={`${stats.shown} of ${stats.total} in your team`}
      back
      // Real data from the server, so no "SAMPLE DATA" marker.
      sample={false}
      onRefresh={() => {
        list.refresh();
        treeQuery.refetch();
      }}
      refreshing={list.isRefreshing}
      onBack={() => navigation.goBack()}>
      <Grid>
        <Kpi
          label="Members shown"
          value={list.isLoading ? '…' : String(stats.shown)}
          sub={`of ${stats.total} in your team`}
          tint={0}
        />
        <Kpi
          label="Roles"
          value={String(stats.roles)}
          sub="distinct designations"
          tint={2}
        />
        <Kpi
          label="Missing details"
          value={String(stats.missing)}
          sub="no location or email"
          tint={3}
          onPress={() => setFlag(flag === 'miss' ? '' : 'miss')}
        />
        <Kpi
          label="Duplicate IDs"
          value={String(stats.duplicates)}
          sub="same employee ID twice"
          tint={1}
          onPress={() => setFlag(flag === 'dup' ? '' : 'dup')}
        />
      </Grid>

      {!!flag && (
        <Card tint={1} style={styles.notice}>
          <AppText sm bold color={colors.warn}>
            {`Showing only ${flag === 'miss' ? 'members with missing details' : 'duplicate IDs'}. Tap the card again to clear.`}
          </AppText>
        </Card>
      )}

      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          {key: 't', label: 'My Team'},
          {key: 'h', label: 'My Hierarchy'},
        ]}
      />

      {tab === 't' && (
        <>
          <SearchBar
            value={query}
            onChangeText={setQuery}
            placeholder="Name, ID, location or phone"
          />
          <View style={styles.toolbar}>
            <Button
              small
              variant="outline"
              icon="options"
              title={activeFilters ? `Filters (${activeFilters})` : 'Filters'}
              onPress={() => setFiltersOpen(true)}
            />
            <Button
              small
              variant="outline"
              icon={layout === 'l' ? 'grid' : 'list'}
              title={layout === 'l' ? 'Cards' : 'List'}
              onPress={() => setLayout(layout === 'l' ? 'g' : 'l')}
            />
            <Button
              small
              variant="outline"
              title="Reset"
              onPress={() => {
                setQuery('');
                setRole('');
                setLocation('');
                setFlag('');
              }}
            />
          </View>

          {list.isLoading ? (
            <Skeleton kind="rows" />
          ) : list.error && !visible.length ? (
            <EmptyState text={list.error.message} />
          ) : !visible.length ? (
            <EmptyState text="No team members match. Try changing the filters." />
          ) : layout === 'l' ? (
            <Card style={styles.listCard}>
              {visible.map((member, index) => (
                <Pressable
                  key={member.n}
                  onPress={() => setSelected(member)}
                  style={[styles.listRow, index > 0 && styles.listRowDivider]}>
                  <AppText sm muted style={styles.listNo}>
                    {member.n}
                  </AppText>
                  <View style={styles.flex}>
                    <AppText bold>{member.name}</AppText>
                    <AppText sm muted>
                      {[member.code + (member.dup ? ' · duplicate' : ''), member.role].filter(Boolean).join(' · ')}
                    </AppText>
                    <AppText sm muted>
                      {[member.loc || 'Location not set', member.ph].filter(Boolean).join(' · ')}
                    </AppText>
                  </View>
                </Pressable>
              ))}
            </Card>
          ) : (
            visible.map(member => (
              <Card
                key={member.n}
                onPress={() => setSelected(member)}
                style={styles.memberCard}>
                <View style={styles.memberHead}>
                  <View
                    style={[
                      styles.avatar,
                      {backgroundColor: avatarColor(member.name)},
                    ]}>
                    <AppText bold color={colors.white}>
                      {initialsOf(member.name)}
                    </AppText>
                  </View>
                  <View style={styles.flex}>
                    <AppText bold>{member.name}</AppText>
                    <AppText sm muted>
                      {[member.code, member.role].filter(Boolean).join(' · ')}
                    </AppText>
                  </View>
                </View>
                <View style={styles.memberFoot}>
                  <AppText sm>{member.loc || 'Location not set'}</AppText>
                  <MemberActions member={member} />
                </View>
                {(member.missing || member.dup) && (
                  <View style={styles.flags}>
                    {member.missing && <Pill label="Missing details" tone="warn" />}
                    {member.dup && <Pill label="Duplicate ID" tone="bad" />}
                  </View>
                )}
              </Card>
            ))
          )}

          {left > 0 && (
            <View style={styles.more}>
              <Button
                variant="outline"
                title={list.isLoadingMore ? 'Loading…' : `Show more (${left} left)`}
                disabled={list.isLoadingMore}
                onPress={list.loadMore}
              />
            </View>
          )}
          <AppText sm muted style={styles.footnote}>
            {`Showing ${visible.length} of ${stats.total} members`}
          </AppText>
        </>
      )}

      {tab === 'h' && (
        <>
          {treeQuery.isLoading ? (
            <Skeleton kind="rows" count={5} />
          ) : roots.length ? (
            <Card>
              {roots.map(root => (
                <HierarchyNode
                  key={root.n}
                  member={root}
                  members={members}
                  depth={0}
                  expanded={expanded}
                  onToggle={toggleExpanded}
                  onOpen={setSelected}
                />
              ))}
            </Card>
          ) : (
            <EmptyState text="No team members yet. The hierarchy appears once the team is set up on the website." />
          )}
        </>
      )}

      <Sheet
        visible={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        title="Filters"
        footer={
          <>
            <Button
              variant="outline"
              title="Reset"
              onPress={() => {
                setRole('');
                setLocation('');
              }}
            />
            <Button title="Apply" onPress={() => setFiltersOpen(false)} />
          </>
        }>
        <ChoiceChips
          label="Designation"
          value={role}
          onChange={option => setRole(role === option ? '' : option)}
          options={roles}
        />
        <ChoiceChips
          label="Location"
          value={location}
          onChange={option => setLocation(location === option ? '' : option)}
          options={locations}
        />
      </Sheet>

      <MemberSheet member={selected} members={members} onClose={() => setSelected(null)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  notice: {padding: ms(10)},
  toolbar: {flexDirection: 'row', gap: ms(8), marginBottom: vs(12)},
  more: {flexDirection: 'row', marginTop: vs(8)},
  listCard: {padding: 0, overflow: 'hidden'},
  listRow: {
    padding: ms(12),
    borderColor: colors.line,
    flexDirection: 'row',
    gap: ms(10),
    alignItems: 'center',
  },
  listRowDivider: {borderTopWidth: 1},
  listNo: {width: s(18)},
  memberCard: {padding: ms(14)},
  memberHead: {flexDirection: 'row', gap: ms(12), alignItems: 'center'},
  avatar: {
    width: s(44),
    height: s(44),
    borderRadius: s(22),
    alignItems: 'center',
    justifyContent: 'center',
  },
  memberFoot: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: vs(10),
  },
  flags: {flexDirection: 'row', gap: ms(6), marginTop: vs(8)},
  footnote: {marginTop: vs(6)},
});
