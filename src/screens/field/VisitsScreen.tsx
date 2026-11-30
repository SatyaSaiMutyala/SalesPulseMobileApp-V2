import React, {useEffect, useReducer, useRef, useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {AppText, Button, Card, Field, SelectField, Sheet, showSnack, Skeleton} from '../../components/ui';
import type {SelectOption} from '../../components/ui';
import type {ApiError} from '../../api/types';
import {isApiError} from '../../api/types';
import {
  useAddPlannedVisitMutation,
  useCheckInMutation,
  useCheckOutMutation,
  useDcrDayQuery,
  useDcrOptionsQuery,
  useRemovePlannedVisitMutation,
  useVisitAddressMutation,
  useVisitQualityQuery,
} from '../../features/dcr/dcrApi';
import type {Visit} from '../../features/dcr/dcrApi';
import {useTourPeopleQuery} from '../../features/tour/tourApi';
import {getFix, metresBetween, takeSelfie} from '../../services/location';
import type {Fix} from '../../services/location';
import {mins, nowHM} from '../../services/visits';
import {colors, fs, ms, vs} from '../../theme';
import {CheckInSheet, CheckInState} from './CheckInSheet';
import {CheckOutForm, CheckOutSheet} from './CheckOutSheet';
import {UpcomingVisitCard, VisitCard} from './VisitCard';
import {VisitProofSheet} from './VisitProofSheet';
import {VisitReportDraft, VisitReportSheet, newReportDraft} from './VisitReportSheet';
import {dayLabel} from './visitBits';

export {Photo, stampOf} from './VisitPhoto';

const NO_VISITS: Visit[] = [];
const NO_LIST: string[] = [];
// Used until the server's own limits arrive.
const RULES = {range: 150, outRange: 200, weakGps: 100, shortMin: 5, repeatDays: 30};
const errorText = (error: unknown) =>
  isApiError(error) ? error.message : String((error && (error as any).message) || error);

/**
 * Field Force day: today's visits with check-in (selfie + GPS), check-out and
 * meeting notes, what is coming up in the DCR, and the 30-day quality summary.
 * Rendered inside the host screen's scroll area.
 *
 * Everything comes from the server (features/dcr/dcrApi.ts). A person acts only on
 * their own day; a manager can look at a team member's day without acting on it.
 */
export default function VisitsScreen() {
  const [, tick] = useReducer((count: number) => count + 1, 0);

  /** '' = my own day; otherwise the code (or name) of the team member being looked at. */
  const [person, setPerson] = useState('');
  const [checkIn, setCheckIn] = useState<CheckInState | null>(null);
  const [report, setReport] = useState<VisitReportDraft | null>(null);
  // null = sheet closed; a string (even '') = the client being typed.
  const [unplanned, setUnplanned] = useState<string | null>(null);
  const [checkingOut, setCheckingOut] = useState<Visit | null>(null);
  const [checkOutError, setCheckOutError] = useState('');
  const outFix = useRef<Fix | null>(null);
  const [proofVisit, setProofVisit] = useState<Visit | null>(null);

  const dayQuery = useDcrDayQuery(person ? {employee: person} : undefined);
  const day = dayQuery.data;
  const {data: options} = useDcrOptionsQuery();
  const {data: people = []} = useTourPeopleQuery();
  const {data: summary} = useVisitQualityQuery(person || undefined);
  const [sendCheckIn, {isLoading: checkingIn}] = useCheckInMutation();
  const [sendCheckOut, {isLoading: savingCheckOut}] = useCheckOutMutation();
  const [findAddress] = useVisitAddressMutation();
  const [addPlanned, {isLoading: adding}] = useAddPlannedVisitMutation();
  const [removePlanned] = useRemovePlannedVisitMutation();
  const rules = options?.rules || RULES;

  // Keeps the "min so far" and "time with clients" figures moving during a meeting.
  useEffect(() => {
    const timer = setInterval(tick, 30000);
    return () => clearInterval(timer);
  }, []);

  const today = day?.visits || NO_VISITS;
  const upcoming = day?.upcoming || NO_VISITS;
  const canAct = !!day?.can.act;
  const doneCount = today.filter(visit => visit.st === 'done').length;
  const inMeeting = today.find(visit => visit.st === 'in');
  const clientMinutes = today.reduce(
    (total, visit) =>
      total +
      (visit.out ? visit.out.mins : visit.st === 'in' && visit.in ? mins(visit.in.t, nowHM()) : 0),
    0,
  );

  const peopleOptions: SelectOption[] = people.slice(1).map(one => ({
    label: one.name,
    value: one.code || one.name,
    note: [one.code, one.role].filter(Boolean).join(' · ') || undefined,
  }));

  /** Looks for the position; the Check In page fills in when it arrives. */
  const locate = (visit: Visit) => {
    setCheckIn(state => (state && state.v.id === visit.id ? {...state, loc: undefined, locError: ''} : state));
    getFix()
      .then(fix => {
        // With no reference point yet, this check-in becomes it. The server works this out again.
        const pin = visit.pin || null;
        const dist = pin ? metresBetween(pin, fix) : null;
        const range = pin ? ((dist as number) <= rules.range ? 'ok' : 'out') : 'ref';
        setCheckIn(state => (state && state.v.id === visit.id ? {...state, loc: fix, locError: '', dist, range, err: ''} : state));
        // The address is looked up by the server; a check-in still works without one.
        findAddress({la: fix.la, lo: fix.lo})
          .unwrap()
          .then(addr => setCheckIn(state => (state && state.v.id === visit.id ? {...state, addr: addr || 'Address not found'} : state)))
          .catch(() => setCheckIn(state => (state && state.v.id === visit.id ? {...state, addr: 'Address not found'} : state)));
      })
      .catch(error => setCheckIn(state => (state && state.v.id === visit.id ? {...state, locError: errorText(error)} : state)));
  };

  const startCheckIn = (visit: Visit) => {
    // Only one meeting can be open at a time (the server refuses a second one too).
    if (inMeeting && inMeeting.id !== visit.id) {
      showSnack('Check out of ' + inMeeting.client + ' first.', 'error');
      return;
    }
    setCheckIn({v: visit, stage: 'ask', t: nowHM(), reason: '', hq: '', err: ''});
    // The location is looked for while the person takes the selfie.
    locate(visit);
  };

  const openCamera = async () => {
    setCheckIn(state => (state ? {...state, shooting: true, err: ''} : state));
    try {
      const photo = await takeSelfie();
      // No photo (camera closed): stay where we were. With one, go to the Check In page.
      setCheckIn(state =>
        state ? {...state, shooting: false, ...(photo ? {ph: photo, stage: 'review' as const} : {})} : state,
      );
    } catch (error) {
      setCheckIn(state => (state ? {...state, shooting: false, err: errorText(error)} : state));
    }
  };

  const submitCheckIn = (state: CheckInState) => {
    if (!state.loc || !state.ph || !state.v.ref) {
      return;
    }
    sendCheckIn({
      ref: state.v.ref,
      la: state.loc.la,
      lo: state.loc.lo,
      acc: state.loc.acc,
      mock: state.loc.mock,
      addr: state.addr && state.addr !== 'Address not found' ? state.addr : '',
      reason: (state.reason || '').trim(),
      hq: state.hq,
      photo: state.ph,
    })
      .unwrap()
      .then(result => {
        setCheckIn(null);
        showSnack(result.message);
      })
      .catch((error: ApiError) => setCheckIn(current => (current ? {...current, err: errorText(error)} : current)));
  };

  const startCheckOut = (visit: Visit) => {
    setCheckOutError('');
    setCheckingOut(visit);
    // Where the phone is at check-out is recorded when it can be read; it is never waited for.
    outFix.current = null;
    getFix()
      .then(fix => {
        outFix.current = fix;
      })
      .catch(() => {});
  };

  const submitCheckOut = (form: CheckOutForm) => {
    const visit = checkingOut;
    if (!visit || !visit.visitId) {
      return;
    }
    const fix = outFix.current;
    sendCheckOut({id: visit.visitId, ...form, ...(fix ? {la: fix.la, lo: fix.lo, acc: fix.acc} : {})})
      .unwrap()
      .then(result => {
        setCheckingOut(null);
        showSnack(result.message);
      })
      .catch(error => setCheckOutError(errorText(error)));
  };

  const addUnplanned = () => {
    const client = (unplanned || '').trim();
    if (client.length < 2) {
      showSnack('Enter the client or place.', 'error');
      return;
    }
    addPlanned({client})
      .unwrap()
      .then(result => {
        setUnplanned(null);
        showSnack(result.message);
      })
      .catch(() => {});
  };

  const remove = (visit: Visit) =>
    removePlanned(visit.id)
      .unwrap()
      .then(result => showSnack(result.message))
      .catch(() => {});

  return (
    <>
      {peopleOptions.length > 0 && (
        <SelectField
          label="Whose day"
          value={person}
          options={peopleOptions}
          onChange={setPerson}
          placeholder="My own day"
        />
      )}
      {!!person && !!day && (
        <AppText sm muted style={styles.viewing}>
          {'You are looking at ' + day.person.name + "'s day. Only they can check in and out."}
        </AppText>
      )}

      <View style={styles.hero}>
        <AppText mono sm bold color={colors.headerSub}>
          {'TODAY' + (day ? ' · ' + dayLabel(day.date).toUpperCase() : '') + (day?.hq ? ' · ' + day.hq.toUpperCase() : '')}
        </AppText>
        <AppText xl color={colors.white} style={styles.heroCount}>
          {doneCount + ' of ' + today.length + ' visits done'}
        </AppText>
        <View style={styles.track}>
          <View
            style={[
              styles.trackFill,
              {width: `${today.length ? (doneCount / today.length) * 100 : 0}%`},
            ]}
          />
        </View>
        <View style={styles.heroStats}>
          {[
            ['Planned', String(today.length)],
            ['Completed', String(doneCount)],
            [
              'Time with clients',
              Math.floor(clientMinutes / 60) + 'h ' + (clientMinutes % 60) + 'm',
            ],
          ].map(([label, value]) => (
            <View key={label} style={styles.flex}>
              <AppText mono sm color="#B9DDD5" style={styles.heroStatLabel}>
                {label.toUpperCase()}
              </AppText>
              <AppText bold color={colors.white}>
                {value}
              </AppText>
            </View>
          ))}
        </View>
      </View>

      {dayQuery.isLoading ? (
        <Skeleton kind="day" />
      ) : dayQuery.error && !day ? (
        <Card style={styles.loading}>
          <AppText bold>{errorText(dayQuery.error)}</AppText>
          <View style={styles.retry}>
            <Button title="Try again" icon="refresh" small variant="outline" onPress={() => dayQuery.refetch()} />
          </View>
        </Card>
      ) : today.length ? (
        today.map((visit, index) => (
          <VisitCard
            key={visit.id}
            visit={visit}
            index={index}
            noResult={options?.no_result || NO_LIST}
            canAct={canAct}
            checkingOut={false}
            onCheckIn={() => startCheckIn(visit)}
            onCheckOut={() => startCheckOut(visit)}
            onAddNotes={() => setReport(newReportDraft(visit))}
            onViewPhoto={() => setProofVisit(visit)}
            onRemove={visit.src === 'unplanned' && visit.st === 'planned' ? () => remove(visit) : undefined}
          />
        ))
      ) : (
        <Card style={styles.noVisits}>
          <AppText bold>No visits planned for today</AppText>
          <AppText sm muted style={styles.noVisitsText}>
            {day?.tour_plan && !day.tour_plan.published
              ? "Today's tour plan is not published yet. Publish it to the DCR, or add an unplanned visit."
              : "Publish today's tour plan to the DCR, or add an unplanned visit."}
          </AppText>
        </Card>
      )}
      {canAct && (
        <Button
          variant="outline"
          icon="add"
          title="Add unplanned visit"
          onPress={() => setUnplanned('')}
        />
      )}

      <AppText bold style={styles.heading}>
        Upcoming in the DCR
      </AppText>
      <AppText sm muted style={styles.subheading}>
        Published tour plans and follow-up meetings booked at check-out
      </AppText>
      {upcoming.length ? (
        upcoming.map(visit => <UpcomingVisitCard key={visit.id} visit={visit} />)
      ) : (
        <Card style={styles.pad14}>
          <AppText sm muted>
            Nothing booked ahead yet.
          </AppText>
        </Card>
      )}

      <AppText bold style={styles.heading}>
        {'Visit quality · last ' + rules.repeatDays + ' days'}
      </AppText>
      <AppText sm muted style={styles.subheading}>
        {day ? day.person.name : ''}
      </AppText>
      {summary && summary.n ? (
        <Card style={styles.pad12}>
          <View style={styles.statGrid}>
            {[
              ['Visits completed', String(summary.n)],
              ['Average time at client', summary.avg + ' min'],
              ['Met owner / doctor', summary.dm + '%'],
              ['Visits with a result', summary.res + '%'],
              ['Self-planned', summary.own + '%'],
              ['Repeat visits, no result', String(summary.rep)],
              ['Visits with a flag', String(summary.flag)],
            ].map(([label, value]) => (
              <View key={label} style={styles.stat}>
                <AppText mono sm muted style={styles.statLabel}>
                  {label.toUpperCase()}
                </AppText>
                <AppText bold>{value}</AppText>
              </View>
            ))}
          </View>
          <AppText mono sm muted bold style={styles.byPurpose}>
            BY PURPOSE
          </AppText>
          {summary.byP.map(row => (
            <View key={row.k} style={styles.purposeRow}>
              <AppText sm style={styles.flex}>
                {row.k}
              </AppText>
              <AppText sm bold color={row.r ? colors.ok : '#8A1F12'}>
                {row.n + ' visit' + (row.n > 1 ? 's' : '') + ' · ' + row.r + ' with a result'}
              </AppText>
            </View>
          ))}
        </Card>
      ) : (
        <Card style={styles.pad14}>
          <AppText sm muted>
            {'No completed visits in the last ' + rules.repeatDays + ' days.'}
          </AppText>
        </Card>
      )}

      <View style={styles.how}>
        <AppText sm bold>
          How a visit is verified
        </AppText>
        <AppText sm muted style={styles.howText}>
          {'A live selfie from the front camera (the gallery is never offered), GPS position and accuracy, and the time, at check-in and again at check-out. Check-ins more than ' +
            rules.range +
            " m from the client's recorded location need a reason and are flagged. Checking out more than " +
            rules.outRange +
            ' m from where you checked in, a mock-location app, weak GPS and visits under ' +
            rules.shortMin +
            ' minutes are flagged.'}
        </AppText>
      </View>

      <CheckInSheet
        state={checkIn}
        setState={setCheckIn}
        onOpenCamera={openCamera}
        onRetryLocation={() => checkIn && locate(checkIn.v)}
        onSubmit={submitCheckIn}
        saving={checkingIn}
        rules={rules}
        // Asked once a day: before the first check-in.
        hqTypes={day && !day.hq ? options?.hq_types || NO_LIST : NO_LIST}
      />

      <CheckOutSheet
        visit={checkingOut}
        onClose={() => setCheckingOut(null)}
        onSubmit={submitCheckOut}
        saving={savingCheckOut}
        error={checkOutError}
      />

      <VisitProofSheet visit={proofVisit} onClose={() => setProofVisit(null)} />

      <VisitReportSheet draft={report} setDraft={setReport} options={options} />

      <Sheet
        visible={unplanned !== null}
        onClose={() => setUnplanned(null)}
        title="Add unplanned visit"
        footer={
          <>
            <Button variant="outline" title="Cancel" onPress={() => setUnplanned(null)} />
            <Button variant="gold" title="Add to today" loading={adding} onPress={addUnplanned} />
          </>
        }>
        <AppText sm muted style={styles.unplannedNote}>
          {'For a visit that was not on the tour plan. It is marked "Unplanned" in the DCR.'}
        </AppText>
        <Field
          label="Client or place *"
          value={unplanned || ''}
          onChangeText={text => setUnplanned(text)}
          placeholder="Location or customer"
        />
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  pad12: {padding: ms(12)},
  pad14: {padding: ms(14)},
  viewing: {marginTop: vs(-6), marginBottom: vs(10)},
  loading: {alignItems: 'center', padding: ms(26), gap: ms(8)},
  retry: {flexDirection: 'row', width: ms(170)},
  hero: {
    backgroundColor: colors.deep,
    borderRadius: ms(18),
    padding: ms(16),
    marginBottom: vs(12),
  },
  heroCount: {fontSize: fs(30), marginVertical: vs(4)},
  track: {height: vs(8), borderRadius: ms(4), backgroundColor: '#FFFFFF33'},
  trackFill: {height: vs(8), borderRadius: ms(4), backgroundColor: colors.gold},
  heroStats: {flexDirection: 'row', marginTop: vs(12)},
  heroStatLabel: {fontSize: fs(10)},
  noVisits: {alignItems: 'center', padding: ms(22)},
  noVisitsText: {textAlign: 'center', marginTop: vs(4)},
  heading: {fontSize: fs(18), marginTop: vs(18)},
  subheading: {marginBottom: vs(10)},
  statGrid: {flexDirection: 'row', flexWrap: 'wrap'},
  stat: {width: '50%', paddingVertical: vs(6)},
  statLabel: {fontSize: fs(10.5)},
  byPurpose: {marginTop: vs(8), marginBottom: vs(4)},
  purposeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: ms(8),
    paddingVertical: vs(5),
    borderTopWidth: 1,
    borderColor: colors.line,
  },
  how: {
    backgroundColor: '#F7F4EA',
    borderRadius: ms(12),
    padding: ms(12),
    marginTop: vs(4),
  },
  howText: {marginTop: vs(4)},
  unplannedNote: {marginBottom: vs(10)},
});
