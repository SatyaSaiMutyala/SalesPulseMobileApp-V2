import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import {
  AppText,
  Card,
  Icon,
  Screen,
  Segmented,
  toastUndo,
} from '../../components/ui';
import { testRequests } from '../../data';
import { colors, ms, s, vs } from '../../theme';
import { DeskView } from './DeskView';
import { RegisterView } from './RegisterView';
import { RequestDetailSheet } from './RequestDetailSheet';
import { RequestForm } from './RequestForm';
import { DeskSheet, FiltersSheet } from './RequestSheets';
import {
  BANDS,
  DESKS,
  Decision,
  NO_FILTERS,
  RegisterFilters,
  STAGES,
  STAGE_SCORES,
  TODAY,
  bandOf,
  blankRequest,
  canAct,
  clone,
} from './helpers';

const DECISION_LABELS: Record<Decision, string> = {
  ok: 'Approved',
  back: 'Sent back',
  def: 'Deferred',
  rej: 'Rejected',
};

/** New-test requests: my desk, the register, the request form and the review pipeline. */
export default function TestRequestsScreen() {
  const navigation = useNavigation<any>();
  const [requests, setRequests] = useState<any[]>(() => clone(testRequests));
  const [deskIndex, setDeskIndex] = useState(5);
  const [tab, setTab] = useState('desk');
  const [filters, setFilters] = useState<RegisterFilters>({ ...NO_FILTERS });
  const [draft, setDraft] = useState<any>(null);
  const [step, setStep] = useState(1);
  const [openId, setOpenId] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [scoreText, setScoreText] = useState('');
  const [error, setError] = useState('');
  const [deskSheet, setDeskSheet] = useState(false);
  const [filterSheet, setFilterSheet] = useState(false);

  const desk = DESKS[deskIndex];
  const live = requests.filter(request => request.status === 'live');

  /** Replace the request with the same id, or add it at the top. */
  const save = (request: any) =>
    setRequests(list =>
      list.some(item => item.id === request.id)
        ? list.map(item => (item.id === request.id ? request : item))
        : [request, ...list],
    );

  const openRequest = (id: string | null) => {
    setOpenId(id);
    setNote('');
    setScoreText('');
    setError('');
  };

  if (draft) {
    return (
      <RequestForm
        request={draft}
        setRequest={setDraft}
        step={step}
        setStep={setStep}
        save={save}
        onSubmitted={() => setTab('desk')}
      />
    );
  }

  const open = openId ? requests.find(request => request.id === openId) : null;

  const decide = (decision: Decision) => {
    if (!open) {
      return;
    }
    const stage = open.stage;
    const scoring = STAGE_SCORES[stage];
    let points: number | null = null;
    if (decision !== 'ok' && note.trim().length < 3) {
      setError('Add a short note so the requestor knows why.');
      return;
    }
    if (decision === 'ok' && scoring) {
      points = Math.round(+scoreText);
      if (
        scoreText === '' ||
        isNaN(points) ||
        points < 0 ||
        points > scoring[2]
      ) {
        setError(`Enter your ${scoring[1]} score, 0 to ${scoring[2]}.`);
        return;
      }
    }
    const next = clone(open);
    next.rv[stage] = {
      dec: DECISION_LABELS[decision],
      note: note.trim(),
      at: TODAY,
      // Decided by a desk other than the stage's own (the CMD stepping in).
      ov: desk.st !== stage ? 1 : 0,
    };
    if (decision === 'ok') {
      if (scoring) {
        next.sc[scoring[0]] = points;
      }
      next.stage = stage + 1;
      next.moved = TODAY;
      if (next.stage === 6) {
        next.status = 'approved';
      }
    } else if (decision === 'back') {
      next.stage = 0;
      next.ret = { by: desk.who, note: note.trim() };
      next.moved = TODAY;
    } else {
      next.status = decision === 'def' ? 'deferred' : 'rejected';
    }
    const before = clone(open);
    save(next);
    setOpenId(null);
    toastUndo(
      decision === 'ok'
        ? next.stage === 6
          ? 'Approved and sent to the eDOS build'
          : `Moved to ${STAGES[next.stage].n}`
        : decision === 'back'
        ? 'Sent back to the requestor'
        : decision === 'def'
        ? 'Deferred'
        : 'Rejected',
      () => save(before),
    );
  };

  const deleteDraft = () => {
    if (!open) {
      return;
    }
    const removed = clone(open);
    setRequests(list => list.filter(item => item.id !== open.id));
    setOpenId(null);
    toastUndo('Draft deleted', () => setRequests(list => [removed, ...list]));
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
    if (!open) {
      return;
    }
    const before = clone(open);
    save({ ...open, stage: 1, moved: TODAY, rv: {}, sc: {}, ret: null });
    setOpenId(null);
    setTab('desk');
    toastUndo(`${open.id} routed to R. Krishnan (CGO)`, () => save(before));
  };

  // Own stage first, then furthest along.
  const mine = live
    .filter(request => canAct(request, desk))
    .sort(
      (a, b) =>
        +(b.stage === desk.st) - +(a.stage === desk.st) || b.stage - a.stage,
    );
  const elsewhere = live.filter(request => !mine.includes(request));

  const query = filters.q.trim().toLowerCase();
  const shown = requests.filter(
    request =>
      (filters.f === 'all' || request.status === filters.f) &&
      // Stage 6 means "approved"; any other stage filter only matches live requests.
      (filters.st === '' ||
        (+filters.st === 6
          ? request.status === 'approved'
          : request.stage === +filters.st && request.status === 'live')) &&
      (!filters.br || request.branch === filters.br) &&
      (!filters.sc || bandOf(request)[0] === BANDS[filters.sc][0]) &&
      !(
        query &&
        ![
          request.name,
          request.id,
          request.by,
          ...request.params.map((param: any) => param.name),
        ]
          .join(' ')
          .toLowerCase()
          .includes(query)
      ),
  );
  const activeFilters = [filters.st !== '', filters.br, filters.sc].filter(
    Boolean,
  ).length;

  const raise = () => {
    setDraft(blankRequest(desk.who));
    setStep(1);
  };

  return (
    <Screen
      title="Test request"
      subtitle={`${live.length} live`}
      back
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
      <Pressable onPress={() => setDeskSheet(true)}>
        <Card style={styles.signedIn}>
          <AppText mono sm muted bold>
            SIGNED IN AS
          </AppText>
          <View style={styles.signedInRow}>
            <AppText bold style={styles.flex}>
              {desk.lb} — {desk.who}
            </AppText>
            <Icon name="chevron-down" size={20} />
          </View>
        </Card>
      </Pressable>
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { key: 'desk', label: 'My desk', count: mine.length },
          { key: 'reg', label: 'Register', count: live.length },
        ]}
      />
      {tab === 'desk' ? (
        <DeskView
          requests={requests}
          live={live}
          mine={mine}
          elsewhere={elsewhere}
          desk={desk}
          onOpen={openRequest}
          onPickStage={stage => {
            setFilters({ ...NO_FILTERS, st: String(stage) });
            setTab('reg');
          }}
          onSeeRegister={() => setTab('reg')}
        />
      ) : (
        <RegisterView
          requests={requests}
          liveCount={live.length}
          shown={shown}
          filters={filters}
          setFilters={setFilters}
          activeFilters={activeFilters}
          onOpenFilters={() => setFilterSheet(true)}
          onOpen={openRequest}
        />
      )}

      <DeskSheet
        visible={deskSheet}
        onClose={() => setDeskSheet(false)}
        deskIndex={deskIndex}
        onPick={index => {
          setDeskIndex(index);
          setDeskSheet(false);
        }}
      />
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
  signedInRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
});
