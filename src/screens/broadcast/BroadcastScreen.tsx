import React from 'react';
import {useNavigation} from '@react-navigation/native';
import {Screen, Segmented} from '../../components/ui';
import BroadcastSheets from './BroadcastSheets';
import Composer from './Composer';
import MessageDetail from './MessageDetail';
import SalespersonView from './SalespersonView';
import SentList from './SentList';
import {useBroadcast} from './useBroadcast';

/** Broadcast: messages from management to the sales team. Route 'Broadcast'. */
export default function BroadcastScreen() {
  const navigation = useNavigation<any>();
  const b = useBroadcast();

  if (b.openMessage) {
    return <MessageDetail b={b} />;
  }

  return (
    <Screen
      title="Broadcast"
      subtitle="Messages to the sales team"
      back
      onBack={() => navigation.goBack()}>
      <Segmented
        value={b.tab}
        onChange={b.setTab}
        options={[
          {key: 'tc', label: 'Compose'},
          {key: 'ts', label: 'Sent & replies', count: b.visibleSent.length},
          {key: 'tv', label: 'Salesperson view'},
        ]}
      />
      {b.tab === 'tc' && <Composer b={b} />}
      {b.tab === 'ts' && <SentList b={b} />}
      {b.tab === 'tv' && <SalespersonView b={b} />}
      <BroadcastSheets b={b} />
    </Screen>
  );
}
