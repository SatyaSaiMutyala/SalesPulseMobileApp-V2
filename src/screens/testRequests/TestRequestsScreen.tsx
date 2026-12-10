import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import {
  AppText,
  Button,
  Card,
  Icon,
  Screen,
  Segmented,
  Skeleton,
  showSnack,
} from '../../components/ui';
import { isApiError } from '../../api/types';
import {
  useDeleteTestDraftMutation,
  useSaveTestDraftMutation,
  useTestActionMutation,
  useTestOptionsQuery,
  useTestRequestsInfiniteQuery,
} from '../../features/tests/testRequestsApi';
import type { TestCounts, TestRequest } from '../../features/tests/testRequestsApi';
import { useDebounced } from '../../hooks/useDebounced';
import { usePagedList } from '../../hooks/usePagedList';
import { colors, ms, s, vs } from '../../theme';
import { DeskView } from './DeskView';
import { RegisterView } from './RegisterView';
import { RequestDetailSheet } from './RequestDetailSheet';
import { RequestForm } from './RequestForm';
import { FiltersSheet } from './RequestSheets';
import {
  BANDS,
  Decision,
  NO_FILTERS,
  RegisterFilters,
  STAGE_SCORES,
  applyTestOptions,
  blankRequest,
  clone,
  deskOf,
} from './helpers';

const ACTIONS: Record<Decision, string> = { ok: 'approve', back: 'back', def: 'defer', rej: 'reject' };
/** The request's own fields: what the form sends (the workflow's fields stay on the server). */
const FORM_KEYS = ['name', 'branch', 'isNew', 'code', 'proc', 'disc', 'meth', 'methO', 'pos', 'ord', 'purpose', 'win', 'd1', 'd2', 'params', 'doctors', 'comps'];
const NO_ROWS: TestRequest[] = [];
const NO_COUNTS: TestCounts = { all: 0, mine: 0, live: 0, approved: 0, rejected: 0, deferred: 0, stages: [0, 0, 0, 0, 0, 0, 0] };

/**
 * New-test requests: my desk, the register, the request form and the review pipeline.
 *
 * Everything is on the server (features/tests/testRequestsApi.ts). Who can do what is the
 * server's answer on each request (`mine`, `can`): a requestor works on their own drafts, and
 * management reviews at every desk, never their own request.
 */
export default function TestRequestsScreen() {
  const navigation = useNavigation<any>();
  const [tab, setTab] = useState('desk');
  const [filters, setFilters] = useState<RegisterFilters>({ ...NO_FILTERS });
  const [draft, setDraft] = useState<any>(null);
  const [step, setStep] = useState(1);
  const [openId, setOpenId] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [scoreText, setScoreText] = useState('');
  const [error, setError] = useState('');
  const [filterSheet, setFilterSheet] = useState(false);

  const { data: options } = useTestOptionsQuery();
  if (options) {
    // The form's choices are the server's (Dropdown Master).
    applyTestOptions(options);
  }
  // My desk: every live request the person may see (a short list by nature).
  const liveList = usePagedList<TestRequest>(useTestRequestsInfiniteQuery as any, { per_page: 100, filter: { status: 'live' } });
  // Register: searched and filtered on the server.
  const search = useDebounced(filters.q.trim(), 400);
  const register = usePagedList<TestRequest>(
    useTestRequestsInfiniteQuery as any,
    {
      per_page: 50,
      search,
      filter: {
        status: filters.f === 'all' ? undefined : filters.f,
        stage: filters.st === '' ? undefined : filters.st,
        branch: filters.br || undefined,
        band: filters.sc ? BANDS[filters.sc][0] : undefined,
      },
    },
    { skip: tab !== 'reg' },
  );
  const [saveDraft, { isLoading: saving }] = useSaveTestDraftMutation();
  const [deleteDraftOnServer] = useDeleteTestDraftMutation();
  const [sendAction, { isLoading: acting }] = useTestActionMutation();

  const desk = deskOf(!!options?.reviewer, options?.me || '');
  const live = liveList.rows.length ? liveList.rows : NO_ROWS;
  const counts = (liveList.counts as unknown as TestCounts | undefined) || NO_COUNTS;
  const shown = register.rows;
  // Stage tiles and the detail sheet look requests up in everything loaded.
  const requests = [...live, ...shown.filter(row => !live.some(other => other.id === row.id))];

  const openRequest = (id: string | null) => {
    setOpenId(id);
    setNote('');
    setScoreText('');
    setError('');
  };

  // Opened from a notification (`open`: the request number): its sheet opens. A request that is
  // no longer moving is not on My desk, so it is looked up in the Register.
  const wanted: string = useRoute<any>().params?.open || '';
  const handled = useRef('');
  useEffect(() => {
    if (!wanted || handled.current === wanted || liveList.isLoading) {
      return;
    }
    handled.current = wanted;
    if (!liveList.rows.some(row => row.id === wanted)) {
      setFilters({ ...NO_FILTERS, q: wanted });
      setTab('reg');
    }
    openRequest(wanted);
  }, [wanted, liveList.isLoading, liveList.rows]);

  /** Saves the form's draft; with `submit`, sends it for review too. */
  const saveForm = async (request: any, submit?: boolean): Promise<boolean> => {
    const form: Record<string, any> = {};
    FORM_KEYS.forEach(key => {
      form[key] = request[key];
    });
    try {
      const saved = await saveDraft({ id: request.fresh ? undefined : request.id, form }).unwrap();
      if (!submit) {
        showSnack(saved.message);
        return true;
      }
      const sent = await sendAction({ id: saved.data.id, action: 'submit' }).unwrap();
      showSnack(sent.message);
      return true;
    } catch (reason) {
      // The snackbar has said why. A draft saved before a refused submit is kept: open it again.
      if (submit && isApiError(reason) && request.fresh) {
        liveList.refresh();
      }
      return false;
    }
  };

  if (draft) {
    return (
      <RequestForm
        request={draft}
        setRequest={setDraft}
        step={step}
        setStep={setStep}
        save={saveForm}
        saving={saving || acting}
        onSubmitted={() => setTab('desk')}
      />
    );
  }

  const open = openId ? requests.find(request => request.id === openId) || null : null;

  const decide = (decision: Decision) => {
    if (!open || acting) {
      return;
    }
    const scoring = STAGE_SCORES[open.stage];
    let points: number | undefined;
    // Said here too, so the person need not wait for the server to refuse.
    if (decision !== 'ok' && note.trim().length < 3) {
      setError('Add a short note so the requestor knows why.');
      return;
    }
    if (decision === 'ok' && scoring) {
      points = Math.round(+scoreText);
      if (scoreText === '' || isNaN(points) || points < 0 || points > scoring[2]) {
        setError(`Enter your ${scoring[1]} score, 0 to ${scoring[2]}.`);
        return;
      }
    }
    sendAction({ id: open.id, action: ACTIONS[decision], note: note.trim(), score: points })
      .unwrap()
      .then(result => {
        setOpenId(null);
        showSnack(result.message);
      })
      .catch(reason => setError(isApiError(reason) ? reason.message : 'Could not save the decision. Try again.'));
  };

  const deleteDraft = () => {
    if (!open) {
      return;
    }
    deleteDraftOnServer(open.id)
      .unwrap()
      .then(result => {
        setOpenId(null);
        showSnack(result.message);
      })
      .catch(() => {});
  };

  const editDraft = (atStep: number) => {
    if (!open) {
      return;
    }
    setDraft({ ...clone(open), edit: 1 });
    setStep(atStep);
    setOpenId(null);
  };

  const submitDraft = () => {
    if (!open || acting) {
      return;
    }
    sendAction({ id: open.id, action: 'submit' })
      .unwrap()
      .then(result => {
        setOpenId(null);
        setTab('desk');
        showSnack(result.message);
      })
      .catch(() => {});
  };

  // What I can act on first (the server says which), furthest along at the top.
  const mine = live.filter(request => request.mine).sort((a, b) => b.stage - a.stage);
  const elsewhere = live.filter(request => !request.mine);

  const activeFilters = [filters.st !== '', filters.br, filters.sc].filter(Boolean).length;
  const raise = () => {
    setDraft(blankRequest(desk.who));
    setStep(1);
  };
  const failure = liveList.error;

  return (
    <Screen
      title="Test request"
      subtitle={liveList.isLoading ? 'Loading' : `${counts.live} live`}
      back
      // Real data from the server, so no "SAMPLE DATA" marker.
      sample={false}
      onRefresh={() => {
        liveList.refresh();
        if (tab === 'reg') {
          register.refresh();
        }
      }}
      refreshing={liveList.isRefreshing}
      onBack={() => navigation.goBack()}
      right={
        <Pressable onPress={raise} accessibilityLabel="Raise a request">
          <View style={styles.raise}>
            <Icon name="add" size={18} color={colors.goldInk} />
            <AppText sm bold color={colors.goldInk}>
              Raise
            </AppText>
          </View>
        </Pressable>
      }
    >
      <Card style={styles.signedIn}>
        <AppText mono sm muted bold>
          SIGNED IN AS
        </AppText>
        <AppText bold>{desk.who ? `${desk.who} · ${desk.st === 5 ? 'Reviewer (all desks)' : 'Requestor'}` : ' '}</AppText>
      </Card>
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { key: 'desk', label: 'My desk', count: mine.length },
          { key: 'reg', label: 'Register', count: counts.live },
        ]}
      />
      {liveList.isLoading ? (
        <Skeleton kind="cards" count={3} />
      ) : failure && !live.length ? (
        <Card>
          <AppText bold>{failure.message}</AppText>
          <View style={styles.retry}>
            <Button title="Try again" icon="refresh" small variant="outline" onPress={liveList.refresh} />
          </View>
        </Card>
      ) : tab === 'desk' ? (
        <DeskView
          mine={mine}
          elsewhere={elsewhere}
          desk={desk}
          stageCounts={counts.stages}
          onOpen={openRequest}
          onPickStage={stage => {
            setFilters({ ...NO_FILTERS, st: String(stage) });
            setTab('reg');
          }}
          onSeeRegister={() => setTab('reg')}
        />
      ) : register.isLoading ? (
        <Skeleton kind="cards" count={3} />
      ) : (
        <RegisterView
          liveCount={counts.live}
          total={register.total}
          shown={shown}
          filters={filters}
          setFilters={setFilters}
          activeFilters={activeFilters}
          onOpenFilters={() => setFilterSheet(true)}
          onOpen={openRequest}
        />
      )}
      <FiltersSheet
        visible={filterSheet}
        onClose={() => setFilterSheet(false)}
        filters={filters}
        setFilters={setFilters}
      />
      <RequestDetailSheet
        request={open || null}
        desk={desk}
        onClose={() => setOpenId(null)}
        note={note}
        setNote={setNote}
        scoreText={scoreText}
        setScoreText={setScoreText}
        error={error}
        onDecide={decide}
        onDeleteDraft={deleteDraft}
        onEdit={editDraft}
        onSubmit={submitDraft}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  raise: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.gold,
    paddingHorizontal: s(12),
    height: vs(36),
    borderRadius: ms(12),
    gap: ms(4),
  },
  signedIn: { padding: ms(12) },
  retry: { flexDirection: 'row', width: ms(170), marginTop: vs(8) },
});
