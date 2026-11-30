import React from 'react';
import {Screen, SectionHeader} from '../../components/ui';
import {HubList} from '../shared/HubList';

export function PipelineHub() {
  return (
    <Screen title="Pipeline & Accounts" subtitle="Leads, opportunities and accounts" sample={false}>
      <SectionHeader title="Customers" />
      <HubList
        items={[
          ['Customer Pipeline', 'Pipeline', 'list'],
          ['Accounts', 'AccountsList', 'business'],
          ['Contacts', 'Contacts', 'id-card'],
        ]}
      />
      <SectionHeader title="Corporate" />
      <HubList
        items={[
          ['Corporate Leads', 'CorpLeads', 'flag'],
          ['Corporate Pipeline', 'CorpPipeline', 'list'],
          ['Corporate Accounts', 'CorpAccounts', 'business'],
          ['Corporate Contacts', 'CorpContacts', 'id-card'],
        ]}
      />
    </Screen>
  );
}
