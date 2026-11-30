import React from 'react';
import {Screen} from '../../components/ui';
import {useApprovalsInfiniteQuery} from '../../features/approvals/approvalsApi';
import {usePagedList} from '../../hooks/usePagedList';
import {HubList} from '../shared/HubList';

/** "N waiting for you", or nothing when there is none. */
const waiting = (count: number | undefined): string | undefined => (count ? `${count} waiting for you` : undefined);

export function RequestsHub() {
  // What waits for the signed-in person, counted by the server (the Approvals inbox).
  const inbox = usePagedList<any>(useApprovalsInfiniteQuery as any, {per_page: 1});
  const counts = inbox.counts || {};
  return (
    <Screen title="Requests" subtitle="Ask, approve, track" sample={false} onRefresh={inbox.refresh} refreshing={inbox.isRefreshing}>
      <HubList
        items={[
          ['Special Pricing Request', 'Pricing', 'pricetag', waiting(counts.quote)],
          ['Add Test Request', 'TestReq', 'flask'],
          ['Partnering Requests', 'Partner', 'hand-left'],
          ['Camp Requests', 'Camps', 'medkit', waiting(counts.camp)],
          ['Approvals', 'Approvals', 'checkmark-done', waiting(counts.all) || 'Everything waiting for you'],
        ]}
      />
    </Screen>
  );
}
