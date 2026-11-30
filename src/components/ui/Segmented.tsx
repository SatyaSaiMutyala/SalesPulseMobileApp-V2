import React from 'react';
import {Pressable, ScrollView, StyleSheet, Text} from 'react-native';
import {colors, fonts, fs, ms, s, vs} from '../../theme';

export type SegmentOption<K extends string = string> = {
  key: K;
  label: string;
  /** Optional count shown after the label. */
  count?: number | string;
};

type Props<K extends string> = {
  value: K;
  onChange: (key: K) => void;
  options: SegmentOption<K>[];
};

/** Gold pill track of tabs; scrolls sideways when there are many. */
export function Segmented<K extends string = string>({
  value,
  onChange,
  options,
}: Props<K>) {
  return (
    <ScrollView bounces={false} overScrollMode="never"
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.scroll}
      contentContainerStyle={styles.track}>
      {options.map(option => {
        const selected = option.key === value;
        return (
          <Pressable
            key={option.key}
            onPress={() => onChange(option.key)}
            accessibilityState={{selected}}
            style={[styles.item, selected && styles.itemOn]}>
            <Text style={[styles.text, selected && styles.textOn]}>
              {option.label}
              {option.count !== undefined ? `  ${option.count}` : ''}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {flexGrow: 0, marginBottom: vs(12)},
  track: {
    gap: ms(6),
    backgroundColor: colors.gold,
    padding: ms(5),
    borderRadius: ms(16),
  },
  item: {
    paddingHorizontal: s(14),
    height: vs(38),
    borderRadius: ms(12),
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  itemOn: {backgroundColor: colors.white},
  text: {fontFamily: fonts.bold, color: colors.goldInk, fontSize: fs(14)},
  textOn: {color: colors.ink},
});
