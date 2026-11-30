import React from 'react';
import {Pressable, StyleSheet, Switch, View} from 'react-native';
import {AppText, Icon} from '../../components/ui';
import {colors, fs, ms, s, vs} from '../../theme';

/** Month / employee filter chip. */
export function FilterChip({
  on,
  label,
  onPress,
}: {
  on: boolean;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.chip,
        {
          backgroundColor: on ? colors.green : '#fff',
          borderColor: on ? colors.green : '#CFC7B0',
        },
      ]}>
      <AppText sm bold color={on ? '#fff' : colors.ink}>
        {label}
      </AppText>
    </Pressable>
  );
}

/** Summary tile: icon, small-caps label, big value, footnote. */
export function SummaryTile({
  label,
  value,
  sub,
  color,
  bg,
  icon,
}: {
  label: string;
  value: string;
  sub: string;
  color: string;
  bg: string;
  icon: string;
}) {
  return (
    <View style={styles.tile}>
      <View style={[styles.tileIcon, {backgroundColor: bg}]}>
        {icon === '₹' ? (
          <AppText bold color={color} style={styles.tileRupee}>
            ₹
          </AppText>
        ) : (
          <Icon name={icon} color={color} size={18} />
        )}
      </View>
      <AppText mono sm muted style={styles.tileLabel}>
        {label.toUpperCase()}
      </AppText>
      <AppText lg style={{fontSize: fs(value.length > 9 ? 19 : 24)}}>
        {value}
      </AppText>
      <AppText sm muted style={styles.tileSub}>
        {sub}
      </AppText>
    </View>
  );
}

export function HoldSwitch({
  on,
  onChange,
  label,
  disabled,
}: {
  on: boolean;
  onChange: (value: boolean) => void;
  label: string;
  /** Only management can hold a payment; a paid one cannot be held. */
  disabled?: boolean;
}) {
  return (
    <Switch
      value={on}
      onValueChange={onChange}
      disabled={disabled}
      accessibilityLabel={label}
      trackColor={{false: '#CFC7B0', true: '#E9A23B'}}
      thumbColor="#fff"
    />
  );
}

/** Rounded status / amount badge. */
export function Badge({
  text,
  bg,
  fg,
  strike,
}: {
  text: string;
  bg: string;
  fg: string;
  strike?: boolean;
}) {
  return (
    <View style={[styles.badge, {backgroundColor: bg}]}>
      <AppText
        sm
        bold
        color={fg}
        style={{textDecorationLine: strike ? 'line-through' : 'none'}}>
        {text}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    paddingHorizontal: s(12),
    height: vs(38),
    borderRadius: ms(10),
    justifyContent: 'center',
    borderWidth: 1.5,
  },
  tile: {
    width: '48.5%',
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: ms(16),
    padding: ms(12),
    marginBottom: vs(10),
  },
  tileIcon: {
    width: s(34),
    height: s(34),
    borderRadius: ms(10),
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: vs(6),
  },
  tileRupee: {fontSize: fs(18)},
  tileLabel: {fontSize: fs(10.5)},
  tileSub: {fontSize: fs(11.5)},
  badge: {
    paddingHorizontal: s(10),
    paddingVertical: vs(4),
    borderRadius: 99,
    alignSelf: 'flex-start',
  },
});
