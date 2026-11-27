import React, {useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {AppText, EmptyState, Icon, Screen, SectionHeader, Segmented, useToast} from '../../components/ui';
import {blank, idFor, ME, rows} from '../../services/partnering';
import {colors, ms, s, vs} from '../../theme';
import {clone, Role, ROLE_LABEL, STATUS_OWNER, TODAY, TODAY_SHORT} from './helpers';
import MethodNotes from './MethodNotes';
import {RoleSwitch} from './parts';
import PolicyBook from './PolicyBook';
import RequestCard from './RequestCard';
import RequestEditor from './RequestEditor';
import RequestList from './RequestList';

type Tab = 'list' | 'queue' | 'policy' | 'method';

/** Partnering requests (route 'Partner'): list, approval queue, policy and method, plus the request editor. */
export default function PartnerScreen() {
  const navigation = useNavigation<any>();
  const {toast} = useToast();
  const [requests, setRequests] = useState<any[]>(() => clone(rows));
  const [tab, setTab] = useState<Tab>('list');
  const [status, setStatus] = useState('All');
  const [query, setQuery] = useState('');
  const [format, setFormat] = useState('');
  const [role, setRole] = useState<Role>('sales');
  const [open, setOpen] = useState<any>(null);
  const [step, setStep] = useState(0);
  const [decisionNote, setDecisionNote] = useState('');
  const [noteError, setNoteError] = useState(false);

  const openRequest = (request: any) => {
    setOpen(clone(request));
    // Editable requests start at the first step, everything else lands on the review.
    setStep(request.st === 'Draft' || request.st === 'Returned' ? 0 : 7);
    setDecisionNote(request.dn || '');
    setNoteError(false);
  };

  const newRequest = (formatCode: string) => {
    setRole('sales');
    const seq = Math.max(...requests.map(request => request.seq), 0) + 1;
    const request = blank(formatCode);
    Object.assign(request, {
      seq,
      id: idFor(formatCode, seq),
      st: 'Draft',
      on: TODAY,
      ev: [[TODAY_SHORT, 'SALES', 'Request started']],
      dn: '',
    });
    setOpen(request);
    setStep(0);
    setDecisionNote('');
  };

  const saveRequest = (draft: any) => {
    const saved = clone(draft);
    if (!saved.title.trim()) {
      saved.title = 'Untitled request';
    }
    setRequests(list =>
      list.some(request => request.seq === saved.seq)
        ? list.map(request => (request.seq === saved.seq ? saved : request))
        : [saved, ...list],
    );
    setOpen(saved);
    return saved;
  };

  if (open) {
    return (
      <RequestEditor
        request={open}
        setRequest={setOpen}
        step={step}
        setStep={setStep}
        role={role}
        setRole={setRole}
        saveRequest={saveRequest}
        toast={toast}
        decisionNote={decisionNote}
        setDecisionNote={setDecisionNote}
        noteError={noteError}
        setNoteError={setNoteError}
        close={() => setOpen(null)}
      />
    );
  }

  // The CMD can decide at any stage, so the CMD's queue holds everything in flight.
  const waitsOnRole = (request: any) =>
    STATUS_OWNER[request.st] === role || (role === 'cmd' && !!STATUS_OWNER[request.st]);
  const queueCount = requests.filter(request => role !== 'sales' && waitsOnRole(request)).length;
  const awaiting = requests.filter(request =>
    role === 'sales' ? request.st === 'Returned' && request.by === ME : waitsOnRole(request),
  );
  const mine = requests.filter(
    request => request.by === ME && !['Sanctioned', 'Declined'].includes(request.st) && !awaiting.includes(request),
  );

  return (
    <Screen
      title="Partnering requests"
      subtitle={`${requests.length} requests`}
      back
      onBack={() => navigation.goBack()}
      right={
        <Pressable onPress={() => newRequest('CC')} accessibilityLabel="New partnering request">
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
          {key: 'queue', label: 'Approval queue', count: queueCount || undefined},
          {key: 'policy', label: 'Investment policy'},
          {key: 'method', label: 'How the numbers work'},
        ]}
      />
      <RoleSwitch role={role} setRole={setRole} />
      {tab === 'list' && (
        <RequestList
          requests={requests}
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
        (awaiting.length || mine.length ? (
          <>
            <SectionHeader title={`Awaiting your decision · ${awaiting.length}`} />
            {awaiting.length ? (
              awaiting.map(request => <RequestCard key={request.id} request={request} onOpen={openRequest} />)
            ) : (
              <EmptyState text={'Nothing is waiting for you as ' + ROLE_LABEL[role] + '.'} />
            )}
            <SectionHeader title={`Yours in progress · ${mine.length}`} />
            {mine.length ? (
              mine.map(request => <RequestCard key={request.id} request={request} onOpen={openRequest} />)
            ) : (
              <EmptyState text="Nothing of yours is in progress." />
            )}
          </>
        ) : (
          <EmptyState text="Nothing awaiting a decision, and nothing of yours in progress." />
        ))}
      {tab === 'policy' && <PolicyBook />}
      {tab === 'method' && <MethodNotes />}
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
