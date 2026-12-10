import {createNavigationContainerRef} from '@react-navigation/native';

/**
 * The navigator, reachable from outside a screen: a tapped push notification opens a screen
 * from code that is not inside one.
 */
export const navigationRef = createNavigationContainerRef<any>();

type Target = {name: string; params?: Record<string, unknown>};

/**
 * A screen asked for before it could open: the navigator not up yet (a push tapped while the app
 * was closed), or the person not signed in yet. Opened as soon as it can be (`openPendingScreen`,
 * called by the navigator when it is ready and whenever its state changes).
 */
let pending: Target | null = null;

/** True once the signed-in screens are there (the login screen has no "Tabs"). */
const signedInReady = () =>
  navigationRef.isReady() && (navigationRef.getRootState()?.routeNames || []).includes('Tabs');

const go = ({name, params}: Target) => {
  if (params) {
    (navigationRef as any).navigate(name, params);
  } else {
    navigationRef.navigate(name);
  }
};

/**
 * Opens a screen by name. Returns false only for a name this app does not have; a screen asked
 * for before the app is ready opens once it is.
 */
export function openScreen(name: string, params?: Record<string, unknown>): boolean {
  if (!name) {
    return false;
  }
  if (!signedInReady()) {
    pending = {name, params};
    return true;
  }
  if (!(navigationRef.getRootState()?.routeNames || []).includes(name)) {
    return false;
  }
  go({name, params});
  return true;
}

/** Opens the screen that was asked for too early, now that it can (see `pending`). */
export function openPendingScreen(): void {
  if (!pending || !signedInReady()) {
    return;
  }
  const target = pending;
  pending = null;
  if ((navigationRef.getRootState()?.routeNames || []).includes(target.name)) {
    go(target);
  } else {
    navigationRef.navigate('Notifications');
  }
}
