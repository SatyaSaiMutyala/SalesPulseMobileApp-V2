import React, {useEffect} from 'react';
import {Provider} from 'react-redux';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {ToastHost} from './components/ui';
import {selectUser} from './features/auth/authSlice';
import {restoreSession} from './features/auth/authThunks';
import {BroadcastWatcher} from './features/broadcast/BroadcastWatcher';
import {mastersApi} from './features/masters/mastersApi';
import {NotificationWatcher} from './features/notifications/NotificationWatcher';
import {RootNavigator} from './navigation/RootNavigator';
import {store as appStore} from './store';
import type {AppStore} from './store';
import {AppStoreProvider, useAppStore} from './store/AppStore';
import {useAppDispatch, useAppSelector} from './store/hooks';

/**
 * Reads the saved sign-in when the app opens, keeps the sample-data store's role
 * (which decides the menus) equal to the signed-in person's real role, and loads
 * the dropdown lists.
 */
function Session() {
  const dispatch = useAppDispatch();
  const user = useAppSelector(selectUser);
  const {setRole} = useAppStore();

  useEffect(() => {
    dispatch(restoreSession());
  }, [dispatch]);

  useEffect(() => {
    if (user) {
      setRole(user.role);
    }
  }, [user, setRole]);

  // Fetch the dropdown lists as soon as someone is signed in, and keep them for the whole
  // session, so every form's pickers open instantly.
  const userId = user?.id;
  useEffect(() => {
    if (!userId) {
      return;
    }
    const lists = dispatch(mastersApi.endpoints.dropdowns.initiate());
    return () => lists.unsubscribe();
  }, [dispatch, userId]);

  return null;
}

/** `store` is passed in by tests; the app uses the real one. */
export default function App({store = appStore}: {store?: AppStore}) {
  return (
    <Provider store={store}>
      <SafeAreaProvider>
        <AppStoreProvider>
          <Session />
          <RootNavigator />
          <NotificationWatcher />
          <BroadcastWatcher />
          <ToastHost />
        </AppStoreProvider>
      </SafeAreaProvider>
    </Provider>
  );
}
