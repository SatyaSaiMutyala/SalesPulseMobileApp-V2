import {useSyncExternalStore} from 'react';
import type {AppDispatch} from '../../store';
import {broadcastApi} from './broadcastApi';
import type {ChatMessage, MessageStatus} from './broadcastApi';

/**
 * Small pieces of state shared by the live connection and the chat screens: is the line up,
 * which chat is on screen, and who is typing. Kept outside Redux because they change often
 * and nothing needs to be saved.
 */

// ---- Is the live line up? -------------------------------------------------------------------

let connected = false;
const listeners = new Set<() => void>();

export const setLive = (value: boolean) => {
  if (connected !== value) {
    connected = value;
    listeners.forEach(l => l());
  }
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** True while updates arrive by themselves. When false, screens ask the server every few seconds. */
export const useLive = () => useSyncExternalStore(subscribe, () => connected, () => connected);

/** How often a screen asks again: rarely with the live line up (a safety net), often without it. */
export const useAskEvery = (withoutLive: number, withLive = 60000) => (useLive() ? withLive : withoutLive);

// ---- Which chat is open ---------------------------------------------------------------------

let openThread: number | null = null;
/** The chat screen says which chat it shows, so a new message there is not announced twice. */
export const setOpenThread = (thread: number | null) => {
  openThread = thread;
};
export const getOpenThread = () => openThread;

// ---- Typing ---------------------------------------------------------------------------------

type TypingListener = (thread: number) => void;
const typingListeners = new Set<TypingListener>();
export const tellTyping = (thread: number) => typingListeners.forEach(l => l(thread));
export const onTyping = (listener: TypingListener) => {
  typingListeners.add(listener);
  return () => {
    typingListeners.delete(listener);
  };
};

// ---- Changing a chat that is already loaded -------------------------------------------------

const RANK: Record<MessageStatus, number> = {failed: 0, sending: 0, sent: 1, delivered: 2, seen: 3};

/** Adds a message to a loaded chat, or replaces the "sending" copy of it. Newest first. */
export const putMessage = (dispatch: AppDispatch, thread: number, message: ChatMessage) =>
  dispatch(
    broadcastApi.util.updateQueryData('chat', thread, chat => {
      const at = chat.messages.findIndex(
        m => m.id === message.id || (!!message.client_id && m.client_id === message.client_id),
      );
      if (at >= 0) {
        // Never step a tick backwards (a late answer after "seen" already arrived).
        const status = RANK[chat.messages[at].status] > RANK[message.status] ? chat.messages[at].status : message.status;
        chat.messages[at] = {...message, status};
      } else {
        chat.messages.unshift(message);
      }
    }),
  );

/** Changes one message of a loaded chat (found by its client id). */
export const patchMessage = (dispatch: AppDispatch, thread: number, clientId: string, change: Partial<ChatMessage>) =>
  dispatch(
    broadcastApi.util.updateQueryData('chat', thread, chat => {
      const found = chat.messages.find(m => m.client_id === clientId);
      if (found) {
        Object.assign(found, change);
      }
    }),
  );

/** The other person received or saw my messages: move the ticks forward. */
export const raiseTicks = (dispatch: AppDispatch, thread: number, by: 'mgmt' | 'sales', status: 'delivered' | 'seen') =>
  dispatch(
    broadcastApi.util.updateQueryData('chat', thread, chat => {
      if (chat.head.side === by) {
        return; // It was me, on another device.
      }
      chat.messages.forEach(m => {
        if (m.mine && RANK[m.status] >= RANK.sent && RANK[m.status] < RANK[status]) {
          m.status = status;
        }
      });
      if (by === 'sales' && RANK[chat.head.broadcast_status] < RANK[status]) {
        chat.head.broadcast_status = status;
      }
    }),
  );
