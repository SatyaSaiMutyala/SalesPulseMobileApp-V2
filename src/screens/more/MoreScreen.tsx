import React, {useState} from 'react';
import {StyleSheet} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {Card, ConfirmDialog, ListRow, Screen, SectionHeader, showSnack} from '../../components/ui';
import {useLogoutAllMutation} from '../../features/auth/authApi';
import {selectUser, signedOut} from '../../features/auth/authSlice';
import {signOut} from '../../features/auth/authThunks';
import {PushSwitch} from '../../features/notifications/PushSwitch';
import {useAppStore} from '../../store/AppStore';
import {useAppDispatch, useAppSelector} from '../../store/hooks';
import {colors, vs} from '../../theme';
import {canMIS} from '../mis/MISScreen';
import {HubItem, HubList} from '../shared/HubList';

export function MoreScreen() {
  const navigation = useNavigation<any>();
  const dispatch = useAppDispatch();
  const user = useAppSelector(selectUser);
  // The role comes from the signed-in person (App.tsx keeps the two in step).
  const {role} = useAppStore();
  const isSales = role === 'sales';
  const [logoutAll, {isLoading: signingOutAll}] = useLogoutAllMutation();

  /** Which sign-out is being confirmed: this phone only, or every device. */
  const [asking, setAsking] = useState<'here' | 'everywhere' | null>(null);

  const signOutEverywhere = async () => {
    try {
      const result = await logoutAll().unwrap();
      setAsking(null);
      dispatch(signedOut());
      showSnack(result.message);
    } catch {
      // The API layer has already shown the reason in the snackbar.
      setAsking(null);
    }
  };

  const profileLine = [user?.designation || user?.designation_short, user?.employee_code]
    .filter(Boolean)
    .join(' · ');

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
    <Screen title="More" subtitle="Reports, proposals and your account" sample={false}>
      <Card style={styles.listCard}>
        <ListRow
          icon="person-circle"
          title={user?.name || ''}
          subtitle={[profileLine, user?.email].filter(Boolean).join('\n')}
        />
      </Card>

      <SectionHeader title="Analysis" />
      <HubList items={analysisItems} />

      <SectionHeader title="DOS" />
      <HubList items={[['DOS', 'Dos', 'flask', 'Tests, profiles and packages with prices']]} />

      <SectionHeader title="Report Tracker" />
      <HubList items={[['Report Tracker', 'ReportTracker', 'time', 'Clients’ reports: due, released, on hold, overdue']]} />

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
      {/* Push on this phone: turn it back on after "Don't allow", or off. */}
      <Card style={[styles.listCard, styles.pushCard]}>
        <PushSwitch />
      </Card>

      <SectionHeader title="Account" />
      <Card style={styles.listCard}>
        <ListRow
          icon="lock-closed"
          title="Change password"
          onPress={() => navigation.navigate('ChangePassword')}
        />
        <ListRow
          icon="phone-portrait"
          title={signingOutAll ? 'Signing out…' : 'Sign out of all devices'}
          subtitle="Use this if a phone is lost"
          onPress={signingOutAll ? undefined : () => setAsking('everywhere')}
        />
        <ListRow icon="log-out" tint={colors.badBg} title="Sign out" onPress={() => setAsking('here')} />
      </Card>

      <ConfirmDialog
        visible={asking === 'here'}
        icon="log-out-outline"
        title="Sign out?"
        message="You will be signed out of Sales Pulse 365 on this phone. You can sign in again any time."
        confirmText="Sign out"
        variant="danger"
        onCancel={() => setAsking(null)}
        onConfirm={() => {
          setAsking(null);
          dispatch(signOut());
        }}
      />
      <ConfirmDialog
        visible={asking === 'everywhere'}
        icon="phone-portrait-outline"
        title="Sign out of all devices?"
        message="Every phone signed in with your account, including this one, will be signed out."
        confirmText="Sign out all"
        variant="danger"
        busy={signingOutAll}
        onCancel={() => setAsking(null)}
        onConfirm={signOutEverywhere}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  listCard: {padding: 0, overflow: 'hidden'},
  pushCard: {marginTop: vs(10)},
});
