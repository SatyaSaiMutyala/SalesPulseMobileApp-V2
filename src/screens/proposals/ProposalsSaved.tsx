import React, {useState} from 'react';
import {Pressable, ScrollView, Share, StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {
  AppText,
  Button,
  Card,
  EmptyState,
  Icon,
  Pill,
  Screen,
  SearchBar,
  Segmented,
  Sheet,
  useToast,
} from '../../components/ui';
import {colors, ms, s, vs} from '../../theme';
import {ActingAsSheet} from './ActingAsSheet';
import {Paper} from './Paper';
import {
  LEVEL_LABELS,
  STATUSES,
  STATUS_TONE,
  canSee,
  fmtDate,
  money,
  placeOf,
  proposalText,
  userById,
  visibilityNote,
} from './proposalHelpers';
import {setProposalsState, useProposalsState} from './proposalsStore';

export function ProposalsSaved() {
  const navigation = useNavigation<any>();
  const {toast} = useToast();
  const state = useProposalsState();
  const me = userById(state.who);
  const [status, setStatus] = useState('All');
  const [query, setQuery] = useState('');
  const [ownerFilter, setOwnerFilter] = useState('');
  const [whoOpen, setWhoOpen] = useState(false);
  const [preview, setPreview] = useState<any>(null);
  const [statusFor, setStatusFor] = useState<any>(null);

  const visible = state.P.filter(p => canSee(me, userById(p.o)));
  const owners = Array.from(new Set(visible.map(p => p.o))).map(id => userById(id));
  // Drop the owner filter when that owner is no longer in view (after switching user).
  const owner = ownerFilter && owners.some(u => u.id === ownerFilter) ? ownerFilter : '';
  const rows = visible.filter(
    p =>
      (status === 'All' || p.status === status) &&
      (!owner || p.o === owner) &&
      (!query ||
        (p.org + ' ' + p.ref + ' ' + p.tn).toLowerCase().includes(query.toLowerCase())),
  );
  const countOf = (key: string) =>
    key === 'All' ? visible.length : visible.filter(p => p.status === key).length;

  return (
    <Screen
      title="Saved proposals"
      subtitle="Saved from a template by you and your team"
      back
      onBack={() => navigation.goBack()}
      right={
        <Pressable
          onPress={() => navigation.navigate('PSetup')}
          accessibilityLabel="New proposal">
          <View style={styles.newBtn}>
            <Icon name="add" size={18} color="#2B1D00" />
            <AppText sm bold color="#2B1D00">
              New
            </AppText>
          </View>
        </Pressable>
      }>
      <Pressable onPress={() => setWhoOpen(true)}>
        <Card style={styles.pad12}>
          <AppText mono sm muted bold>
            VIEWING AS
          </AppText>
          <View style={styles.between}>
            <AppText bold style={styles.flex}>
              {me.n}
            </AppText>
            <Icon name="chevron-down" size={20} />
          </View>
        </Card>
      </Pressable>

      <Card tint={0} style={styles.pad10}>
        <AppText sm>
          <AppText sm bold>
            {LEVEL_LABELS[me.lv]}
            {me.lv === 'cmd' ? '' : ' · ' + placeOf(me)}.
          </AppText>{' '}
          {visibilityNote(me)}
        </AppText>
      </Card>

      <Segmented
        value={status}
        onChange={setStatus}
        options={['All', ...STATUSES].map(key => ({
          key,
          label: key,
          count: countOf(key),
        }))}
      />
      <SearchBar
        value={query}
        onChangeText={setQuery}
        placeholder="Search client or reference…"
      />

      {owners.length > 1 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.ownerScroll}
          contentContainerStyle={styles.chipRow}>
          {[{id: '', n: 'Saved by: everyone'}, ...owners].map(user => (
            <Pressable
              key={user.id}
              onPress={() => setOwnerFilter(user.id)}
              style={[
                styles.ownerChip,
                {backgroundColor: owner === user.id ? colors.green : '#fff'},
              ]}>
              <AppText sm bold color={owner === user.id ? '#fff' : colors.ink}>
                {user.n}
              </AppText>
            </Pressable>
          ))}
        </ScrollView>
      )}

      {rows.length ? (
        rows.map(p => {
          const savedBy = userById(p.o);
          const mine = p.o === me.id;
          return (
            <Card key={p.id} style={styles.pad14}>
              <View style={styles.rowHead}>
                <AppText bold style={styles.flex}>
                  {p.org}
                  {p.ext ? '  ' : ''}
                  {p.ext && (
                    <AppText sm bold color={colors.warn}>
                      EXTERNAL
                    </AppText>
                  )}
                </AppText>
                {/* Only the person who saved a proposal can change its status. */}
                <Pressable disabled={!mine} onPress={() => setStatusFor(p)}>
                  <Pill label={p.status + (mine ? ' ▾' : '')} tone={STATUS_TONE[p.status]} />
                </Pressable>
              </View>
              <AppText sm mono muted>
                {p.ref}
              </AppText>
              <AppText sm>
                {p.tn} · {p.value == null ? '—' : money(p.value)} · {fmtDate(p.date)}
              </AppText>
              <AppText sm muted>
                {savedBy.n}
                {mine ? ' (you)' : ''} · {LEVEL_LABELS[savedBy.lv]} · {placeOf(savedBy)}
              </AppText>
              <View style={styles.actions}>
                {!p.ext && (
                  <Pressable onPress={() => setPreview(p)}>
                    <AppText sm bold color={colors.green}>
                      Preview
                    </AppText>
                  </Pressable>
                )}
                {!p.ext && (
                  <Pressable
                    onPress={() =>
                      Share.share({message: proposalText(p.snap)}).catch(() => {})
                    }>
                    <AppText sm bold color={colors.green}>
                      Download
                    </AppText>
                  </Pressable>
                )}
                {mine && !p.ext && (
                  <Pressable
                    onPress={() => {
                      setProposalsState({open: p.id});
                      navigation.navigate('PSetup');
                    }}>
                    <AppText sm bold color={colors.green}>
                      Open
                    </AppText>
                  </Pressable>
                )}
                {!!me.admin && (
                  <Pressable
                    onPress={() => {
                      setProposalsState({P: state.P.filter(x => x.id !== p.id)});
                      toast('Proposal deleted');
                    }}>
                    <AppText sm bold color={colors.bad}>
                      Delete
                    </AppText>
                  </Pressable>
                )}
              </View>
            </Card>
          );
        })
      ) : (
        <EmptyState text="No proposals to show." />
      )}

      <ActingAsSheet
        who={state.who}
        visible={whoOpen}
        onClose={() => setWhoOpen(false)}
      />

      <Sheet visible={!!statusFor} onClose={() => setStatusFor(null)} title="Status">
        {STATUSES.map((key, index) => (
          <Pressable
            key={key}
            onPress={() => {
              setProposalsState({
                P: state.P.map(p =>
                  p.id === statusFor.id
                    ? {
                        ...p,
                        status: key,
                        snap: p.snap ? {...p.snap, status: key} : p.snap,
                      }
                    : p,
                ),
              });
              setStatusFor(null);
            }}
            style={[styles.statusRow, {borderTopWidth: index ? 1 : 0}]}>
            <Icon
              name={
                statusFor && statusFor.status === key
                  ? 'radio-button-on'
                  : 'radio-button-off'
              }
              color={colors.green}
              size={22}
            />
            <AppText bold>{key}</AppText>
          </Pressable>
        ))}
      </Sheet>

      <Sheet
        visible={!!preview}
        onClose={() => setPreview(null)}
        title={preview ? preview.ref + ' · ' + preview.org : ''}
        footer={<Button variant="outline" title="Close" onPress={() => setPreview(null)} />}>
        {preview && <Paper s={preview.snap} />}
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  pad10: {padding: ms(10)},
  pad12: {padding: ms(12)},
  pad14: {padding: ms(14)},
  between: {flexDirection: 'row', justifyContent: 'space-between'},
  newBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.gold,
    paddingHorizontal: s(12),
    height: vs(36),
    borderRadius: ms(12),
    gap: ms(4),
  },
  ownerScroll: {flexGrow: 0, marginBottom: vs(12)},
  chipRow: {gap: ms(6)},
  ownerChip: {
    paddingHorizontal: s(12),
    height: vs(34),
    borderRadius: ms(10),
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.line,
  },
  rowHead: {flexDirection: 'row', justifyContent: 'space-between', gap: ms(8)},
  actions: {flexDirection: 'row', gap: ms(18), marginTop: vs(10)},
  statusRow: {
    paddingVertical: vs(12),
    borderColor: colors.line,
    flexDirection: 'row',
    gap: ms(10),
  },
});
