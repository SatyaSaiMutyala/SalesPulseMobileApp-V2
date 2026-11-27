import React from 'react';
import {useNavigation} from '@react-navigation/native';
import {EmptyState, Screen} from '../../components/ui';

export function MLDScreen() {
  const navigation = useNavigation<any>();
  return (
    <Screen title="MLD" back onBack={() => navigation.goBack()}>
      <EmptyState text="MLD documents will appear here." />
    </Screen>
  );
}
