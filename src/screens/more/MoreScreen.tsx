import React from 'react';
import {StyleSheet, Switch, View} from 'react-native';
import {AppText, Card, ListRow, Screen, SectionHeader} from '../../components/ui';
import {ME} from '../../data/seed';
import {useAppStore} from '../../store/AppStore';
import {colors} from '../../theme';
import {canMIS} from '../mis/MISScreen';
import {HubItem, HubList} from '../shared/HubList';

export function MoreScreen() {
  const {role, setRole} = useAppStore();
  const isSales = role === 'sales';

  const analysisItems: HubItem[] = isSales
    ? [
        ['My Reports', 'Reports', 'document', 'Your own accounts only'],
        ['Customer Commitment', 'Commit', 'hand-right'],
      ]
    : [
        ['AI Sales Analysis', 'AI', 'sparkles'],
        ...(canMIS(role)
          ? ([['365 MIS Reports', 'MIS', 'layers', 'CMD and CEO only']] as HubItem[])
          : []),
        ['My Trust Reports', 'Reports', 'document'],
        ['Customer Commitment', 'Commit', 'hand-right'],
        ['Customer Profitability', 'Profit', 'trending-up'],
      ];

  return (
    <Screen title="More" sample={false}>
      <Card style={styles.listCard}>
        {isSales ? (
          <ListRow
            icon="person-circle"
            title="Gururaja P Devadiga"
            subtitle="Territory Growth Manager · TLE0388 · sample employee login"
          />
        ) : (
          <ListRow icon="person-circle" title={ME.name} subtitle={`${ME.pos} · ${ME.emp}`} />
        )}
      </Card>

      <SectionHeader title="Analysis" />
      <HubList items={analysisItems} />

      <SectionHeader title="Proposals" />
      <HubList
        items={[
          ['Proposal Set-up', 'PSetup', 'options'],
          ['Saved Proposals', 'PSaved', 'bookmark'],
        ]}
      />

      <SectionHeader title="Brochures" />
      <HubList items={[['Brochures', 'Brochures', 'book']]} />

      <SectionHeader title="Communication" />
      <HubList
        items={[
          ['Broadcast', 'Broadcast', 'megaphone'],
          ['Notifications', 'Notifications', 'notifications'],
        ]}
      />

      <SectionHeader title="Preview" />
      <Card>
        <View style={styles.previewRow}>
          <View style={styles.flex}>
            <AppText bold>Preview as sales team member</AppText>
            <AppText sm muted>
              Shows the app as an employee sees it: no AI analysis, no profitability, own reports only
            </AppText>
          </View>
          <Switch
            value={isSales}
            onValueChange={on => setRole(on ? 'sales' : 'mgmt')}
            trackColor={{true: colors.green}}
          />
        </View>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  listCard: {padding: 0, overflow: 'hidden'},
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
});
