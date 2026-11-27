import React from 'react';
import {Screen} from '../../components/ui';
import {useAppStore} from '../../store/AppStore';
import {HubList} from '../shared/HubList';

export function RequestsHub() {
  const {camps, pricing} = useAppStore();
  const pendingPricing = pricing.filter((r: any) => r.st === 'Pending').length;
  const pendingCamps = camps.filter((c: any) => c.st === 'Pending').length;
  return (
    <Screen title="Requests" subtitle="Ask, approve, track" sample={false}>
      <HubList
        items={[
          ['Special Pricing Request', 'Pricing', 'pricetag', `${pendingPricing} pending`],
          ['Add Test Request', 'TestReq', 'flask'],
          ['Partnering Requests', 'Partner', 'hand-left'],
          ['Camp Requests', 'Camps', 'medkit', `${pendingCamps} pending`],
          ['Approvals', 'Approvals', 'checkmark-done', 'Everything waiting for you'],
        ]}
      />
    </Screen>
  );
}
