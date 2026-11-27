import React, {useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {AppText, Card, Pill, Screen, SearchBar} from '../../components/ui';
import {ACCOUNTS} from '../../data/seed';
import {vs} from '../../theme';
import {INR} from '../../utils/format';

/** Accounts: searchable list of customer accounts with status and revenue. */
export function AccountsScreen() {
  const navigation = useNavigation<any>();
  const [query, setQuery] = useState('');

  const accounts = ACCOUNTS.filter((account: any) =>
    account.n.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <Screen
      title="Accounts"
      subtitle={`${ACCOUNTS.length} accounts`}
      back
      onBack={() => navigation.goBack()}>
      <SearchBar
        value={query}
        onChangeText={setQuery}
        placeholder="Search accounts"
      />
      {accounts.map((account: any, index: number) => (
        <Card key={account.n} tint={index}>
          <View style={styles.head}>
            <AppText bold style={styles.flex}>
              {account.n}
            </AppText>
            <Pill
              label={account.st}
              tone={account.st === 'Active' ? 'ok' : 'warn'}
            />
          </View>
          <AppText sm muted>
            {account.seg} · last visit {account.last}
          </AppText>
          <AppText bold style={styles.revenue}>
            {INR(account.rev)}{' '}
            <AppText sm muted>
              this year
            </AppText>
          </AppText>
        </Card>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  head: {flexDirection: 'row', justifyContent: 'space-between'},
  revenue: {marginTop: vs(8)},
});
