import React, {useEffect, useReducer, useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {AppText, Button, Card, Field, Sheet} from '../../components/ui';
import {colors, fs, ms, vs} from '../../theme';
import {useAppStore} from '../../store/AppStore';
import {
  RULES,
  TODAY,
  getLoc,
  metres,
  mins,
  nowHM,
  pinOf,
  quality,
  takeSelfie,
} from '../../services/visits';
import {CheckInSheet, CheckInState} from './CheckInSheet';
import {UpcomingVisitCard, VisitCard} from './VisitCard';
import {VisitProofSheet} from './VisitProofSheet';
import {VisitReportDraft, VisitReportSheet, newReportDraft} from './VisitReportSheet';
import {Chip, dayLabel} from './visitBits';

export {Photo, stampOf} from './VisitPhoto';

type Props = {
  /** The host screen's toast. */
  toast: (message: string) => void;
};

/**
 * Field Force day: today's visits with check-in (selfie + GPS), check-out and
 * meeting notes, what is coming up in the DCR, and the 30-day quality summary.
 * Rendered inside the host screen's scroll area.
 */
export default function VisitsScreen({toast}: Props) {
  const {visits, setVisits} = useAppStore();
  const [, tick] = useReducer((count: number) => count + 1, 0);

  const people: string[] = [
    ...new Set<string>([
      'Gururaja P Devadiga',
      ...visits.map((visit: any) => visit.emp),
      'Javeed Syed',
      'Trapti Chauhan',
      'Syed Arafath',
      'Mohd Yasser',
      'Ganghadhar Naggalla',
    ]),
  ];
  const [person, setPerson] = useState(people[0]);
  const [checkIn, setCheckIn] = useState<CheckInState | null>(null);
  const [report, setReport] = useState<VisitReportDraft | null>(null);
  // null = sheet closed; a string (even '') = the client being typed.
  const [unplanned, setUnplanned] = useState<string | null>(null);
  const [checkingOutId, setCheckingOutId] = useState('');
  const [proofVisit, setProofVisit] = useState<any | null>(null);

  // Keeps the "min so far" and "time with clients" figures moving during a meeting.
  useEffect(() => {
    const timer = setInterval(tick, 30000);
    return () => clearInterval(timer);
  }, []);

  const patchVisit = (id: string, patch: any) =>
    setVisits((current: any[]) =>
      current.map(visit => (visit.id === id ? {...visit, ...patch} : visit)),
    );

  const today = visits.filter((visit: any) => visit.emp === person && visit.date === TODAY);
  const doneCount = today.filter((visit: any) => visit.st === 'done').length;
  const inMeeting = today.find((visit: any) => visit.st === 'in');
  const clientMinutes = today.reduce(
    (total: number, visit: any) =>
      total +
      (visit.out
        ? visit.out.mins
        : visit.st === 'in' && visit.in
        ? mins(visit.in.t, nowHM())
        : 0),
    0,
  );
  const upcoming = visits
    .filter((visit: any) => visit.emp === person && visit.date > TODAY)
    .sort((a: any, b: any) =>
      (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')),
    );

  const startCheckIn = async (visit: any) => {
    // Only one meeting can be open at a time.
    if (inMeeting && inMeeting.id !== visit.id) {
      toast('Check out of ' + inMeeting.client + ' first.');
      return;
    }
    setCheckIn({v: visit, stage: 'work'});
    try {
      const locating = getLoc();
      const photo = await takeSelfie();
      if (!photo) {
        setCheckIn(null);
        toast('Check-in cancelled. A selfie is needed to check in.');
        return;
      }
      const loc = await locating;
      // The client's pin is their earliest in-range check-in; with no pin yet,
      // this check-in becomes the reference point.
      const pin = pinOf(visits, visit.client, visit.id);
      const dist = pin ? metres(pin, loc) : null;
      const range = pin ? ((dist as number) <= RULES.range ? 'ok' : 'out') : 'ref';
      setCheckIn({
        v: visit,
        stage: 'confirm',
        loc,
        ph: photo,
        dist,
        range,
        t: nowHM(),
        reason: '',
        err: '',
      });
    } catch (error: any) {
      setCheckIn({
        v: visit,
        stage: 'error',
        err: String((error && error.message) || error),
      });
    }
  };

  const checkOut = async (visit: any) => {
    setCheckingOutId(visit.id);
    try {
      const loc = await getLoc();
      const time = nowHM();
      const out = {
        t: time,
        la: loc.la,
        lo: loc.lo,
        acc: loc.acc,
        sample: loc.sample,
        moved: metres({la: visit.in.la, lo: visit.in.lo}, loc),
        mins: mins(visit.in.t, time),
      };
      patchVisit(visit.id, {st: 'out', out});
      setReport(newReportDraft(visit));
    } catch (error: any) {
      toast(String((error && error.message) || error));
    }
    setCheckingOutId('');
  };

  const addUnplanned = () => {
    const client = (unplanned || '').trim();
    if (client.length < 2) {
      toast('Enter the client or place.');
      return;
    }
    setVisits((current: any[]) => [
      ...current,
      {
        id: 'V-U' + Date.now(),
        emp: person,
        date: TODAY,
        client: client.toUpperCase(),
        src: 'unplanned',
        st: 'planned',
      },
    ]);
    setUnplanned(null);
    toast('Added to today');
  };

  const summary = quality(visits, person);

  return (
    <>
      <Card style={styles.pad12}>
        <AppText mono sm muted bold style={styles.workingAs}>
          WORKING AS
        </AppText>
        <View style={styles.people}>
          {people.map(name => (
            <Chip
              key={name}
              on={person === name}
              label={name}
              onPress={() => setPerson(name)}
            />
          ))}
        </View>
        <AppText sm muted style={styles.demoNote}>
          Demo control. Once login is in place, each person sees only their own day.
        </AppText>
      </Card>

      <View style={styles.hero}>
        <AppText mono sm bold color={colors.headerSub}>
          {'TODAY · ' + dayLabel(TODAY).toUpperCase()}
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

      {today.length ? (
        today.map((visit: any, index: number) => (
          <VisitCard
            key={visit.id}
            visit={visit}
            index={index}
            visits={visits}
            checkingOut={checkingOutId === visit.id}
            onCheckIn={() => startCheckIn(visit)}
            onCheckOut={() => checkOut(visit)}
            onAddNotes={() => setReport(newReportDraft(visit))}
            onViewPhoto={() => setProofVisit(visit)}
          />
        ))
      ) : (
        <Card style={styles.noVisits}>
          <AppText bold>No visits planned for today</AppText>
          <AppText sm muted style={styles.noVisitsText}>
            {"Publish today's tour plan to the DCR, or add an unplanned visit."}
          </AppText>
        </Card>
      )}
      <Button
        variant="outline"
        icon="add"
        title="Add unplanned visit"
        onPress={() => setUnplanned('')}
      />

      <AppText bold style={styles.heading}>
        Upcoming in the DCR
      </AppText>
      <AppText sm muted style={styles.subheading}>
        Published tour plans and follow-up meetings booked at check-out
      </AppText>
      {upcoming.length ? (
        upcoming.map((visit: any) => <UpcomingVisitCard key={visit.id} visit={visit} />)
      ) : (
        <Card style={styles.pad14}>
          <AppText sm muted>
            Nothing booked ahead yet.
          </AppText>
        </Card>
      )}

      <AppText bold style={styles.heading}>
        Visit quality · last 30 days
      </AppText>
      <AppText sm muted style={styles.subheading}>
        {person + (summary.sample ? ' · includes SAMPLE visits' : '')}
      </AppText>
      {summary.n ? (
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
          {summary.byP.map((row: any) => (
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
            No completed visits in the last 30 days.
          </AppText>
        </Card>
      )}

      <View style={styles.how}>
        <AppText sm bold>
          How a visit is verified
        </AppText>
        <AppText sm muted style={styles.howText}>
          {'A live selfie from the front camera (the gallery is never offered), GPS position and accuracy, and the time, at check-in and again at check-out. Check-ins more than ' +
            RULES.range +
            " m from the client's recorded location need a reason and are flagged. Checking out more than " +
            RULES.outRange +
            ' m from where you checked in, a mock-location app, weak GPS and visits under ' +
            RULES.shortMin +
            ' minutes are flagged. These limits are assumed and can be changed.'}
        </AppText>
      </View>

      <CheckInSheet
        state={checkIn}
        setState={setCheckIn}
        onRetry={startCheckIn}
        patchVisit={patchVisit}
        toast={toast}
      />

      <VisitProofSheet visit={proofVisit} onClose={() => setProofVisit(null)} />

      <VisitReportSheet
        draft={report}
        setDraft={setReport}
        visits={visits}
        setVisits={setVisits}
        toast={toast}
      />

      <Sheet
        visible={unplanned !== null}
        onClose={() => setUnplanned(null)}
        title="Add unplanned visit"
        footer={
          <>
            <Button variant="outline" title="Cancel" onPress={() => setUnplanned(null)} />
            <Button variant="gold" title="Add to today" onPress={addUnplanned} />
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
  workingAs: {marginBottom: vs(6)},
  people: {flexDirection: 'row', flexWrap: 'wrap', gap: ms(6)},
  demoNote: {marginTop: vs(8), fontSize: fs(11.5)},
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
