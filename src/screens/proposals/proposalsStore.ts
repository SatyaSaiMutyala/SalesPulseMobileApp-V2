import {useSyncExternalStore} from 'react';

/** What Saved proposals hands over to Proposal Set-up: the proposal to reopen. */
export type ProposalsState = {
  /** Id of a saved proposal that Proposal Set-up should reopen. */
  open: number | null;
};

let state: ProposalsState = {open: null};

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
