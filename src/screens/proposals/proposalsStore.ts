import {useSyncExternalStore} from 'react';
import {proposals} from '../../data';
import {TODAY, clone} from './proposalHelpers';

export type ProposalsState = {
  /** Saved proposals (newest first). */
  P: any[];
  /** Templates. */
  TL: any[];
  /** The user the screens are acting / viewing as. */
  who: string;
  /** Id of a saved proposal that Proposal Set-up should reopen. */
  open: number | null;
};

// Shared by Proposal Set-up and Saved proposals, and kept while the app runs.
let state: ProposalsState = {
  P: clone(proposals.P),
  TL: proposals.SEED.map((template: any) => ({
    ...template,
    by: 'Venkata Suman',
    on: TODAY,
    seed: 1,
  })),
  who: 'u14',
  open: null,
};

const listeners = new Set<() => void>();

export const setProposalsState = (patch: Partial<ProposalsState>) => {
  state = {...state, ...patch};
  listeners.forEach(listener => listener());
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

const getSnapshot = () => state;

export const useProposalsState = (): ProposalsState =>
  useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
