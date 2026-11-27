import React from 'react';
import {Pressable, StyleSheet} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {AppText, Card, ListRow, Screen} from '../../components/ui';
import {useAppStore} from '../../store/AppStore';
import {colors} from '../../theme';

const iconFor = (kind: string) =>
  kind === 'camp'
    ? 'flask'
    : kind === 'pricing'
    ? 'pricetag'
    : kind === 'dcr'
    ? 'document-text'
    : 'megaphone';

const routeFor = (kind: string) =>
  kind === 'camp' ? 'Camps' : kind === 'pricing' ? 'Pricing' : kind === 'dcr' ? 'Dcr' : 'Broadcast';

export function NotificationsScreen() {
  const navigation = useNavigation<any>();
  const {notifs, setNotifs} = useAppStore();

  const markAllRead = () => setNotifs(notifs.map((n: any) => ({...n, read: true})));

  const open = (notif: any) => {
    setNotifs(notifs.map((n: any) => (n.id === notif.id ? {...n, read: true} : n)));
    navigation.navigate(routeFor(notif.k));
  };

  return (
    <Screen
      title="Notifications"
      subtitle={`${notifs.filter((n: any) => !n.read).length} unread`}
      back
      onBack={() => navigation.goBack()}
      right={
        <Pressable onPress={markAllRead}>
          <AppText sm bold color="#F5C879">
            Mark all read
          </AppText>
        </Pressable>
      }>
      <Card style={styles.listCard}>
        {notifs.map((notif: any) => (
          <ListRow
            key={notif.id}
            icon={iconFor(notif.k)}
            tint={notif.read ? colors.neutralPill : colors.goldSoft}
            title={notif.t}
            subtitle={notif.d}
            onPress={() => open(notif)}
          />
        ))}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  listCard: {padding: 0, overflow: 'hidden'},
});
