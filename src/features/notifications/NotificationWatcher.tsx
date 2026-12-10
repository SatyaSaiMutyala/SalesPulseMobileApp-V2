import {useEffect, useRef} from 'react';
import {AppState, Platform} from 'react-native';
import {showSnack} from '../../components/ui';
import {openNotification} from '../../navigation/openNotification';
import {getPushToken, onPushOpened, onPushTokenChange, onPushWhileOpen, pushWanted} from '../../services/push';
import {useAppDispatch, useAppSelector} from '../../store/hooks';
import {selectUser} from '../auth/authSlice';
import {notificationsApi, useRegisterDeviceMutation, useUnreadNotificationsQuery} from './notificationsApi';

/** How often the bell asks the server while the app is open. */
const CHECK_EVERY_MS = 60000;

/**
 * Keeps notifications alive while someone is signed in. It draws nothing.
 *
 *  - The bell: asks the server for the unread count every minute, and at once when the app
 *    comes back to the front.
 *  - In-app banner: when a notification arrives that was not there before, its title is shown
 *    at the top of whatever screen is open.
 *  - Push: registers this phone with the server, refreshes the bell when a push arrives while
 *    the app is open, and opens the right screen when a push is tapped.
 */
export function NotificationWatcher() {
  const dispatch = useAppDispatch();
  const userId = useAppSelector(selectUser)?.id;
  const {data, refetch} = useUnreadNotificationsQuery(undefined, {skip: !userId, pollingInterval: CHECK_EVERY_MS});
  const [registerDevice] = useRegisterDeviceMutation();

  // The newest notification already known. Null until the first answer, so signing in does not
  // announce old ones.
  const newestSeen = useRef<number | null>(null);
  useEffect(() => {
    newestSeen.current = null;
  }, [userId]);

  useEffect(() => {
    if (!data) {
      return;
    }
    const latest = data.latest;
    const latestId = latest ? latest.id : 0;
    if (newestSeen.current !== null && latest && latestId > newestSeen.current) {
      showSnack(latest.body ? `${latest.title}\n${latest.body}` : latest.title);
    }
    newestSeen.current = Math.max(newestSeen.current ?? 0, latestId);
  }, [data]);

  // Back to the front: check at once, do not wait for the minute.
  useEffect(() => {
    if (!userId) {
      return;
    }
    const listener = AppState.addEventListener('change', state => {
      if (state === 'active') {
        refetch();
      }
    });
    return () => listener.remove();
  }, [userId, refetch]);

  useEffect(() => {
    if (!userId) {
      return;
    }
    let alive = true;
    // Not while the person has turned notifications off for this phone (More screen).
    const register = (token: string) =>
      pushWanted().then(wanted => {
        if (alive && wanted) {
          registerDevice({token, platform: Platform.OS === 'ios' ? 'ios' : 'android'});
        }
      });
    pushWanted()
      .then(wanted => (wanted ? getPushToken() : null))
      .then(token => {
        if (alive && token) {
          register(token);
        }
      });
    const refresh = () => dispatch(notificationsApi.util.invalidateTags(['Notifications']));
    const stops = [
      onPushTokenChange(register),
      // The banner comes from the bell's new answer, so a push shows once, not twice.
      onPushWhileOpen(refresh),
      onPushOpened(message => {
        refresh();
        // The exact record: the quote, the camp, the request, the chat (navigation/openNotification).
        openNotification(message.data, dispatch);
      }),
    ];
    return () => {
      alive = false;
      stops.forEach(stop => stop());
    };
  }, [userId, registerDevice, dispatch]);

  return null;
}
