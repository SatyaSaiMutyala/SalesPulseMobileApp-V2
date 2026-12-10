import React from 'react';
import {StyleSheet} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {Card, ListRow} from '../../components/ui';

/** [label, route name, Ionicons name, optional subtitle, optional route params] */
export type HubItem = [string, string, string, string?, object?];

/** A card of menu rows; each row opens the route named in the item. */
export function HubList({items}: {items: HubItem[]}) {
  const navigation = useNavigation<any>();
  return (
    <Card style={styles.card}>
      {items.map(([label, routeName, icon, subtitle, params]) => (
        <ListRow
          key={routeName + label}
          icon={icon}
          title={label}
          subtitle={subtitle}
          onPress={() => navigation.navigate(routeName, params)}
        />
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {padding: 0, overflow: 'hidden'},
});
