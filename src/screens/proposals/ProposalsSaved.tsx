import React, {useEffect, useRef, useState} from 'react';
import {Pressable, ScrollView, Share, StyleSheet, View} from 'react-native';
import {useNavigation, useRoute} from '@react-navigation/native';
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
  Skeleton,
  showSnack,
} from '../../components/ui';
import {isApiError} from '../../api/types';
import {
  useDecideProposalMutation,
  useDeleteProposalMutation,
  useLazyProposalQuery,
  useProposalOptionsQuery,
  useProposalsInfiniteQuery,
  useSetProposalStatusMutation,
} from '../../features/proposals/proposalsApi';
import type {
  ProposalCard,
  ProposalDetail,
} from '../../features/proposals/proposalsApi';
import {useDebounced} from '../../hooks/useDebounced';
import {usePagedList} from '../../hooks/usePagedList';
import {colors, ms, s, vs} from '../../theme';
import {ProposalHistory, TierPill} from './ApprovalParts';
import {Paper} from './Paper';
import {ReviewSheet} from './ReviewSheet';
import {
  STATUSES,
  STATUS_TONE,
  fmtDate,
  money,
  proposalText,
} from './proposalHelpers';
import {setProposalsState} from './proposalsStore';

/**
 * Saved proposals: mine, my team's and the ones I approve (management sees everyone's).
 * Every proposal is approved before it goes to the client: an approver reviews the ones
 * waiting for them here, and the person who made one follows it and marks its outcome.
 *
 * Search, tabs and "Saved by" are applied on the server; so are the tier, the stages and
 * every decision (features/proposals/proposalsApi.ts).
 */
export function ProposalsSaved() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  // The approvals inbox opens this screen straight on "Waiting for me".
  const [status, setStatus] = useState<string>(
    route.params?.tab === 'Wait' ? 'Wait' : 'All',
  );
  const [query, setQuery] = useState('');
  const [owner, setOwner] = useState('');
  const [preview, setPreview] = useState<ProposalDetail | null>(null);
  const [history, setHistory] = useState<ProposalDetail | null>(null);
  const [review, setReview] = useState<ProposalDetail | null>(null);
  const [reviewError, setReviewError] = useState('');
  const [statusFor, setStatusFor] = useState<ProposalCard | null>(null);
  const [deleteFor, setDeleteFor] = useState<ProposalCard | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const {data: options} = useProposalOptionsQuery();
  const search = useDebounced(query.trim(), 400);
  const list = usePagedList<ProposalCard>(useProposalsInfiniteQuery as any, {
    per_page: 20,
    search,
    filter: {
      status: status === 'All' || status === 'Wait' ? undefined : status,
      waiting: status === 'Wait' ? 1 : undefined,
      owner: owner || undefined,
    },
  });
  const [loadProposal] = useLazyProposalQuery();
  const [decideProposal, {isLoading: deciding}] = useDecideProposalMutation();
  const [setProposalStatus, {isLoading: changing}] =
    useSetProposalStatusMutation();
  const [deleteProposal, {isLoading: deleting}] = useDeleteProposalMutation();

  const counts = list.counts || {};
  const owners = list.owners || [];
  const statuses = options?.statuses || STATUSES;
  const waiting = counts.waiting || 0;
  // The "Waiting for me" tab is for people who approve; others see it only when something waits.
  const showWaiting = waiting > 0 || !!options?.approves || status === 'Wait';

  /** Loads the whole proposal (the list holds only the summary), then hands it on. */
  const withProposal = async (
    row: ProposalCard,
    what: string,
    then: (full: ProposalDetail) => void,
  ) => {
    setBusy(what + row.id);
    try {
      then(await loadProposal(row.id, false).unwrap());
    } catch {
      // The snackbar has said why.
    }
    setBusy(null);
  };
  const loading = (row: ProposalCard, what: string) => busy === what + row.id;

  // Opened from a notification (`open`: the proposal's reference, or its id): the list shows just
  // that proposal, with its Review / Preview / History actions.
  const wanted = String(route.params?.open || '');
  const handled = useRef('');
  useEffect(() => {
    if (!wanted || handled.current === wanted) {
      return;
    }
    handled.current = wanted;
    setStatus('All');
    setOwner('');
    if (!/^\d+$/.test(wanted)) {
      setQuery(wanted);
      return;
    }
    loadProposal(Number(wanted), false)
      .unwrap()
      .then(full => setQuery(full.ref || ''))
      .catch(() => {});
  }, [wanted, loadProposal]);

  return (
    <Screen
      title="Saved proposals"
      subtitle="Each one is approved before it goes to the client"
      back
      onBack={() => navigation.goBack()}
      sample={false}
      onRefresh={list.refresh}
      refreshing={list.isRefreshing}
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
      {!!options && (
        <Card tint={0} style={styles.pad10}>
          <AppText sm>
            <AppText sm bold>
              {[options.me.level, options.me.place]
                .filter(Boolean)
                .join(' · ') + '.'}
            </AppText>{' '}
            {options.sees_all
              ? 'You can see every proposal.'
              : options.approves
              ? 'You can see the proposals you saved, those saved by your team, and the ones you approve.'
              : 'You can see the proposals you saved and those saved by your team.'}
          </AppText>
        </Card>
      )}

      {waiting > 0 && (
        <Card style={styles.waitCard}>
          <AppText bold color="#5A3A00">
            {`${waiting} proposal${
              waiting > 1 ? 's are' : ' is'
            } waiting for your approval.`}
          </AppText>
          {options?.me.level === 'CMD' && (
            <AppText sm color="#5A3A00">
              As CMD you can act at any stage.
            </AppText>
          )}
          {status !== 'Wait' && (
            <View style={styles.mt8}>
              <Button
                small
                variant="gold"
                title="Show them"
                onPress={() => setStatus('Wait')}
              />
            </View>
          )}
        </Card>
      )}

      <Segmented
        value={status}
        onChange={setStatus}
        options={[
          ...(showWaiting
            ? [{key: 'Wait', label: 'Waiting for me', count: waiting}]
            : []),
          ...['All', ...statuses].map(key => ({
            key,
            label: key,
            count: (key === 'All' ? counts.all : counts[key]) || 0,
          })),
        ]}
      />
      <SearchBar
        value={query}
        onChangeText={setQuery}
        placeholder="Search client or reference…"
      />

      {owners.length > 1 && (
        <ScrollView
          bounces={false}
          overScrollMode="never"
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.ownerScroll}
          contentContainerStyle={styles.chipRow}>
          {[{code: '', name: 'Saved by: everyone'}, ...owners].map(person => (
            <Pressable
              key={person.code}
              onPress={() => setOwner(person.code)}
              style={[
                styles.ownerChip,
                owner === person.code && styles.ownerChipOn,
              ]}>
              <AppText
                sm
                bold
                color={owner === person.code ? '#fff' : colors.ink}>
                {person.name}
              </AppText>
            </Pressable>
          ))}
        </ScrollView>
      )}

      {list.isLoading ? (
        <Skeleton kind="cards" count={3} />
      ) : list.rows.length ? (
        list.rows.map(row => (
          <Card
            key={row.id}
            style={[styles.pad14, row.can.review && styles.forMe]}>
            <View style={styles.rowHead}>
              <AppText bold style={styles.flex}>
                {row.org}
                {row.ext ? '  ' : ''}
                {row.ext && (
                  <AppText sm bold color={colors.warn}>
                    EXTERNAL
                  </AppText>
                )}
              </AppText>
              {/* Once approved, the person who made it marks it Sent, Accepted or Lost. */}
              <Pressable
                disabled={!row.can.status}
                onPress={() => setStatusFor(row)}
                accessibilityLabel={`Status of ${row.ref}`}>
                <Pill
                  label={row.status + (row.can.status ? ' ▾' : '')}
                  tone={STATUS_TONE[row.status]}
                />
              </Pressable>
            </View>
            <AppText sm mono muted>
              {row.ref + (row.ver > 1 ? '  · v' + row.ver : '')}
            </AppText>
            {(!!row.tier || !!row.stage) && (
              <View style={styles.stageRow}>
                {row.tier && <TierPill tier={row.tier} />}
                {!!row.stage && (
                  <AppText
                    sm
                    color={row.overdue ? colors.bad : colors.mute}
                    style={styles.flex}>
                    {row.stage}
                  </AppText>
                )}
              </View>
            )}
            <AppText sm>
              {`${row.tn} · ${
                row.value == null ? '—' : money(row.value)
              } · ${fmtDate(row.date)}`}
            </AppText>
            <AppText sm muted>
              {row.on + (row.mine ? ' (you)' : '')}
            </AppText>
            {row.can.review && (
              <View style={styles.mt8}>
                <Button
                  small
                  variant="gold"
                  icon="checkmark-done"
                  title="Review"
                  loading={loading(row, 'review')}
                  onPress={() => {
                    setReviewError('');
                    withProposal(row, 'review', setReview);
                  }}
                />
              </View>
            )}
            <View style={styles.actions}>
              <Pressable
                disabled={!!busy}
                onPress={() => withProposal(row, 'history', setHistory)}>
                <AppText sm bold color={colors.green}>
                  {loading(row, 'history') ? 'Loading…' : 'History'}
                </AppText>
              </Pressable>
              {row.can.preview && (
                <Pressable
                  disabled={!!busy}
                  onPress={() =>
                    withProposal(
                      row,
                      'preview',
                      full => full.snap && setPreview(full),
                    )
                  }>
                  <AppText sm bold color={colors.green}>
                    {loading(row, 'preview') ? 'Loading…' : 'Preview'}
                  </AppText>
                </Pressable>
              )}
              {row.can.preview && (
                <Pressable
                  disabled={!!busy}
                  onPress={() =>
                    withProposal(
                      row,
                      'share',
                      full =>
                        full.snap &&
                        Share.share({message: proposalText(full.snap)}).catch(
                          () => {},
                        ),
                    )
                  }>
                  <AppText sm bold color={colors.green}>
                    Download
                  </AppText>
                </Pressable>
              )}
              {row.can.open && (
                <Pressable
                  onPress={() => {
                    setProposalsState({open: row.id});
                    navigation.navigate('PSetup');
                  }}>
                  <AppText sm bold color={colors.green}>
                    Open
                  </AppText>
                </Pressable>
              )}
              {row.can.delete && (
                <Pressable onPress={() => setDeleteFor(row)}>
                  <AppText sm bold color={colors.bad}>
                    Delete
                  </AppText>
                </Pressable>
              )}
            </View>
          </Card>
        ))
      ) : (
        <EmptyState
          text={
            status === 'Wait'
              ? 'Nothing is waiting for your approval.'
              : counts.all || search || owner || status !== 'All'
              ? 'No proposals match. Try another status or clear the search.'
              : 'No proposals yet. Tap "New" to prepare the first one.'
          }
        />
      )}
      {list.hasMore && (
        <Button
          variant="outline"
          title="Show more"
          loading={list.isLoadingMore}
          onPress={list.loadMore}
        />
      )}

      <Sheet
        visible={!!statusFor}
        onClose={() => setStatusFor(null)}
        title="Status">
        {(options?.owner_statuses || []).map((key, index) => (
          <Pressable
            key={key}
            disabled={changing}
            onPress={async () => {
              if (!statusFor) {
                return;
              }
              try {
                const done = await setProposalStatus({
                  id: statusFor.id,
                  status: key,
                }).unwrap();
                showSnack(done.message);
              } catch {
                // The snackbar has said why.
              }
              setStatusFor(null);
            }}
            style={[styles.statusRow, index > 0 && styles.statusLine]}>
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
        visible={!!deleteFor}
        onClose={() => setDeleteFor(null)}
        title="Delete this proposal?"
        footer={
          <>
            <Button
              variant="outline"
              title="Keep it"
              onPress={() => setDeleteFor(null)}
            />
            <Button
              variant="danger"
              title="Delete"
              loading={deleting}
              onPress={async () => {
                if (!deleteFor) {
                  return;
                }
                try {
                  const done = await deleteProposal(deleteFor.id).unwrap();
                  showSnack(done.message);
                } catch {
                  // The snackbar has said why.
                }
                setDeleteFor(null);
              }}
            />
          </>
        }>
        {deleteFor && (
          <AppText>{`${deleteFor.ref} · ${deleteFor.org}, saved by ${deleteFor.on}. It cannot be brought back.`}</AppText>
        )}
      </Sheet>

      <Sheet
        visible={!!preview}
        onClose={() => setPreview(null)}
        title={preview ? preview.ref + ' · ' + preview.org : ''}
        footer={
          <Button
            variant="outline"
            title="Close"
            onPress={() => setPreview(null)}
          />
        }>
        {preview && preview.snap && <Paper s={preview.snap} />}
      </Sheet>

      <Sheet
        visible={!!history}
        onClose={() => setHistory(null)}
        title={history ? 'History · ' + history.ref : ''}
        footer={
          <Button
            variant="outline"
            title="Close"
            onPress={() => setHistory(null)}
          />
        }>
        {history && <ProposalHistory proposal={history} />}
      </Sheet>

      <ReviewSheet
        proposal={review}
        reasons={options?.reject_reasons || []}
        deciding={deciding}
        error={reviewError}
        onClose={() => setReview(null)}
        onDecide={async decision => {
          if (!review) {
            return;
          }
          setReviewError('');
          try {
            const done = await decideProposal({
              id: review.id,
              ...decision,
            }).unwrap();
            setReview(null);
            showSnack(done.message);
          } catch (reason) {
            // Shown in the sheet as well, next to the buttons, so it is not missed.
            setReviewError(
              isApiError(reason)
                ? reason.message
                : 'The decision could not be saved.',
            );
          }
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  pad10: {padding: ms(10)},
  pad14: {padding: ms(14)},
  mt8: {marginTop: vs(8)},
  newBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.gold,
    paddingHorizontal: s(12),
    height: vs(36),
    borderRadius: ms(12),
    gap: ms(4),
  },
  waitCard: {
    padding: ms(12),
    backgroundColor: '#FFF3D9',
    borderColor: '#F0C46E',
  },
  forMe: {backgroundColor: '#FFFAEE', borderColor: '#F0C46E'},
  ownerScroll: {flexGrow: 0, marginBottom: vs(12)},
  chipRow: {gap: ms(6)},
  ownerChip: {
    paddingHorizontal: s(12),
    height: vs(34),
    borderRadius: ms(10),
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: '#fff',
  },
  ownerChipOn: {backgroundColor: colors.green},
  rowHead: {flexDirection: 'row', justifyContent: 'space-between', gap: ms(8)},
  stageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ms(8),
    marginVertical: vs(4),
    flexWrap: 'wrap',
  },
  actions: {
    flexDirection: 'row',
    gap: ms(18),
    marginTop: vs(10),
    flexWrap: 'wrap',
  },
  statusRow: {paddingVertical: vs(12), flexDirection: 'row', gap: ms(10)},
  statusLine: {borderTopWidth: 1, borderColor: colors.line},
});
