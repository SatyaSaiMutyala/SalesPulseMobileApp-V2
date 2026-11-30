import {useEffect, useRef} from 'react';
import {AppState} from 'react-native';
import {baseApi} from '../../api/baseApi';
import {showSnack} from '../../components/ui';
import {openLive} from '../../services/live';
import {useAppDispatch, useAppSelector} from '../../store/hooks';
import {selectToken, selectUser} from '../auth/authSlice';
import {broadcastApi, useBroadcastLiveQuery} from './broadcastApi';
import {getOpenThread, putMessage, raiseTicks, setLive, tellTyping} from './liveState';

/**
 * Keeps Broadcast live while someone is signed in. It draws nothing.
 *
 * It opens one line to the server and, when something happens (a broadcast arrives, a chat
 * message, the other person's ticks, "typing"), changes what is on screen straight away.
 * A message for a chat that is not open is announced at the top of the screen.
 *
 * Without the line (server not set up for it, or no network) nothing breaks: the screens ask
 * the server again every few seconds instead.
 */
export function BroadcastWatcher() {
  const dispatch = useAppDispatch();
  const userId = useAppSelector(selectUser)?.id;
  const {data: live} = useBroadcastLiveQuery(undefined, {skip: !userId});
  // The token is read when the line (re)joins, so a refreshed sign-in is used without reconnecting.
  const token = useRef<string | null>(null);
  token.current = useAppSelector(selectToken);

  const {enabled, key, host, port, tls, channel} = live || ({} as Partial<NonNullable<typeof live>>);

  useEffect(() => {
    if (!userId || !enabled || !key || !host || !channel) {
      setLive(false);
      return;
    }
    const lists = () => dispatch(broadcastApi.util.invalidateTags(['Broadcasts', 'BroadcastThreads']));
    const everything = () => dispatch(broadcastApi.util.invalidateTags(['Broadcasts', 'BroadcastThreads', 'Chat']));

    const onEvent = (_event: string, data: any) => {
      if (!data || typeof data !== 'object') {
        return;
      }
      const thread = Number(data.thread) || 0;
      switch (data.type) {
        case 'message': {
          const message = data.message;
          if (thread && message) {
            putMessage(dispatch, thread, message);
            if (!message.mine && getOpenThread() !== thread) {
              // Two grey ticks for the writer, and a line at the top of my screen.
              dispatch(broadcastApi.endpoints.chatDelivered.initiate(thread));
              showSnack(`${message.from}\n${message.text || (message.file ? '📎 ' + message.file.name : '')}`);
            }
          }
          lists();
          break;
        }
        case 'delivered':
        case 'seen':
          if (thread && (data.by === 'mgmt' || data.by === 'sales')) {
            raiseTicks(dispatch, thread, data.by, data.type);
          }
          lists();
          break;
        case 'typing':
          if (thread) {
            tellTyping(thread);
          }
          break;
        case 'ack':
          lists();
          if (thread) {
            dispatch(broadcastApi.util.invalidateTags([{type: 'Chat', id: thread}]));
          }
          break;
        case 'notice':
          // A bell notification (an approval, a request, a broadcast): the bell asks again now,
          // and NotificationWatcher shows its banner.
          dispatch(baseApi.util.invalidateTags(['Notifications']));
          break;
        default:
          // broadcast (a new one, or a reminder), closed, reopened, removed
          everything();
      }
    };

    let wasConnected = false;
    const stop = openLive({
      target: {key, host, port: port || 443, tls: !!tls, channel},
      token: () => token.current,
      onEvent,
      onState: connected => {
        setLive(connected);
        // Back on the line after a gap: fetch what was missed meanwhile.
        if (connected && wasConnected) {
          everything();
        }
        wasConnected = wasConnected || connected;
      },
    });
    // The phone may have slept: on coming back to the front, catch up at once.
    const front = AppState.addEventListener('change', state => state === 'active' && everything());

    return () => {
      front.remove();
      stop();
      setLive(false);
    };
  }, [dispatch, userId, enabled, key, host, port, tls, channel]);

  return null;
}
