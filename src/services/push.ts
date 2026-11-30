import {PermissionsAndroid, Platform, TurboModuleRegistry} from 'react-native';

/**
 * Push notifications (Firebase Cloud Messaging).
 *
 * Everything here goes through the native Firebase module, which exists only in an app that was
 * built after the library was added. So before the library is loaded at all, the phone is asked
 * whether it has that native module. In an older build (and under Jest) it does not: push is
 * then simply off and the bell keeps working by asking the server.
 *
 * The check matters: loading the library without its native side does not throw something a
 * `try` can catch here. React Native reports it as a fatal error ("NativeRNFBTurboApp could not
 * be found") and shows a red screen.
 */

/** What a push carries besides its title and text. */
export type PushData = {kind?: string; route?: string; ref?: string};
export type PushMessage = {title: string; body: string; data: PushData};

type Unsubscribe = () => void;

let messagingModule: any | null | undefined;

/** The native modules the Firebase library needs; all must be in the app that is running. */
const NATIVE_MODULES = ['NativeRNFBTurboApp', 'NativeRNFBTurboUtils', 'NativeRNFBTurboMessaging'];

/** The messaging library, or null when this build of the app does not have its native side. */
const messaging = (): any | null => {
  if (messagingModule === undefined) {
    messagingModule = null;
    try {
      // `get` answers null for a missing module; it never throws and never reports an error.
      if (NATIVE_MODULES.every(name => TurboModuleRegistry.get(name) != null)) {
        const loaded = require('@react-native-firebase/messaging');
        loaded.getMessaging();
        messagingModule = loaded;
      }
    } catch {
      messagingModule = null;
    }
  }
  return messagingModule;
};

/** The token this phone was last registered with (sent along at sign-out so pushes stop). */
let currentToken = '';
export const lastPushToken = (): string => currentToken;

const toMessage = (remote: any): PushMessage => ({
  title: String(remote?.notification?.title || ''),
  body: String(remote?.notification?.body || ''),
  data: (remote?.data || {}) as PushData,
});

/** True when this build can receive pushes at all. */
export const pushAvailable = (): boolean => messaging() !== null;

/**
 * Asks the person to allow notifications (once; the phone remembers the answer) and returns
 * this phone's push token. Null when push is unavailable or was not allowed.
 */
export async function getPushToken(): Promise<string | null> {
  const fcm = messaging();
  if (!fcm) {
    return null;
  }
  try {
    if (Platform.OS === 'android') {
      // Android 13+ asks; older versions allow notifications without asking.
      if (Number(Platform.Version) >= 33) {
        const answer = await PermissionsAndroid.request('android.permission.POST_NOTIFICATIONS' as any);
        if (answer !== PermissionsAndroid.RESULTS.GRANTED) {
          return null;
        }
      }
    } else {
      const status = await fcm.requestPermission(fcm.getMessaging());
      const allowed = status === fcm.AuthorizationStatus.AUTHORIZED || status === fcm.AuthorizationStatus.PROVISIONAL;
      if (!allowed) {
        return null;
      }
    }
    const token: string = await fcm.getToken(fcm.getMessaging());
    currentToken = token || '';
    return token || null;
  } catch {
    return null;
  }
}

/** Called with the new token whenever Firebase replaces this phone's token. */
export function onPushTokenChange(handler: (token: string) => void): Unsubscribe {
  const fcm = messaging();
  if (!fcm) {
    return () => {};
  }
  return fcm.onTokenRefresh(fcm.getMessaging(), (token: string) => {
    currentToken = token;
    handler(token);
  });
}

/** A push that arrives while the app is open (the phone shows no banner of its own then). */
export function onPushWhileOpen(handler: (message: PushMessage) => void): Unsubscribe {
  const fcm = messaging();
  if (!fcm) {
    return () => {};
  }
  return fcm.onMessage(fcm.getMessaging(), (remote: any) => handler(toMessage(remote)));
}

/** The person tapped a push: while the app was in the background, or to open it from closed. */
export function onPushOpened(handler: (message: PushMessage) => void): Unsubscribe {
  const fcm = messaging();
  if (!fcm) {
    return () => {};
  }
  fcm
    .getInitialNotification(fcm.getMessaging())
    .then((remote: any) => remote && handler(toMessage(remote)))
    .catch(() => {});
  return fcm.onNotificationOpenedApp(fcm.getMessaging(), (remote: any) => handler(toMessage(remote)));
}
