import React, {createContext, useContext, useMemo, useState} from 'react';
import {
  campsData,
  pipelineLeads,
  pricingRequests,
  seed,
  tours as tourSeed,
} from '../data';
import {SEED as VISIT_SEED} from '../services/visits';

/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * App-wide state for data that screens change (dummy data for now).
 *
 * Each list has a setter beside it. When the APIs arrive, the natural seam is
 * here: replace a `useState(seed)` with the fetched data and its mutations.
 */
export type AppStore = {
  /** Tour plans */
  tours: any[];
  setTours: React.Dispatch<React.SetStateAction<any[]>>;
  /** Field visits (check-in / check-out) */
  visits: any[];
  setVisits: React.Dispatch<React.SetStateAction<any[]>>;
  /** Camp requests */
  camps: any[];
  setCamps: React.Dispatch<React.SetStateAction<any[]>>;
  /** Notifications */
  notifs: any[];
  setNotifs: React.Dispatch<React.SetStateAction<any[]>>;
  /** Simple leads list (home / approvals) */
  leads: any[];
  setLeads: React.Dispatch<React.SetStateAction<any[]>>;
  /** Daily call reports */
  dcrs: any[];
  setDcrs: React.Dispatch<React.SetStateAction<any[]>>;
  /** Expenses */
  exps: any[];
  setExps: React.Dispatch<React.SetStateAction<any[]>>;
  /** Special-price requests */
  pricing: any[];
  setPricing: React.Dispatch<React.SetStateAction<any[]>>;
  /** Attendance */
  att: any[];
  setAtt: React.Dispatch<React.SetStateAction<any[]>>;
  /** Time the user punched in today ("" until they do) */
  punched: string;
  setPunched: React.Dispatch<React.SetStateAction<string>>;
  /** "mgmt" (management view) or "emp" (preview as a sales team member) */
  role: string;
  setRole: React.Dispatch<React.SetStateAction<string>>;
  /** New-test requests */
  test: any[];
  setTest: React.Dispatch<React.SetStateAction<any[]>>;
  /** Partnering requests */
  partner: any[];
  setPartner: React.Dispatch<React.SetStateAction<any[]>>;
  /** Broadcast messages (read-only) */
  bcast: any[];
  /** Saved proposals */
  props: any[];
  setProps: React.Dispatch<React.SetStateAction<any[]>>;
  /** Pipeline: leads, opportunities, accounts */
  pl: any[];
  setPl: React.Dispatch<React.SetStateAction<any[]>>;
};

const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value));

const StoreContext = createContext<AppStore | null>(null);

export function AppStoreProvider({children}: {children: React.ReactNode}) {
  const [tours, setTours] = useState<any[]>(() => clone(tourSeed));
  const [visits, setVisits] = useState<any[]>(() => clone(VISIT_SEED));
  const [camps, setCamps] = useState<any[]>(() => clone(campsData.SEED));
  const [notifs, setNotifs] = useState<any[]>(seed.NOTIFS);
  const [leads, setLeads] = useState<any[]>(seed.LEADS);
  const [dcrs, setDcrs] = useState<any[]>(seed.DCRS);
  const [exps, setExps] = useState<any[]>(seed.EXPS);
  const [pricing, setPricing] = useState<any[]>(() => pricingRequests);
  const [att, setAtt] = useState<any[]>(seed.ATT);
  const [punched, setPunched] = useState('');
  const [role, setRole] = useState('mgmt');
  const [test, setTest] = useState<any[]>(seed.TESTREQ);
  const [partner, setPartner] = useState<any[]>(seed.PARTNER);
  const [props, setProps] = useState<any[]>(seed.PROPS);
  const [pl, setPl] = useState<any[]>(pipelineLeads);

  const value = useMemo<AppStore>(
    () => ({
      tours, setTours,
      visits, setVisits,
      camps, setCamps,
      notifs, setNotifs,
      leads, setLeads,
      dcrs, setDcrs,
      exps, setExps,
      pricing, setPricing,
      att, setAtt,
      punched, setPunched,
      role, setRole,
      test, setTest,
      partner, setPartner,
      bcast: seed.BCAST,
      props, setProps,
      pl, setPl,
    }),
    [tours, visits, camps, notifs, leads, dcrs, exps, pricing, att, punched, role, test, partner, props, pl],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

/** Read and update app state from any screen. */
export function useAppStore(): AppStore {
  const store = useContext(StoreContext);
  if (!store) {
    throw new Error('useAppStore must be used inside <AppStoreProvider>');
  }
  return store;
}
