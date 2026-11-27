import React from 'react';
import {StyleSheet} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {Card, ListRow} from '../../components/ui';

/** [label, route name, Ionicons name, optional subtitle] */
export type HubItem = [string, string, string, string?];

/** A card of menu rows; each row opens the route named in the item. */
export function HubList({items}: {items: HubItem[]}) {
  const navigation = useNavigation<any>();
  return (
    <Card style={styles.card}>
      {items.map(([label, routeName, icon, subtitle]) => (
        <ListRow
          key={routeName + label}
          icon={icon}
          title={label}
          subtitle={subtitle}
          onPress={() => navigation.navigate(routeName)}
        />
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {padding: 0, overflow: 'hidden'},
});
