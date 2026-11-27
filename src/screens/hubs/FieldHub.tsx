import React from 'react';
import {Screen} from '../../components/ui';
import {HubList} from '../shared/HubList';

export function FieldHub() {
  return (
    <Screen title="Field Force" subtitle="Your day in the field" sample={false}>
      <HubList
        items={[
          ['Tour Plan', 'Tour', 'map', 'Plan visits by day'],
          ['DCR', 'Dcr', 'document-text', 'Daily call report'],
          ['DCR Attendance', 'Attendance', 'location', 'Register of every visit, day by day'],
          ['Expenses', 'Expenses', 'receipt', 'Claims and bills'],
          ['Incentives', 'Incentives', 'ribbon', 'Earnings this quarter'],
          ['Team', 'Team', 'people', 'Targets and achievement'],
        ]}
      />
    </Screen>
  );
}
