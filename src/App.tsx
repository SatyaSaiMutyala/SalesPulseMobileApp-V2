import React from 'react';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {ToastHost} from './components/ui';
import {RootNavigator} from './navigation/RootNavigator';
import {AppStoreProvider} from './store/AppStore';

export default function App() {
  return (
    <SafeAreaProvider>
      <AppStoreProvider>
        <RootNavigator />
        <ToastHost />
      </AppStoreProvider>
    </SafeAreaProvider>
  );
}
