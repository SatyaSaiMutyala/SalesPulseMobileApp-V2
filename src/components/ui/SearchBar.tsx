import React from 'react';
import {StyleSheet, TextInput, View} from 'react-native';
import {colors, fonts, fs, ms, s, vs} from '../../theme';
import {Icon} from './Icon';

type Props = {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
};

export function SearchBar({value, onChangeText, placeholder}: Props) {
  return (
    <View style={styles.wrap}>
      <Icon name="search" size={18} color={colors.mute} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder || 'Search'}
        placeholderTextColor={colors.mute}
        style={styles.input}
        accessibilityLabel={placeholder || 'Search'}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ms(8),
    backgroundColor: colors.white,
    borderRadius: ms(14),
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: s(12),
    marginBottom: vs(12),
  },
  input: {
    flex: 1,
    fontFamily: fonts.regular,
    fontSize: fs(15),
    color: colors.ink,
    height: vs(44),
    padding: 0,
  },
});
