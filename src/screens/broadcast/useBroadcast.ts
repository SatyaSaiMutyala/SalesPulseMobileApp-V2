import {useState} from 'react';
import {useToast} from '../../components/ui';
import {
  AUDIENCES,
  AUDIENCE_KEY,
  EMP,
  EMPTY_GEO,
  GEO,
  GEO_KEYS,
  SEND,
  depthOf,
  placeOf,
  seedSent,
  threadOf,
  totalNewReplies,
} from './helpers';

/**
 * All state and selection rules of the Broadcast screen.
 *
 * It lives in one hook (owned by BroadcastScreen) so that drafts, the chosen
 * audience and the open message survive switching between the tabs and the
 * message detail, exactly as on the single-screen prototype.
 */
export function useBroadcast() {
  const {toast} = useToast();

  const [tab, setTab] = useState<string>('tc');
  const [sent, setSent] = useState<any[]>(seedSent);
  const [sender, setSender] = useState<any>(SEND[0]);

  // Compose · audience
  const [audience, setAudience] = useState<string>('Territory');
  const [geo, setGeo] = useState<Record<string, string>>({...EMPTY_GEO});
  const [employeeId, setEmployeeId] = useState('');
  const [employeeQuery, setEmployeeQuery] = useState('');
  /** Ids un-ticked in the people list. */
  const [excluded, setExcluded] = useState<string[]>([]);
  /** Roles switched off with the role chips. */
  const [hiddenRoles, setHiddenRoles] = useState<string[]>([]);
  const [peopleQuery, setPeopleQuery] = useState('');
  const [copyManagers, setCopyManagers] = useState(false);

  // Compose · message
  const [priority, setPriority] = useState('Normal');
  const [canReply, setCanReply] = useState(true);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [needAck, setNeedAck] = useState(false);
  const [push, setPush] = useState(true);
  const [email, setEmail] = useState(false);
  const [scheduled, setScheduled] = useState(false);
  const [when, setWhen] = useState('');
  const [error, setError] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [senderSheet, setSenderSheet] = useState(false);
  const [step, setStep] = useState(1);

  // Sent & replies
  const [sentFilter, setSentFilter] = useState<string>('all');
  const [openId, setOpenId] = useState<any>(null);
  const [recipientFilter, setRecipientFilter] = useState<string>('all');
  const [recipientQuery, setRecipientQuery] = useState('');
  const [threadId, setThreadId] = useState('');
  /** Reply draft, shared by the sender's thread and the salesperson view. */
  const [draft, setDraft] = useState('');

  // Salesperson view
  const [viewAs, setViewAs] = useState('');
  const [viewMessageId, setViewMessageId] = useState<any>(null);
  const [viewAsSheet, setViewAsSheet] = useState(false);

  const senderDepth = depthOf(sender);

  /** A sender can only target levels at or below their own scope. */
  const audienceAllowedFor = (who: any, level: string): boolean =>
    level === 'Country'
      ? depthOf(who) === 0
      : level === 'Employee' ||
        GEO_KEYS.indexOf(AUDIENCE_KEY[level]) >= depthOf(who) - 1;
  const audienceAllowed = (level: string) => audienceAllowedFor(sender, level);

  /** Options at one geography level, given what is picked above it. */
  const geoOptions = (key: string): string[] => {
    let node = GEO;
    for (const k of GEO_KEYS) {
      if (k === key) {
        break;
      }
      node = node && node[geo[k]];
      if (!node) {
        return [];
      }
    }
    return Array.isArray(node) ? node : Object.keys(node);
  };

  /** Index in GEO_KEYS of the level being targeted; -1 for country / single employee. */
  const levelIndex =
    audience === 'Country' || audience === 'Employee'
      ? -1
      : GEO_KEYS.indexOf(AUDIENCE_KEY[audience]);

  /** Everyone inside the sender's own scope (the pool for employee search). */
  const reachable = EMP.filter(
    e =>
      e.id !== sender.id &&
      GEO_KEYS.slice(0, senderDepth).every(k => e[k] === sender[k]),
  );

  /** The chosen target: `p` = place, `d` = how many levels of it are fixed. */
  const target: any = (() => {
    if (audience === 'Country') {
      return {ok: true, p: {}, d: 0};
    }
    if (audience === 'Employee') {
      const emp = EMP.find(e => e.id === employeeId);
      return emp ? {ok: true, p: emp, d: depthOf(emp), emp} : {ok: false};
    }
    for (let i = 0; i <= levelIndex; i++) {
      if (!geo[GEO_KEYS[i]]) {
        return {ok: false};
      }
    }
    return {ok: true, p: geo, d: levelIndex + 1};
  })();

  /**
   * "Also copy their managers": everyone above the target in its own chain,
   * but never above the sender, the sender, or the country-level heads.
   */
  const managersOf = (tg: any): any[] =>
    EMP.filter(
      e =>
        depthOf(e) < tg.d &&
        depthOf(e) > 0 &&
        depthOf(e) >= senderDepth &&
        e.id !== sender.id &&
        GEO_KEYS.slice(0, depthOf(e)).every(k => e[k] === tg.p[k]) &&
        !(audience === 'Employee' && e.id === tg.emp.id),
    ).map(e => ({...e, tag: 'CC'}));

  const audienceAll: any[] = target.ok
    ? audience === 'Employee'
      ? [{...target.emp, tag: ''}, ...(copyManagers ? managersOf(target) : [])]
      : [
          ...EMP.filter(
            e =>
              e.id !== sender.id &&
              depthOf(e) >= target.d &&
              GEO_KEYS.slice(0, target.d).every(k => e[k] === target.p[k]),
          ).map(e => ({...e, tag: ''})),
          ...(copyManagers ? managersOf(target) : []),
        ]
    : [];
  /** After the role chips. */
  const audienceByRole = audienceAll.filter(e => !hiddenRoles.includes(e.role));
  /** After un-ticking individuals: the people who will actually get it. */
  const recipients = audienceByRole.filter(e => !excluded.includes(e.id));

  const scopeName: string =
    audience === 'Country'
      ? 'All India'
      : audience === 'Employee'
      ? EMP.find(e => e.id === employeeId)?.name || ''
      : geo[GEO_KEYS[levelIndex]];

  /** Pin the geography to the given sender's own scope and clear the selection. */
  const resetScope = (who: any) => {
    const next: Record<string, string> = {...EMPTY_GEO};
    for (let i = 0; i < depthOf(who); i++) {
      next[GEO_KEYS[i]] = who[GEO_KEYS[i]];
    }
    setGeo(next);
    setExcluded([]);
    setHiddenRoles([]);
    setEmployeeId('');
    setPeopleQuery('');
  };

  const chooseAudience = (level: string) => {
    setAudience(level);
    resetScope(sender);
  };

  const chooseSender = (who: any) => {
    setSender(who);
    setAudience(
      who.cmd
        ? 'Territory'
        : AUDIENCES.find(
            level => level !== 'Employee' && audienceAllowedFor(who, level),
          ) || 'Employee',
    );
    resetScope(who);
    setSenderSheet(false);
  };

  /**
   * Toggle one geography option. Everything below it is cleared, then any
   * lower level that has a single option is filled in automatically.
   */
  const pickGeo = (key: string, value: string) => {
    const next: Record<string, string> = {
      ...geo,
      [key]: geo[key] === value ? '' : value,
    };
    GEO_KEYS.slice(GEO_KEYS.indexOf(key) + 1).forEach(k => (next[k] = ''));
    if (next[key]) {
      for (let i = GEO_KEYS.indexOf(key) + 1; i <= levelIndex; i++) {
        let node = GEO;
        for (const k of GEO_KEYS.slice(0, i)) {
          node = node && node[next[k]];
        }
        if (!node) {
          break;
        }
        const options = Array.isArray(node) ? node : Object.keys(node);
        if (options.length !== 1) {
          break;
        }
        next[GEO_KEYS[i]] = options[0];
      }
    }
    setGeo(next);
    setExcluded([]);
    setPeopleQuery('');
  };

  const validate = (): string[] => {
    const errors: string[] = [];
    if (target.ok) {
      if (!recipients.length) {
        errors.push('Select at least one recipient.');
      }
    } else {
      errors.push('Choose an audience.');
    }
    if (!subject.trim()) {
      errors.push('Add a subject.');
    }
    if (!body.trim()) {
      errors.push('Write a message.');
    }
    if (scheduled && !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(when)) {
      errors.push('Pick a date and time as YYYY-MM-DD HH:MM.');
    }
    return errors;
  };

  const review = () => {
    const errors = validate();
    if (errors.length) {
      setError(errors[0]);
    } else {
      setError('');
      setConfirmed(false);
      setConfirmOpen(true);
    }
  };

  /** Large sends need the explicit "I confirm" tick. */
  const needsConfirm =
    recipients.length >= 25 || audience === 'Country' || audience === 'Zone';

  const patch = (id: any, change: (b: any) => any) =>
    setSent(list => list.map(b => (b.id === id ? change({...b}) : b)));

  const send = () => {
    setSent(list => [
      {
        id: Date.now(),
        from: {id: sender.id, name: sender.name, role: sender.role},
        read: [],
        rem: {n: 0, ids: []},
        subject: subject.trim(),
        body: body.trim(),
        level: audience,
        scope: scopeName,
        prio: priority,
        ack: needAck,
        reply: canReply,
        th: {},
        acks: [],
        ch: ['In-app', push && 'Push', email && 'Email'].filter(Boolean),
        at: scheduled ? new Date(when.replace(' ', 'T')).getTime() : Date.now(),
        later: scheduled,
        rec: recipients,
        closed: false,
      },
      ...list,
    ]);
    setConfirmOpen(false);
    setSubject('');
    setBody('');
    setNeedAck(false);
    setScheduled(false);
    setWhen('');
    setCanReply(true);
    setPriority('Normal');
    setStep(1);
    toast(
      scheduled
        ? 'Broadcast scheduled (demo, nothing is actually sent)'
        : `Broadcast sent to ${recipients.length} people (demo, nothing is actually sent)`,
    );
    setTab('ts');
  };

  /** The CMD sees every broadcast; anyone else only their own. */
  const visibleSent = sent.filter(b => sender.cmd || b.from.id === sender.id);
  const withNewReplies = visibleSent.filter(b => totalNewReplies(b) > 0).length;
  const sentShown =
    sentFilter === 'new'
      ? visibleSent.filter(b => totalNewReplies(b) > 0)
      : visibleSent;
  const openMessage = openId != null ? sent.find(b => b.id === openId) : null;

  // Everyone who has received at least one delivered broadcast can be previewed.
  const viewerMap = new Map<string, any>();
  sent
    .filter(b => !b.later)
    .forEach(b => b.rec.forEach((rec: any) => viewerMap.set(rec.id, rec)));
  const viewers = [...viewerMap.values()];
  const viewerId: string =
    viewAs && viewerMap.has(viewAs) ? viewAs : viewers[0]?.id || '';

  const roleCounts: Record<string, number> = {};
  recipients.forEach(e => (roleCounts[e.role] = (roleCounts[e.role] || 0) + 1));

  const peopleShown = audienceByRole.filter(
    e =>
      !peopleQuery ||
      (e.name + e.code + e.role + placeOf(e))
        .toLowerCase()
        .includes(peopleQuery.toLowerCase()),
  );

  const openSent = (id: any) => {
    setOpenId(id);
    setRecipientFilter('all');
    setRecipientQuery('');
    setThreadId('');
  };

  /** Salesperson opens a message: marks it read and the sender's replies seen. */
  const openAsViewer = (id: any) => {
    setViewMessageId(id);
    setDraft('');
    patch(id, b => ({
      ...b,
      read: b.read.includes(viewerId) ? b.read : [...b.read, viewerId],
      th: {
        ...b.th,
        [viewerId]: threadOf(b, viewerId).map(m =>
          m.from === 'mgmt' ? {...m, seen: true} : m,
        ),
      },
    }));
  };

  return {
    toast,
    tab,
    setTab,
    sent,
    sender,
    senderDepth,
    audience,
    geo,
    employeeId,
    setEmployeeId,
    employeeQuery,
    setEmployeeQuery,
    excluded,
    setExcluded,
    hiddenRoles,
    setHiddenRoles,
    peopleQuery,
    setPeopleQuery,
    copyManagers,
    setCopyManagers,
    priority,
    setPriority,
    canReply,
    setCanReply,
    subject,
    setSubject,
    body,
    setBody,
    needAck,
    setNeedAck,
    push,
    setPush,
    email,
    setEmail,
    scheduled,
    setScheduled,
    when,
    setWhen,
    error,
    confirmOpen,
    setConfirmOpen,
    confirmed,
    setConfirmed,
    senderSheet,
    setSenderSheet,
    step,
    setStep,
    sentFilter,
    setSentFilter,
    setOpenId,
    recipientFilter,
    setRecipientFilter,
    recipientQuery,
    setRecipientQuery,
    threadId,
    setThreadId,
    draft,
    setDraft,
    setViewAs,
    viewMessageId,
    setViewMessageId,
    viewAsSheet,
    setViewAsSheet,
    audienceAllowed,
    geoOptions,
    levelIndex,
    reachable,
    target,
    audienceAll,
    audienceByRole,
    recipients,
    scopeName,
    chooseAudience,
    chooseSender,
    pickGeo,
    review,
    needsConfirm,
    patch,
    send,
    visibleSent,
    withNewReplies,
    sentShown,
    openMessage,
    viewerMap,
    viewers,
    viewerId,
    roleCounts,
    peopleShown,
    openSent,
    openAsViewer,
  };
}

export type BroadcastState = ReturnType<typeof useBroadcast>;
