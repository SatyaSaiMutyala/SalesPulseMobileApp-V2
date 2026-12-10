import {broadcastApi} from '../features/broadcast/broadcastApi';
import type {AppDispatch} from '../store';
import {openScreen} from './navigationRef';

/**
 * Where a notification leads. The server stamps each one (Mobile\Notify\Notifier) with `route`, a
 * screen name the website reads too, and `ref`, the record it is about:
 *
 *   route          ref                         opens
 *   Pricing        quote number                Quote {id}: the quote, with its approve / reply actions
 *   Camps          camp request number         Camp {id}
 *   TestReq        test request number         TestReq {open}: the request's sheet
 *   Partner        partnering request number   Partner {open}: the request
 *   Climit         credit limit request (web)  CreditLimit {id}
 *   CreditLimit    credit limit request        CreditLimit {id}
 *   PSaved         proposal reference or id    PSaved {open}: the saved list, on that proposal
 *   Broadcast      broadcast id (+ thread)     the chat with the sender (BroadcastChat {thread}); for
 *                                              the sender, the broadcast's people (BroadcastSent {id})
 *   anything else  —                           that screen when the app has it
 *
 * Without a ref, or for a screen the app does not have, the notifications list opens.
 */
export type NoticeLink = {route?: string | null; ref?: string | null; thread?: string | number | null};

type Target = {name: string; params?: Record<string, unknown>};

/** The screen for a notification that needs no lookup; null when it needs one (a broadcast). */
export function targetOf({route, ref}: NoticeLink): Target | null {
  const id = (ref || '').trim();
  switch (route || '') {
    case '':
      return {name: 'Notifications'};
    case 'Pricing':
      return id ? {name: 'Quote', params: {id}} : {name: 'Pricing'};
    case 'Camps':
      return id ? {name: 'Camp', params: {id}} : {name: 'Camps'};
    case 'TestReq':
      return id ? {name: 'TestReq', params: {open: id}} : {name: 'TestReq'};
    case 'Partner':
      return id ? {name: 'Partner', params: {open: id}} : {name: 'Partner'};
    case 'Climit':
    case 'CreditLimit':
      return id ? {name: 'CreditLimit', params: {id}} : {name: 'CreditRequests', params: {view: 'todo'}};
    case 'PSaved':
      return id ? {name: 'PSaved', params: {open: id}} : {name: 'PSaved'};
    case 'Broadcast':
    case 'BroadcastChat':
      return null;
    default:
      return {name: route as string};
  }
}

/** Opens what a notification is about (a tapped push, or a row on the bell). */
export async function openNotification(link: NoticeLink, dispatch: AppDispatch): Promise<void> {
  const target = targetOf(link);
  if (target) {
    if (!openScreen(target.name, target.params)) {
      openScreen('Notifications');
    }
    return;
  }
  // A broadcast or a chat message on one.
  const thread = Number(link.thread) || (link.route === 'BroadcastChat' ? Number(link.ref) : 0);
  if (thread) {
    openScreen('BroadcastChat', {thread});
    return;
  }
  const id = Number(link.ref) || 0;
  if (!id) {
    openScreen('Broadcast');
    return;
  }
  try {
    // The same broadcast is a chat for whoever received it and a list of people for its sender.
    const found: any = await dispatch(broadcastApi.endpoints.sentBroadcast.initiate(id, {subscribe: false, forceRefetch: true})).unwrap();
    if (found?.box === 'inbox' && found.thread) {
      openScreen('BroadcastChat', {thread: Number(found.thread)});
    } else {
      openScreen('BroadcastSent', {id});
    }
  } catch {
    // Removed, or not reachable now: the broadcast list (the API layer has said why).
    openScreen('Broadcast');
  }
}
