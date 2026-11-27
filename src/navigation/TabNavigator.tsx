import React from 'react';
import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {Icon} from '../components/ui';
import {HomeScreen} from '../screens/home/HomeScreen';
import {FieldHub} from '../screens/hubs/FieldHub';
import {PipelineHub} from '../screens/hubs/PipelineHub';
import {RequestsHub} from '../screens/hubs/RequestsHub';
import {MoreScreen} from '../screens/more/MoreScreen';
import {colors, fonts, fs, shadow, vs} from '../theme';
import type {TabParamList} from './routes';

const Tab = createBottomTabNavigator<TabParamList>();

const TABS: {
  name: keyof TabParamList;
  label: string;
  icon: string;
  component: React.ComponentType<any>;
}[] = [
  {name: 'Home', label: 'Home', icon: 'home', component: HomeScreen},
  {name: 'PipelineTab', label: 'Pipeline', icon: 'briefcase', component: PipelineHub},
  {name: 'Field', label: 'Field', icon: 'navigate', component: FieldHub},
  {name: 'Requests', label: 'Requests', icon: 'file-tray', component: RequestsHub},
  {name: 'More', label: 'More', icon: 'menu', component: MoreScreen},
];

/** The five bottom tabs. */
export function TabNavigator() {
  const insets = useSafeAreaInsets();
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.green,
        tabBarInactiveTintColor: colors.tabInactive,
        tabBarStyle: {
          backgroundColor: colors.white,
          borderTopWidth: 1,
          borderTopColor: colors.tabBorder,
          height: vs(60) + Math.max(insets.bottom, vs(12)),
          paddingBottom: Math.max(insets.bottom, vs(12)),
          paddingTop: vs(8),
          ...shadow.raised,
        },
        tabBarLabelStyle: {fontSize: fs(11), fontFamily: fonts.bold},
      }}>
      {TABS.map(tab => (
        <Tab.Screen
          key={tab.name}
          name={tab.name}
          component={tab.component}
          options={{
            tabBarLabel: tab.label,
            tabBarIcon: ({color, focused}) => (
              <Icon
                name={focused ? tab.icon : `${tab.icon}-outline`}
                color={color}
                size={23}
              />
            ),
          }}
        />
      ))}
    </Tab.Navigator>
  );
}
