import {PermissionsAndroid, Platform, TurboModuleRegistry} from 'react-native';
import * as Keychain from 'react-native-keychain';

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
/** `thread`: on a chat message, the chat it belongs to. */
export type PushData = {kind?: string; route?: string; ref?: string; thread?: string};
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

/**
 * Where the phone's notification permission stands for this app:
 *   granted      notifications are allowed
 *   ask          not decided yet: the phone can still show its own "Allow notifications?" question
 *   blocked      turned off ("Don't allow", or in the phone's Settings): only Settings can turn it on again
 *   unavailable  this build of the app has no push at all
 */
export type PushPermission = 'granted' | 'ask' | 'blocked' | 'unavailable';

const ANDROID_ASKS = () => Platform.OS === 'android' && Number(Platform.Version) >= 33;
const POST_NOTIFICATIONS = 'android.permission.POST_NOTIFICATIONS' as any;

/** The permission now, without asking the person anything. */
export async function pushPermission(): Promise<PushPermission> {
  const fcm = messaging();
  if (!fcm) {
    return 'unavailable';
  }
  try {
    // Android: whether the app's notifications are on at all (Firebase reads the phone's setting).
    // iOS: the answer to the question, or NOT_DETERMINED before it was asked.
    const status = await fcm.hasPermission(fcm.getMessaging());
    const S = fcm.AuthorizationStatus;
    if (status === S.AUTHORIZED || status === S.PROVISIONAL || status === S.EPHEMERAL) {
      return 'granted';
    }
    if (Platform.OS === 'ios') {
      return status === S.NOT_DETERMINED ? 'ask' : 'blocked';
    }
    // Android 13+: not yet granted can still be asked; granted but switched off in Settings cannot.
    if (ANDROID_ASKS() && !(await PermissionsAndroid.check(POST_NOTIFICATIONS))) {
      return 'ask';
    }
    return 'blocked';
  } catch {
    return 'blocked';
  }
}

/**
 * Shows the phone's own "Allow notifications?" question. When the phone will not show it any more
 * (the person said no before), the answer is 'blocked' at once: send them to Settings.
 */
export async function askPushPermission(): Promise<PushPermission> {
  const fcm = messaging();
  if (!fcm) {
    return 'unavailable';
  }
  try {
    if (Platform.OS === 'android') {
      if (ANDROID_ASKS()) {
        await PermissionsAndroid.request(POST_NOTIFICATIONS);
      }
    } else {
      await fcm.requestPermission(fcm.getMessaging());
    }
  } catch {
    // Read the outcome below either way.
  }
  const now = await pushPermission();
  return now === 'ask' ? 'blocked' : now;
}

/** This phone's push token, without asking for permission. Null when not allowed or unavailable. */
export async function pushTokenIfAllowed(): Promise<string | null> {
  const fcm = messaging();
  if (!fcm || (await pushPermission()) !== 'granted') {
    return null;
  }
  try {
    const token: string = await fcm.getToken(fcm.getMessaging());
    currentToken = token || '';
    return token || null;
  } catch {
    return null;
  }
}

/*
 * The person's own choice for this phone (More → Notifications on this phone). On unless they turned
 * it off; while off, the phone is not registered with the server, so no pushes come.
 */
const CHOICE = 'com.trustlab.salespulse365.push';

export async function pushWanted(): Promise<boolean> {
  try {
    const found = await Keychain.getGenericPassword({service: CHOICE});
    return !found || found.password !== 'off';
  } catch {
    return true;
  }
}

export async function setPushWanted(on: boolean): Promise<void> {
  try {
    await Keychain.setGenericPassword('push', on ? 'on' : 'off', {
      service: CHOICE,
      accessible: Keychain.ACCESSIBLE.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
    });
  } catch {
    // Not kept: the switch still did its work for now.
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
