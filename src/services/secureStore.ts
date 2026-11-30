import * as Keychain from 'react-native-keychain';
import type {AuthUser} from '../features/auth/types';

/**
 * The signed-in session, kept in the phone's secure storage (iOS Keychain,
 * Android Keystore). It holds the token and the last known profile, so the app
 * can open straight into the home screen without waiting for the network.
 */
export type StoredSession = {
  token: string;
  expiresAt: string | null;
  user: AuthUser;
};

const SERVICE = 'com.trustlab.salespulse365.session';

export async function saveSession(session: StoredSession): Promise<void> {
  try {
    await Keychain.setGenericPassword('session', JSON.stringify(session), {
      service: SERVICE,
      // Readable after the first unlock, and never copied to another device.
      accessible: Keychain.ACCESSIBLE.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
    });
  } catch {
    // Storage failed: the person stays signed in until the app is closed.
  }
}

export async function loadSession(): Promise<StoredSession | null> {
  try {
    const found = await Keychain.getGenericPassword({service: SERVICE});
    if (!found) {
      return null;
    }
    const session = JSON.parse(found.password) as StoredSession;
    if (!session?.token || !session?.user) {
      return null;
    }
    // A sign-in that has run out is treated as no sign-in.
    if (session.expiresAt && new Date(session.expiresAt).getTime() <= Date.now()) {
      await clearSession();
      return null;
    }
    return session;
  } catch {
    return null;
  }
}

export async function clearSession(): Promise<void> {
  try {
    await Keychain.resetGenericPassword({service: SERVICE});
  } catch {
    // Nothing stored, or storage unavailable: either way there is no session left to use.
  }
}
