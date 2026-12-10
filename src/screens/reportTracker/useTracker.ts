import {useEffect, useMemo, useState} from 'react';
import {useIsFocused} from '@react-navigation/native';
import {useReportTrackerQuery} from '../../features/reportTracker/reportTrackerApi';
import {model, pdt, sof, stats} from './rtat';
import type {Span} from './rtat';

export type Tracker = NonNullable<ReturnType<typeof useTracker>['m']>;
export type Clock = Tracker['clock'];

/**
 * The Report Tracker data for every tracker screen: one cached call (GET /report-tracker), refreshed every
 * 2 minutes while a tracker screen is open, and a clock that ticks every 30 s so a visit turns overdue on
 * screen when its due time passes. Also the lookups the screens share.
 */
export function useTracker() {
  const focused = useIsFocused();
  const query = useReportTrackerQuery(undefined, {pollingInterval: focused ? 120000 : 0});
  const {data, fulfilledTimeStamp} = query;
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setTick(n => n + 1), 30000);
    return () => clearInterval(t);
  }, []);

  const m = useMemo(() => {
    if (!data) {
      return null;
    }
    // The server's clock, moved on by the time since it answered (as the website's ticking clock).
    const elapsed = fulfilledTimeStamp ? Math.max(0, Date.now() - fulfilledTimeStamp) : 0;
    const now = new Date(+pdt(data.now) + elapsed);
    const z = (n: number) => String(n).padStart(2, '0');
    const stamp = `${now.getFullYear()}-${z(now.getMonth() + 1)}-${z(now.getDate())} ${z(now.getHours())}:${z(now.getMinutes())}:00`;
    const base = model({...data, now: data.now ? stamp : data.now});
    // Visits grouped by client once, so a long client list does not filter every visit per client.
    const byClient = new Map<string, any[]>();
    base.visits.forEach(v => {
      const list = byClient.get(v.cl);
      list ? list.push(v) : byClient.set(v.cl, [v]);
    });
    const salesName = new Map(base.sales.map(([key, name]) => [key, name]));
    const clientName = new Map(base.clients.map(cl => [cl.id, cl.n]));
    return {
      ...base,
      byClient,
      sname: (key: string) => salesName.get(key) || '—',
      cname: (id: string) => clientName.get(id) || '',
      /** The visits of one client, of one sales person's clients, or of every client. */
      scope: (opts: {client?: string | null; who?: string | null}) => {
        if (opts.client) {
          return byClient.get(opts.client) || [];
        }
        if (opts.who) {
          return base.clients.filter(cl => cl.o === opts.who).flatMap(cl => byClient.get(cl.id) || []);
        }
        return base.visits;
      },
    };
    // `tick` re-reads the clock every 30 s.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, tick, fulfilledTimeStamp]);

  return {...query, m};
}

/**
 * Each client's counts, the most overdue first (the website's client list). With picked days (`d`, from–to), their
 * counts, and only the clients with a visit registered or due in them.
 */
export function clientRows(m: Tracker, who: string, d: Span | null = null) {
  return m.clients
    .filter(cl => !who || cl.o === who)
    .map(cl => ({cl, o: stats(m.clock, m.byClient.get(cl.id) || [], d)}))
    .filter(x => d == null || x.o.sched > 0 || x.o.dlv > 0)
    .sort((a, b) => b.o.od - a.o.od || b.o.pendT - a.o.pendT || a.cl.n.localeCompare(b.cl.n));
}

/** A visit's state, worked out once for a list. */
export const withState = (c: Clock, visits: any[]) => visits.map(r => ({r, s: sof(c, r)}));
