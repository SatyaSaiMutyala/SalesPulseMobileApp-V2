import React, {useEffect, useRef, useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {
  AppText,
  Button,
  DateField,
  Field,
  Icon,
  SelectField,
  Sheet,
  Skeleton,
  TimeField,
  showSnack,
} from '../../components/ui';
import type {SelectOption} from '../../components/ui';
import {isApiError} from '../../api/types';
import {
  useCreateDcrCallsMutation,
  useDcrDayQuery,
  useDcrMembersQuery,
  useDcrPlacesQuery,
  useLazyDcrPlacesQuery,
  useLazyDcrRouteQuery,
} from '../../features/dcr/dcrApi';
import type {Place, Visit} from '../../features/dcr/dcrApi';
import {useTourCustomersQuery, useTourPeopleQuery} from '../../features/tour/tourApi';
import {useDebounced} from '../../hooks/useDebounced';
import {colors, fs, ms, s, vs} from '../../theme';
import {todayISO} from '../../utils/dates';

const MAX_CALLS = 10;

type Point = {la: number; lo: number};

/** One call card while it is being filled in. */
type CallDraft = {
  key: number;
  /** Call sequence, '1' to '10' ('' = let the server pick the next free one). */
  n: string;
  doctor: string;
  client: string;
  accountId: number | null;
  from: string;
  fromAt: Point | null;
  to: string;
  toAt: Point | null;
  km: number | null;
  mins: number | null;
  /** True while the distance is only the straight-line estimate. */
  estimated: boolean;
  time: string;
  member: string;
};

let nextKey = 1;
const blankCall = (from = '', fromAt: Point | null = null): CallDraft => ({
  key: nextKey++,
  n: '',
  doctor: '',
  client: '',
  accountId: null,
  from,
  fromAt,
  to: '',
  toAt: null,
  km: null,
  mins: null,
  estimated: false,
  time: '',
  member: '',
});

const travelText = (mins: number) =>
  mins >= 60 ? `${Math.floor(mins / 60)} hr ${mins % 60} min` : `${mins} min`;

type Props = {
  visible: boolean;
  onClose: () => void;
  /** Management may file for a day that is over. */
  anyDate: boolean;
};

/**
 * "Create New DCR": the day's basic information, then one card per call (sequence, doctor,
 * hospital / business, from and to location with the road distance, appointment time and,
 * on a joint-work day, the team member). Calls already saved for the day show as locked
 * "Submitted" tiles. Every card is saved with its own details; the server checks it all again.
 */
export function CreateDcrSheet({visible, onClose, anyDate}: Props) {
  const today = todayISO();
  const [employee, setEmployee] = useState('');
  const [date, setDate] = useState(today);
  const [joint, setJoint] = useState(false);
  const [calls, setCalls] = useState<CallDraft[]>(() => [blankCall()]);
  const [error, setError] = useState('');
  /** Which box is being typed in: the server suggests for that one. */
  const [active, setActive] = useState<{key: number; field: 'client' | 'from' | 'to'} | null>(null);

  const {data: people = []} = useTourPeopleQuery();
  const {data: members = []} = useDcrMembersQuery(undefined, {skip: !visible || !joint});
  const dayQuery = useDcrDayQuery({date, employee: employee || undefined}, {skip: !visible});
  const day = dayQuery.data && dayQuery.data.date === date ? dayQuery.data : undefined;
  const [createCalls, {isLoading: saving}] = useCreateDcrCallsMutation();
  const [findPlaces] = useLazyDcrPlacesQuery();
  const [findRoute] = useLazyDcrRouteQuery();

  const saved: Visit[] = day ? day.visits.filter(visit => visit.visitId) : [];
  const savedKey = saved.map(visit => visit.id).join(',');
  const lastTo = saved.length ? saved[saved.length - 1].to || '' : '';

  // A fresh form each time it opens.
  useEffect(() => {
    if (visible) {
      setEmployee('');
      setDate(todayISO());
      setJoint(false);
      setCalls([blankCall()]);
      setError('');
      setActive(null);
    }
  }, [visible]);

  // The day's joint-work answer and the last saved place carry into the form.
  const seeded = useRef('');
  useEffect(() => {
    const mark = date + '|' + employee + '|' + savedKey;
    if (!visible || !day || seeded.current === mark) {
      return;
    }
    seeded.current = mark;
    if (saved.length) {
      setJoint(day.joint);
    }
    // The first new card starts where the last saved call ended, unless it is being filled in already.
    setCalls(list =>
      list.length === 1 && !list[0].client && !list[0].from && lastTo ? [{...list[0], from: lastTo}] : list,
    );
  }, [visible, day, date, employee, savedKey, saved.length, lastTo]);

  const patch = (key: number, changes: Partial<CallDraft>) => {
    setCalls(list => list.map(call => (call.key === key ? {...call, ...changes} : call)));
    setError('');
  };

  /** Works out the road distance once both ends of a call are known places. */
  const measure = (key: number, fromAt: Point | null, toAt: Point | null) => {
    if (!fromAt || !toAt) {
      patch(key, {km: null, mins: null, estimated: false});
      return;
    }
    findRoute({from: fromAt, to: toAt}, true)
      .unwrap()
      .then(route => patch(key, {km: route.km, mins: route.mins, estimated: route.estimated}))
      .catch(() => patch(key, {km: null, mins: null, estimated: false}));
  };

  const setPlace = (call: CallDraft, field: 'from' | 'to', place: Place) => {
    const at = {la: place.la, lo: place.lo};
    patch(call.key, field === 'from' ? {from: place.name, fromAt: at} : {to: place.name, toAt: at});
    measure(call.key, field === 'from' ? at : call.fromAt, field === 'to' ? at : call.toAt);
    setActive(null);
  };

  /** A place typed (or filled in) without being picked: take the best match, so the distance can still be worked out. */
  const locate = (key: number, field: 'from' | 'to', text: string) => {
    if (text.trim().length < 3) {
      return;
    }
    findPlaces(text.trim(), true)
      .unwrap()
      .then(found => {
        if (!found.length) {
          return;
        }
        const at = {la: found[0].la, lo: found[0].lo};
        setCalls(list =>
          list.map(call => {
            if (call.key !== key || call[field] !== text || call[field === 'from' ? 'fromAt' : 'toAt']) {
              return call;
            }
            const next = {...call, [field === 'from' ? 'fromAt' : 'toAt']: at};
            setTimeout(() => measure(key, next.fromAt, next.toAt), 0);
            return next;
          }),
        );
      })
      .catch(() => {});
  };

  const addCall = () => {
    const last = calls[calls.length - 1];
    // A new call starts where the previous one ends.
    setCalls([...calls, blankCall(last?.to || lastTo, last?.toAt || null)]);
    setError('');
  };

  const changeDay = (changes: {date?: string; employee?: string}) => {
    // Another day (or person) has its own saved calls: the cards start again.
    if (changes.date !== undefined) {
      setDate(changes.date);
    }
    if (changes.employee !== undefined) {
      setEmployee(changes.employee);
    }
    setCalls([blankCall()]);
    setJoint(false);
    setError('');
    setActive(null);
  };

  const submit = () => {
    if (saving) {
      return;
    }
    const filled = calls.filter(call => call.client.trim() || call.doctor.trim() || call.to.trim() || call.n);
    if (!date) {
      setError('Please select a date.');
      return;
    }
    if (!filled.length) {
      setError('Please add at least one new call.');
      return;
    }
    if (filled.some(call => !call.client.trim())) {
      setError('Please select a hospital/business.');
      return;
    }
    createCalls({
      date,
      employee: employee || undefined,
      joint,
      calls: filled.map(call => ({
        n: call.n ? Number(call.n) : undefined,
        client: call.client.trim(),
        accountId: call.accountId,
        doctor: call.doctor.trim(),
        from: call.from.trim(),
        to: call.to.trim(),
        km: call.km,
        mins: call.mins,
        time: call.time,
        member: joint ? call.member : '',
      })),
    })
      .unwrap()
      .then(result => {
        showSnack(result.message);
        onClose();
      })
      // The snackbar has shown it; keep it in the form too.
      .catch(reason => setError('Failed: ' + (isApiError(reason) ? reason.message : 'An error occurred while submitting the form.')));
  };

  const employeeOptions: SelectOption[] = people.slice(1).map(person => ({
    label: person.name,
    value: person.code || person.name,
    note: [person.code, person.role].filter(Boolean).join(' · ') || undefined,
  }));
  const memberOptions: SelectOption[] = members.map(member => ({
    label: member.name,
    value: member.name,
    note: [member.code, member.role].filter(Boolean).join(' · ') || undefined,
  }));
  const usedNumbers = new Set<string>([
    ...saved.map(visit => String(visit.n || '')),
    ...calls.map(call => call.n).filter(Boolean),
  ]);
  const full = saved.length + calls.length >= MAX_CALLS;
  const locked = !!day && !day.can_file;

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Create New DCR"
      footer={
        <>
          <Button variant="outline" title="Cancel" disabled={saving} onPress={onClose} />
          <Button variant="gold" title="Submit DCR" loading={saving} disabled={locked} onPress={submit} />
        </>
      }>
      <AppText sm muted style={styles.intro}>
        Fill in the details below
      </AppText>

      <View style={styles.section}>
        <View style={styles.sectionHead}>
          <Icon name="person-outline" size={18} color={colors.green} />
          <AppText bold>Basic Information</AppText>
        </View>
        {employeeOptions.length > 0 ? (
          <SelectField
            label="Employee Name"
            value={employee}
            options={employeeOptions}
            onChange={value => changeDay({employee: value})}
            placeholder={people[0] ? people[0].name + ' (me)' : 'Me'}
          />
        ) : (
          <Field label="Employee Name" value={people[0]?.name || ''} readOnly />
        )}
        <DateField
          label="Date"
          value={date}
          min={anyDate ? undefined : today}
          clearable={false}
          onChange={value => changeDay({date: value})}
        />
        <AppText bold style={styles.label}>
          Full-Day Joint Work
        </AppText>
        <View style={styles.chips}>
          {[
            ['Yes', true],
            ['No', false],
          ].map(([text, value]) => (
            <Pressable
              key={String(text)}
              onPress={() => {
                setJoint(value as boolean);
                setError('');
              }}
              accessibilityRole="button"
              accessibilityLabel={'Joint work ' + text}
              accessibilityState={{selected: joint === value}}
              style={[styles.chip, joint === value && styles.chipOn]}>
              <AppText sm bold color={joint === value ? colors.white : colors.ink}>
                {String(text)}
              </AppText>
            </Pressable>
          ))}
        </View>
      </View>

      {dayQuery.isFetching && !day ? (
        <Skeleton kind="lines" count={3} />
      ) : (
        saved.map(visit => (
          <View key={visit.id} style={styles.saved}>
            <Icon name="lock-closed" size={18} color={colors.ok} />
            <View style={styles.flex}>
              <AppText sm bold color={colors.ok}>
                {`Call ${visit.n ?? ''} · Submitted`}
              </AppText>
              <AppText sm muted>
                {[visit.doctor, visit.client, visit.km !== null && visit.km !== undefined ? visit.km + ' km' : '']
                  .filter(Boolean)
                  .join(' · ')}
              </AppText>
            </View>
          </View>
        ))
      )}

      {locked ? (
        <AppText sm bold color={colors.bad} style={styles.lockedNote}>
          This day is over, so calls can no longer be added to it.
        </AppText>
      ) : (
        calls.map((call, index) => (
          <CallCard
            key={call.key}
            call={call}
            title={calls.length > 1 ? `Call Details ${index + 1}` : 'Call Details'}
            canRemove={calls.length > 1}
            usedNumbers={usedNumbers}
            joint={joint}
            memberOptions={memberOptions}
            active={active && active.key === call.key ? active.field : null}
            onActive={field => {
              // Leaving a place box that was typed, not picked: find it, so the distance can be worked out.
              if (active && active.key === call.key && active.field !== 'client' && active.field !== field) {
                const left = active.field;
                if (!call[left === 'from' ? 'fromAt' : 'toAt']) {
                  locate(call.key, left, call[left]);
                }
              }
              setActive(field ? {key: call.key, field} : null);
            }}
            onChange={changes => patch(call.key, changes)}
            onRemove={() => setCalls(list => list.filter(other => other.key !== call.key))}
            onPickPlace={(field, place) => setPlace(call, field, place)}
            onPickBusiness={(name, id, place) => {
              // Choosing the business fills in where it is; the distance follows from that.
              patch(call.key, {client: name, accountId: id, ...(place ? {to: place, toAt: null} : {})});
              setActive(null);
              if (place) {
                locate(call.key, 'to', place);
              }
            }}
            onLeavePlace={field => {
              if (!call[field === 'from' ? 'fromAt' : 'toAt']) {
                locate(call.key, field, call[field]);
              }
            }}
          />
        ))
      )}

      {!locked && (
        <Button
          variant="outline"
          icon="add-circle-outline"
          title={full ? 'Maximum 10 calls' : 'Add More Call Details'}
          disabled={full}
          onPress={addCall}
        />
      )}
      {!!error && (
        <AppText sm bold color={colors.bad} style={styles.error}>
          {error}
        </AppText>
      )}
    </Sheet>
  );
}

type CardProps = {
  call: CallDraft;
  title: string;
  canRemove: boolean;
  usedNumbers: Set<string>;
  joint: boolean;
  memberOptions: SelectOption[];
  active: 'client' | 'from' | 'to' | null;
  onActive: (field: 'client' | 'from' | 'to' | null) => void;
  onChange: (changes: Partial<CallDraft>) => void;
  onRemove: () => void;
  onPickPlace: (field: 'from' | 'to', place: Place) => void;
  onPickBusiness: (name: string, accountId: number, place: string) => void;
  onLeavePlace: (field: 'from' | 'to') => void;
};

/** One call of the form. Suggestions for the box being typed in come from the server. */
function CallCard({
  call,
  title,
  canRemove,
  usedNumbers,
  joint,
  memberOptions,
  active,
  onActive,
  onChange,
  onRemove,
  onPickPlace,
  onPickBusiness,
  onLeavePlace,
}: CardProps) {
  const typed = active ? call[active].trim() : '';
  const needle = useDebounced(typed, 350);
  const ready = !!active && needle === typed;
  const {data: businesses} = useTourCustomersQuery(needle, {skip: !(ready && active === 'client' && needle.length >= 2)});
  const {data: places} = useDcrPlacesQuery(needle, {skip: !(ready && active !== 'client' && needle.length >= 3)});

  const sequenceOptions: SelectOption[] = Array.from({length: MAX_CALLS}, (_, i) => String(i + 1))
    .filter(n => n === call.n || !usedNumbers.has(n))
    .map(n => ({label: 'Call ' + n, value: n}));

  const placeBox = (field: 'from' | 'to', label: string) => (
    <>
      <Field
        label={label}
        value={call[field]}
        onChangeText={text => {
          // Typing over a picked place makes it text again, until a suggestion is chosen.
          onChange(field === 'from' ? {from: text, fromAt: null, km: null, mins: null} : {to: text, toAt: null, km: null, mins: null});
          onActive(field);
        }}
        onSubmit={() => {
          onActive(null);
          onLeavePlace(field);
        }}
        placeholder={'Enter ' + label}
      />
      {active === field && ready && !!places && places.length > 0 && (
        <View style={styles.suggestions}>
          {places.map((place, i) => (
            <Pressable
              key={place.name + i}
              onPress={() => onPickPlace(field, place)}
              accessibilityRole="button"
              style={[styles.suggestion, i > 0 && styles.suggestionLine]}>
              <AppText sm>{place.name}</AppText>
            </Pressable>
          ))}
        </View>
      )}
    </>
  );

  return (
    <View style={styles.section}>
      <View style={styles.sectionHead}>
        <Icon name="call-outline" size={18} color={colors.green} />
        <AppText bold style={styles.flex}>
          {title}
        </AppText>
        {canRemove && (
          <Pressable onPress={onRemove} hitSlop={10} accessibilityLabel={'Remove ' + title}>
            <Icon name="trash-outline" size={20} color={colors.bad} />
          </Pressable>
        )}
      </View>

      <SelectField
        label="Call Sequence"
        value={call.n}
        options={sequenceOptions}
        onChange={n => onChange({n})}
        placeholder="Select Sequence"
        searchable={false}
      />
      <Field label="Doctor Name" value={call.doctor} onChangeText={doctor => onChange({doctor})} placeholder="Enter doctor name" />

      <Field
        label="Hospital / Business Name"
        value={call.client}
        onChangeText={text => {
          onChange({client: text, accountId: null});
          onActive('client');
        }}
        placeholder="Search and select business"
        hint={call.accountId ? 'Linked to the pipeline' : undefined}
      />
      {active === 'client' && ready && !!businesses && businesses.length > 0 && (
        <View style={styles.suggestions}>
          {businesses.map((business, i) => (
            <Pressable
              key={business.id}
              onPress={() => onPickBusiness(business.name, business.id, business.place)}
              accessibilityRole="button"
              style={[styles.suggestion, i > 0 && styles.suggestionLine]}>
              <AppText sm bold>
                {business.name}
              </AppText>
              <AppText sm muted style={styles.note}>
                {[business.is_account ? 'Account' : 'Lead', business.place].filter(Boolean).join(' · ')}
              </AppText>
            </Pressable>
          ))}
        </View>
      )}

      {placeBox('from', 'From Location')}
      {placeBox('to', 'To Location')}

      <AppText bold style={styles.label}>
        Distance (km)
      </AppText>
      <View style={styles.distance}>
        <Icon name="navigate-outline" size={18} color={colors.mute} />
        <AppText sm bold={call.km !== null} muted={call.km === null} style={styles.flex}>
          {call.km !== null ? `${call.km.toFixed(1)} km${call.estimated ? ' (straight line)' : ''}` : 'Auto-calculated after selecting locations'}
        </AppText>
      </View>
      {call.mins !== null && (
        <AppText sm muted style={styles.travel}>
          {'Est. travel time: ' + travelText(call.mins)}
        </AppText>
      )}

      <TimeField label="Appointment Time" value={call.time} onChange={time => onChange({time})} />

      {joint && (
        <SelectField
          label="Team Member"
          value={call.member}
          options={memberOptions}
          loading={!memberOptions.length}
          onChange={member => onChange({member})}
          placeholder="Select Member"
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  intro: {marginBottom: vs(10)},
  section: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: ms(16),
    padding: ms(12),
    marginBottom: vs(12),
    backgroundColor: colors.white,
  },
  sectionHead: {flexDirection: 'row', alignItems: 'center', gap: ms(8), marginBottom: vs(10)},
  label: {fontSize: fs(14), marginBottom: vs(6)},
  chips: {flexDirection: 'row', gap: ms(8)},
  chip: {
    paddingHorizontal: s(22),
    height: vs(38),
    borderRadius: ms(10),
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: colors.fieldBorder,
    backgroundColor: colors.white,
  },
  chipOn: {backgroundColor: colors.green, borderColor: colors.green},
  saved: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ms(10),
    backgroundColor: '#DDF1E6',
    borderRadius: ms(12),
    padding: ms(12),
    marginBottom: vs(10),
  },
  lockedNote: {marginBottom: vs(10)},
  suggestions: {
    marginTop: vs(-8),
    marginBottom: vs(12),
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: ms(10),
    overflow: 'hidden',
    backgroundColor: colors.white,
  },
  suggestion: {padding: ms(10)},
  suggestionLine: {borderTopWidth: 1, borderColor: colors.line},
  note: {fontSize: fs(12)},
  distance: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ms(8),
    minHeight: vs(48),
    borderWidth: 1.5,
    borderColor: colors.line,
    borderRadius: ms(14),
    paddingHorizontal: s(14),
    backgroundColor: colors.pressed,
    marginBottom: vs(14),
  },
  travel: {marginTop: vs(-10), marginBottom: vs(14)},
  error: {marginTop: vs(10)},
});
