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
} from '../../components/ui';
import {colors, ms, s, vs} from '../../theme';
import {HierarchyNode} from './HierarchyNode';
import {MemberActions} from './MemberActions';
import {MemberSheet} from './MemberSheet';
import {
  avatarColor,
  DUPLICATE_CODES,
  hasMissingDetails,
  initialsOf,
  MEMBERS,
} from './teamUtils';

/** My Team: member directory (list or cards) and the assumed reporting hierarchy. */
export default function TeamScreen() {
  const navigation = useNavigation<any>();
  const [tab, setTab] = useState('t');
  const [layout, setLayout] = useState<'l' | 'g'>('l');
  const [query, setQuery] = useState('');
  const [role, setRole] = useState('');
  const [location, setLocation] = useState('');
  /** '' | 'miss' (missing details) | 'dup' (duplicate IDs) — set by tapping the KPI tiles. */
  const [flag, setFlag] = useState('');
  const [selected, setSelected] = useState<any | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [expanded, setExpanded] = useState<Set<number>>(
    () => new Set([1, 2, 4, 6, 8]),
  );

  const needle = query.trim().toLowerCase();
  const visible = MEMBERS.filter(
    member =>
      (!needle ||
        (
          member.name +
          member.code +
          (member.loc || '') +
          member.ph +
          member.role
        )
          .toLowerCase()
          .includes(needle)) &&
      (!role || member.role === role) &&
      (!location || member.loc === location) &&
      (flag !== 'miss' || hasMissingDetails(member)) &&
      (flag !== 'dup' || DUPLICATE_CODES.has(member.code)),
  );

  const roles: string[] = [...new Set(MEMBERS.map(member => member.role))].sort();
  const locations: string[] = [
    ...new Set(MEMBERS.map(member => member.loc).filter(Boolean)),
  ].sort();
  const missingCount = MEMBERS.filter(hasMissingDetails).length;
  // Extra records beyond the first holder of each duplicated ID.
  const duplicateCount = DUPLICATE_CODES.size
    ? MEMBERS.filter(member => DUPLICATE_CODES.has(member.code)).length -
      DUPLICATE_CODES.size
    : 0;
  const activeFilters = [role, location].filter(Boolean).length;

  const toggleExpanded = (n: number) => {
    const nextSet = new Set(expanded);
    if (nextSet.has(n)) {
      nextSet.delete(n);
    } else {
      nextSet.add(n);
    }
    setExpanded(nextSet);
  };

  return (
    <Screen
      title="My Team"
      subtitle={`${visible.length} of 49 in your team`}
      back
      onBack={() => navigation.goBack()}>
      <Grid>
        <Kpi
          label="Members shown"
          value={String(visible.length)}
          sub="of 49 in your team"
          tint={0}
        />
        <Kpi
          label="Roles"
          value={String(new Set(visible.map(member => member.role)).size)}
          sub="distinct designations"
          tint={2}
        />
        <Kpi
          label="Missing details"
          value={String(missingCount)}
          sub="no location or email"
          tint={3}
          onPress={() => setFlag(flag === 'miss' ? '' : 'miss')}
        />
        <Kpi
          label="Duplicate IDs"
          value={String(duplicateCount)}
          sub="same employee ID twice"
          tint={1}
          onPress={() => setFlag(flag === 'dup' ? '' : 'dup')}
        />
      </Grid>

      {!!flag && (
        <Card tint={1} style={styles.notice}>
          <AppText sm bold color={colors.warn}>
            Showing only{' '}
            {flag === 'miss' ? 'members with missing details' : 'duplicate IDs'}
            . Tap the card again to clear.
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

          {!visible.length ? (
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
                      {member.code}
                      {DUPLICATE_CODES.has(member.code) ? ' · duplicate' : ''} ·{' '}
                      {member.role}
                    </AppText>
                    <AppText sm muted>
                      {member.loc || 'Location not set'} · {member.ph}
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
                      {member.code} · {member.role}
                    </AppText>
                  </View>
                </View>
                <View style={styles.memberFoot}>
                  <AppText sm>{member.loc || 'Location not set'}</AppText>
                  <MemberActions member={member} />
                </View>
                {(hasMissingDetails(member) ||
                  DUPLICATE_CODES.has(member.code)) && (
                  <View style={styles.flags}>
                    {hasMissingDetails(member) && (
                      <Pill label="Missing details" tone="warn" />
                    )}
                    {DUPLICATE_CODES.has(member.code) && (
                      <Pill label="Duplicate ID" tone="bad" />
                    )}
                  </View>
                )}
              </Card>
            ))
          )}

          <AppText sm muted style={styles.footnote}>
            Showing {visible.length} of 8 loaded members (your team has 49).
            Sample data.
          </AppText>
        </>
      )}

      {tab === 'h' && (
        <>
          <Card tint={1} style={styles.notice}>
            <AppText sm bold color={colors.warn}>
              Reporting lines here are my assumption from job titles. Your real
              hierarchy data needs to replace them.
            </AppText>
          </Card>
          <Card>
            <HierarchyNode
              member={MEMBERS[0]}
              depth={0}
              expanded={expanded}
              onToggle={toggleExpanded}
              onOpen={setSelected}
            />
          </Card>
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

      <MemberSheet member={selected} onClose={() => setSelected(null)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  notice: {padding: ms(10)},
  toolbar: {flexDirection: 'row', gap: ms(8), marginBottom: vs(12)},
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
