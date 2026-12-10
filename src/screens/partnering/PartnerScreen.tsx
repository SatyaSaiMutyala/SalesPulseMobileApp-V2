import React, {useEffect, useRef, useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {useNavigation, useRoute} from '@react-navigation/native';
import {AppText, EmptyState, Icon, Screen, SectionHeader, Segmented, Skeleton, showSnack} from '../../components/ui';
import {
  usePartnerActionMutation,
  usePartnerOptionsQuery,
  usePartnerRequestsInfiniteQuery,
  useSavePartnerDraftMutation,
} from '../../features/partners/partnersApi';
import type {PartnerRequest} from '../../features/partners/partnersApi';
import {useDebounced} from '../../hooks/useDebounced';
import {usePagedList} from '../../hooks/usePagedList';
import {applyPartnerOptions, blank, FM} from '../../services/partnering';
import {colors, ms, s, vs} from '../../theme';
import {clone, FORM_KEYS} from './helpers';
import MethodNotes from './MethodNotes';
import PolicyBook from './PolicyBook';
import RequestCard from './RequestCard';
import RequestEditor from './RequestEditor';
import RequestList from './RequestList';

type Tab = 'list' | 'queue' | 'policy' | 'method';

const NO_COUNTS: Record<string, number> = {all: 0, queue: 0, mine: 0};

/**
 * Partnering requests (route 'Partner'): list, approval queue, policy and method, plus the request editor.
 *
 * Everything is on the server (features/partners/partnersApi.ts). Who can do what is the server's
 * answer on each request (`can`): its raiser edits and submits; management decides at every stage,
 * never their own request.
 */
export default function PartnerScreen() {
  const navigation = useNavigation<any>();
  const [tab, setTab] = useState<Tab>('list');
  const [status, setStatus] = useState('All');
  const [query, setQuery] = useState('');
  const [format, setFormat] = useState('');
  const [open, setOpen] = useState<any>(null);
  const [step, setStep] = useState(0);
  const [decisionNote, setDecisionNote] = useState('');
  const [noteError, setNoteError] = useState(false);

  const {data: options, isLoading: optionsLoading} = usePartnerOptionsQuery();
  if (options) {
    // The policy book the sums run on is the server's.
    applyPartnerOptions(options);
  }
  const search = useDebounced(query.trim(), 400);
  const list = usePagedList<PartnerRequest>(usePartnerRequestsInfiniteQuery as any, {
    per_page: 20,
    search,
    filter: {status: status === 'All' ? undefined : status, format: format || undefined},
  });
  // The queue: what waits for me, and what I raised that is still moving (short lists by nature).
  const awaitingList = usePagedList<PartnerRequest>(
    usePartnerRequestsInfiniteQuery as any,
    {per_page: 100, filter: {queue: 1}},
    {skip: tab !== 'queue'},
  );
  const mineList = usePagedList<PartnerRequest>(
    usePartnerRequestsInfiniteQuery as any,
    {per_page: 100, filter: {mine: 1}},
    {skip: tab !== 'queue'},
  );
  const [saveDraft, {isLoading: saving}] = useSavePartnerDraftMutation();
  const [sendAction, {isLoading: acting}] = usePartnerActionMutation();

  const counts = list.counts || NO_COUNTS;

  const openRequest = (request: any) => {
    setOpen(clone(request));
    // Editable requests start at the first step, everything else lands on the review.
    setStep(request.can?.edit ? 0 : 7);
    setDecisionNote(request.dn || '');
    setNoteError(false);
  };

  // Opened from a notification (`open`: the request number): the list is searched for it, and the
  // request opens as soon as it is there.
  const wanted: string = useRoute<any>().params?.open || '';
  const handled = useRef('');
  useEffect(() => {
    if (wanted && handled.current !== wanted) {
      setTab('list');
      setStatus('All');
      setFormat('');
      setQuery(wanted);
    }
  }, [wanted]);
  useEffect(() => {
    if (!wanted || handled.current === wanted) {
      return;
    }
    const found = list.rows.find(row => row.id === wanted);
    if (found) {
      handled.current = wanted;
      openRequest(found);
    }
  }, [wanted, list.rows]);

  const newRequest = (formatCode: string) => {
    // Nothing is stored until the first save: the server then gives the number and starts the trail.
    setOpen({...blank(formatCode), fresh: 1, seq: 0, id: '', st: 'Draft', ev: [], dn: ''});
    setStep(0);
    setDecisionNote('');
    setNoteError(false);
  };

  /** Saves the form's own fields; the saved request (with its number) replaces the open one. */
  const saveToServer = async (draft: any): Promise<PartnerRequest | null> => {
    const form: Record<string, any> = {};
    FORM_KEYS.forEach(key => {
      form[key] = draft[key];
    });
    try {
      const saved = await saveDraft({seq: draft.fresh ? undefined : draft.seq, form}).unwrap();
      setOpen(clone(saved.data));
      return saved.data;
    } catch {
      // The snackbar has said why.
      return null;
    }
  };

  const saveRequest = async (draft: any): Promise<boolean> => {
    const saved = await saveToServer(draft);
    if (saved) {
      showSnack(saved.id + ' saved as a draft');
    }
    return !!saved;
  };

  const act = async (request: any, action: string, note: string): Promise<boolean> => {
    try {
      const done = await sendAction({seq: request.seq, action, note: note || undefined}).unwrap();
      setOpen(clone(done.data));
      showSnack(done.message);
      return true;
    } catch {
      return false;
    }
  };

  const submitRequest = async (draft: any): Promise<boolean> => {
    const saved = await saveToServer(draft);
    return saved ? act(saved, 'submit', '') : false;
  };

  if (open && options) {
    return (
      <RequestEditor
        request={open}
        setRequest={setOpen}
        step={step}
        setStep={setStep}
        saveRequest={saveRequest}
        submitRequest={submitRequest}
        act={act}
        busy={saving || acting}
        decisionNote={decisionNote}
        setDecisionNote={setDecisionNote}
        noteError={noteError}
        setNoteError={setNoteError}
        close={() => setOpen(null)}
      />
    );
  }

  const awaiting = awaitingList.rows;
  const mine = mineList.rows;
  const queueLoading = awaitingList.isLoading || mineList.isLoading;

  return (
    <Screen
      title="Partnering requests"
      subtitle={`${counts.all || 0} requests`}
      back
      onBack={() => navigation.goBack()}
      sample={false}
      onRefresh={() => {
        list.refresh();
        if (tab === 'queue') {
          awaitingList.refresh();
          mineList.refresh();
        }
      }}
      refreshing={list.isRefreshing}
      right={
        <Pressable onPress={() => options && FM.length && newRequest(FM[0][0])} accessibilityLabel="New partnering request">
          <View style={styles.newBtn}>
            <Icon name="add" size={18} color={colors.goldInk} />
            <AppText sm bold color={colors.goldInk}>
              New
            </AppText>
          </View>
        </Pressable>
      }>
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          {key: 'list', label: 'All requests'},
          {key: 'queue', label: 'Approval queue', count: counts.queue || undefined},
          {key: 'policy', label: 'Investment policy'},
          {key: 'method', label: 'How the numbers work'},
        ]}
      />
      {tab === 'list' && (
        <RequestList
          requests={options ? list.rows : []}
          counts={counts}
          total={list.total}
          loading={list.isLoading || optionsLoading}
          hasMore={list.hasMore}
          loadingMore={list.isLoadingMore}
          onMore={list.loadMore}
          status={status}
          setStatus={setStatus}
          query={query}
          setQuery={setQuery}
          format={format}
          setFormat={setFormat}
          onOpen={openRequest}
          onNew={newRequest}
        />
      )}
      {tab === 'queue' &&
        (queueLoading ? (
          <Skeleton kind="cards" count={3} />
        ) : awaiting.length || mine.length ? (
          <>
            <SectionHeader title={`Awaiting your decision · ${awaiting.length}`} />
            {awaiting.length ? (
              awaiting.map(request => <RequestCard key={request.seq} request={request} onOpen={openRequest} />)
            ) : (
              <EmptyState text="Nothing is waiting for you." />
            )}
            <SectionHeader title={`Yours in progress · ${mine.length}`} />
            {mine.length ? (
              mine.map(request => <RequestCard key={request.seq} request={request} onOpen={openRequest} />)
            ) : (
              <EmptyState text="Nothing of yours is in progress." />
            )}
          </>
        ) : (
          <EmptyState text="Nothing awaiting a decision, and nothing of yours in progress." />
        ))}
      {tab === 'policy' && (options ? <PolicyBook /> : <Skeleton kind="lines" count={6} />)}
      {tab === 'method' && (options ? <MethodNotes /> : <Skeleton kind="lines" count={6} />)}
    </Screen>
  );
}

const styles = StyleSheet.create({
  newBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.gold,
    paddingHorizontal: s(12),
    height: vs(36),
    borderRadius: ms(12),
    gap: ms(4),
  },
});
