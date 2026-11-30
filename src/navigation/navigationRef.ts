import {createNavigationContainerRef} from '@react-navigation/native';

/**
 * The navigator, reachable from outside a screen: a tapped push notification opens a screen
 * from code that is not inside one.
 */
export const navigationRef = createNavigationContainerRef<any>();

/** Opens a screen by name when the navigator is up and knows it. Returns whether it did. */
export function openScreen(name: string): boolean {
  if (!name || !navigationRef.isReady()) {
    return false;
  }
  const known = navigationRef.getRootState()?.routeNames || [];
  if (!known.includes(name)) {
    return false;
  }
  navigationRef.navigate(name);
  return true;
}
