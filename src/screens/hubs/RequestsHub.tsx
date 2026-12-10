import React from 'react';
import {Screen} from '../../components/ui';
import {useApprovalsInfiniteQuery} from '../../features/approvals/approvalsApi';
import {selectUser} from '../../features/auth/authSlice';
import {usePagedList} from '../../hooks/usePagedList';
import {useAppSelector} from '../../store/hooks';
import {HubList, type HubItem} from '../shared/HubList';

/** "N waiting for you", or nothing when there is none. */
const waiting = (count: number | undefined): string | undefined => (count ? `${count} waiting for you` : undefined);

export function RequestsHub() {
  const user = useAppSelector(selectUser);
  // Only people who approve (management, managers, anyone with a team) see Approvals and Credit limit.
  // A profile saved before the server sent the flag falls back to the role.
  const approver = user?.can_approve ?? user?.role === 'mgmt';
  // What waits for the signed-in person, counted by the server (the Approvals inbox).
  const inbox = usePagedList<any>(useApprovalsInfiniteQuery as any, {per_page: 1});
  const counts = inbox.counts || {};
  const items: HubItem[] = [
    ['Special Pricing Request', 'Pricing', 'pricetag', waiting(counts.quote)],
    ['Add Test Request', 'TestReq', 'flask'],
    ['Partnering Requests', 'Partner', 'hand-left'],
    ['Camp Requests', 'Camps', 'medkit', waiting(counts.camp)],
    // Everyone: the increases they raised and "New request"; approvers also decide here ("Waiting for me").
    approver && counts.credit
      ? ['Credit Limit Increase', 'CreditRequests', 'card', waiting(counts.credit), {view: 'todo'}]
      : ['Credit Limit Increase', 'CreditRequests', 'card', approver ? 'Raise, track and decide increases' : 'Raise and track limit increases'],
  ];
  if (approver) {
    items.push(['Approvals', 'Approvals', 'checkmark-done', waiting(counts.all) || 'Everything waiting for you']);
  }
  return (
    <Screen title="Requests" subtitle="Ask, approve, track" sample={false} onRefresh={inbox.refresh} refreshing={inbox.isRefreshing}>
      <HubList items={items} />
    </Screen>
  );
}
