import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {
  AppText,
  Button,
  Card,
  ChoiceChips,
  EmptyState,
  Icon,
  Pill,
  SearchBar,
} from '../../components/ui';
import {colors, ms, vs} from '../../theme';
import {AUDIENCES, GEO_KEYS, GEO_LABEL, levelLabel, placeOf} from './helpers';
import {Avatar, CheckRow, Chip} from './parts';
import type {BroadcastState} from './useBroadcast';

/** Compose step 1: who gets the broadcast. */
export default function RecipientPicker({b}: {b: BroadcastState}) {
  const {audience, geo, excluded, hiddenRoles, peopleShown} = b;

  return (
    <>
      <View style={styles.chipWrap}>
        {AUDIENCES.map(level => (
          <Chip
            key={level}
            on={audience === level}
            disabled={!b.audienceAllowed(level)}
            label={levelLabel(level)}
            onPress={() => b.chooseAudience(level)}
          />
        ))}
      </View>

      {audience === 'Employee' ? (
        <>
          <SearchBar
            value={b.employeeQuery}
            onChangeText={b.setEmployeeQuery}
            placeholder="Type a name or employee code"
          />
          {!b.employeeId && b.employeeQuery.length > 1 && (
            <Card style={styles.listCard}>
              {b.reachable
                .filter(e =>
                  (e.name + e.code)
                    .toLowerCase()
                    .includes(b.employeeQuery.toLowerCase()),
                )
                .slice(0, 8)
                .map((e, i) => (
                  <Pressable
                    key={e.id}
                    onPress={() => {
                      b.setEmployeeId(e.id);
                      b.setExcluded([]);
                    }}
                    style={[styles.suggestion, {borderTopWidth: i ? 1 : 0}]}>
                    <AppText bold sm>
                      {e.name} ({e.code})
                    </AppText>
                    <AppText sm muted>
                      {e.role} · {placeOf(e)}
                    </AppText>
                  </Pressable>
                ))}
            </Card>
          )}
          {!!b.employeeId && (
            <Pressable
              onPress={() => {
                b.setEmployeeId('');
                b.setEmployeeQuery('');
              }}>
              <AppText sm bold color={colors.green} style={styles.mb8}>
                Change employee
              </AppText>
            </Pressable>
          )}
        </>
      ) : audience === 'Country' ? null : (
        GEO_KEYS.slice(0, b.levelIndex + 1).map((key, i) => {
          // Levels inside the sender's own scope are fixed.
          const locked = i < b.senderDepth;
          const options = b.geoOptions(key);
          return i === 0 || geo[GEO_KEYS[i - 1]] ? (
            <ChoiceChips
              key={key}
              label={GEO_LABEL[key] + (locked ? ' (your scope)' : '')}
              value={geo[key]}
              onChange={value => {
                if (!locked) {
                  b.pickGeo(key, value);
                }
              }}
              options={locked ? [geo[key]] : options}
            />
          ) : null;
        })
      )}

      {b.target.ok ? (
        <Card style={styles.pad12}>
          <AppText xl>
            {b.recipients.length}
            <AppText sm muted>
              {'  of '}
              {b.audienceByRole.length} will receive this
            </AppText>
          </AppText>
          <AppText sm muted style={styles.mb8}>
            {Object.entries(b.roleCounts)
              .map(([role, n]) => `${n} ${role}${n > 1 ? 's' : ''}`)
              .join(' · ')}
          </AppText>
          <View style={styles.roleWrap}>
            {[...new Set(b.audienceAll.map(e => e.role))].map((role: string) => (
              <Chip
                key={role}
                on={!hiddenRoles.includes(role)}
                label={role}
                onPress={() => {
                  b.setHiddenRoles(
                    hiddenRoles.includes(role)
                      ? hiddenRoles.filter(r => r !== role)
                      : [...hiddenRoles, role],
                  );
                  b.setExcluded([]);
                }}
              />
            ))}
          </View>
          <CheckRow
            on={b.copyManagers}
            label="Also copy their managers"
            onPress={() => {
              b.setCopyManagers(!b.copyManagers);
              b.setExcluded([]);
            }}
          />
          <SearchBar
            value={b.peopleQuery}
            onChangeText={b.setPeopleQuery}
            placeholder="Search these people"
          />
          <View style={styles.bulkRow}>
            <Pressable onPress={() => b.setExcluded([])}>
              <AppText sm bold color={colors.green}>
                Select all
              </AppText>
            </Pressable>
            <Pressable
              onPress={() => b.setExcluded(b.audienceByRole.map(e => e.id))}>
              <AppText sm bold color={colors.green}>
                Clear all
              </AppText>
            </Pressable>
          </View>
          {peopleShown.length ? (
            peopleShown.slice(0, 60).map(e => {
              const ticked = !excluded.includes(e.id);
              return (
                <Pressable
                  key={e.id + e.tag}
                  onPress={() =>
                    b.setExcluded(
                      ticked
                        ? [...excluded, e.id]
                        : excluded.filter(id => id !== e.id),
                    )
                  }
                  style={[styles.person, {opacity: ticked ? 1 : 0.5}]}>
                  <Icon
                    name={ticked ? 'checkbox' : 'square-outline'}
                    color={ticked ? colors.green : colors.mute}
                    size={22}
                  />
                  <Avatar name={e.name} />
                  <View style={styles.flex}>
                    <AppText sm bold>
                      {e.name}{' '}
                      <AppText sm muted>
                        {e.code}
                      </AppText>
                    </AppText>
                    <AppText sm muted>
                      {e.role} · {placeOf(e)}
                    </AppText>
                  </View>
                  {!!e.tag && <Pill label="CC" tone="blue" />}
                </Pressable>
              );
            })
          ) : (
            <AppText sm muted>
              No one matches your search.
            </AppText>
          )}
          {peopleShown.length > 60 && (
            <AppText sm muted>
              {peopleShown.length - 60} more not listed; they are still included.
            </AppText>
          )}
        </Card>
      ) : (
        <EmptyState
          text={
            audience === 'Employee'
              ? 'Pick an employee to continue.'
              : 'Choose a ' +
                audience.toLowerCase() +
                ' above and the people in it will appear here.'
          }
        />
      )}

      <Button title="Next: Message →" onPress={() => b.setStep(2)} />
    </>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  pad12: {padding: ms(12)},
  mb8: {marginBottom: vs(8)},
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: ms(6),
    marginBottom: vs(12),
  },
  listCard: {padding: 0, overflow: 'hidden'},
  suggestion: {padding: ms(12), borderColor: colors.line},
  roleWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: ms(6),
    marginBottom: vs(6),
  },
  bulkRow: {flexDirection: 'row', gap: ms(16), marginBottom: vs(6)},
  person: {
    flexDirection: 'row',
    gap: ms(10),
    paddingVertical: vs(7),
    alignItems: 'center',
    borderTopWidth: 1,
    borderColor: colors.line,
  },
});
