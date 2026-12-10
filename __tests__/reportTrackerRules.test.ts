/** The Report Tracker rules (a port of the website's rtat.js) against visits worked out by hand. */
import {byDate, holds, model, popList, sof, stTxt, stats} from '../src/screens/reportTracker/rtat';

const row = (over: any) => ({
  id: 'X', cl: 'TS301HSPP', pt: 'A Patient', age: 40, t: 'Test', dp: 'Biochemistry', rt: 'LP', tat: 0, reg: '2026-12-05',
  rcv: '2026-12-05 09:00:00', sch: '2026-12-05 18:00:00', rel: null, stage: 'In lab', ls: '', hr: '', hs: null, hm: 0, hn: 0,
  lf: null, lt: null, lr: '', ll: false, ...over,
});
const yesterday = {reg: '2026-12-04', rcv: '2026-12-04 09:00:00', sch: '2026-12-04 18:00:00'};
const data = {
  now: '2026-12-05 11:00:00', synced: '2026-12-05 10:55:00', sales: [['TLE1', 'Ravi Kumar']] as [string, string][],
  clients: [{id: 'TS301HSPP', n: 'Sri Chakra Hospital', ty: 'Hospital', ter: 'Hyderabad', o: 'TLE1'}],
  reports: [
    row({id: 'V1', t: 'HbA1c'}),                                         // due today, still to release
    row({id: 'V1', t: 'Lipid', rel: '2026-12-05 10:30:00'}),             //   (one test already out)
    row({id: 'V2', t: 'CBC', ...yesterday}),                             // overdue since yesterday 18:00
    row({id: 'V3', t: 'TSH', ...yesterday, rel: '2026-12-04 20:00:00'}), // released 2 h late
    row({id: 'V4', t: 'FBS', sch: '2026-12-05 12:00:00', hr: 'Fasting sample needed', hs: '2026-12-05 10:00:00'}), // on hold
    row({id: 'V5', t: 'Culture', rcv: null, sch: null}),                 // sample not received yet
    row({id: 'V6', t: 'LFT', reg: '2026-12-03', rcv: '2026-12-03 09:00:00', sch: '2026-12-03 18:00:00', rel: '2026-12-03 17:00:00'}), // on time
  ],
};

test('tests are grouped into visits that take their worst test', () => {
  const m = model(data);
  expect(m.visits).toHaveLength(6);
  const v1 = m.visits.find(v => v.id === 'V1');
  expect(v1.n).toBe(2);
  expect(v1.t).toBe('HbA1c +1 more');
  expect(sof(m.clock, v1).k).toBe('due');
  expect(stTxt(m.clock, v1, sof(m.clock, v1))).toBe('Due 18:00 · in 7 h');
});

test('the counts are the website counts', () => {
  const m = model(data);
  const o = stats(m.clock, m.visits);
  expect(o).toMatchObject({
    sched: 3,   // V1, V4, V5 registered today
    dlv: 2,     // V1, V4 due today (V5 has no sample)
    rel: 0,
    pendT: 2,
    pendHold: 1,
    hold: 1, holdP: 1, holdD: 0,
    od: 1, oldest: 17,
    late: 1,
    tot: 2, on: 1, pct: 50,
  });
});

test('each status reads as on the website', () => {
  const m = model(data);
  const s = (id: string) => {
    const v = m.visits.find(x => x.id === id);
    return [sof(m.clock, v).k, stTxt(m.clock, v, sof(m.clock, v))];
  };
  expect(s('V2')).toEqual(['od', 'Overdue by 17 h']);
  expect(s('V3')).toEqual(['late', 'Released late · Yesterday 20:00 · 2 h after schedule']);
  expect(s('V4')).toEqual(['hold', 'On hold 1 h · Fasting sample needed · clock paused']);
  expect(s('V5')).toEqual(['ns', 'Sample not received yet']);
  expect(s('V6')).toEqual(['rel', 'Released 3 Dec 17:00']);
});

test('the lists behind the counts, by date and on hold', () => {
  const m = model(data);
  expect(popList(m.clock, 'od', m.visits).map(x => x.r.id)).toEqual(['V2']);
  expect(popList(m.clock, 'pendT', m.visits).map(x => x.r.id).sort()).toEqual(['V1', 'V4']);
  expect(byDate(m.clock, m.visits)[0]).toMatchObject({day: 0, sched: 3});
  expect(holds(m.clock, m.visits).now.map(x => x.t.t)).toEqual(['FBS']);
});
