import React, {useState} from 'react';
import {Pressable, StyleSheet, TextInput, TextInputProps, View} from 'react-native';
import {AppText, Icon} from '../../components/ui';
import type {InputHandle} from '../../components/ui';
import {colors, fonts, fs, ms, s, vs} from '../../theme';

type Props = {
  label: string;
  /** Ionicons name shown inside the input, on the left. */
  icon: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  error?: string | false | null;
  /** Password input: hides the text and adds a show/hide eye. */
  secure?: boolean;
  keyboardType?: TextInputProps['keyboardType'];
  autoComplete?: TextInputProps['autoComplete'];
  textContentType?: TextInputProps['textContentType'];
  returnKeyType?: TextInputProps['returnKeyType'];
  onSubmit?: () => void;
  inputRef?: React.Ref<InputHandle>;
};

/**
 * The input used on the sign-in screen: an icon on the left, a soft filled
 * background, and a teal outline while it is being typed in.
 */
export function AuthInput({
  label,
  icon,
  value,
  onChangeText,
  placeholder,
  error,
  secure,
  keyboardType,
  autoComplete,
  textContentType,
  returnKeyType,
  onSubmit,
  inputRef,
}: Props) {
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(true);
  const tone = error ? colors.bad : focused ? colors.green : colors.mute;

  return (
    <View style={styles.wrap}>
      <AppText style={styles.label}>{label}</AppText>
      <View
        style={[
          styles.box,
          focused && styles.boxFocused,
          !!error && styles.boxError,
        ]}>
        <Icon name={icon} size={20} color={tone} />
        <TextInput
          ref={inputRef}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.placeholder}
          secureTextEntry={secure && hidden}
          keyboardType={keyboardType}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete={autoComplete}
          textContentType={textContentType}
          returnKeyType={returnKeyType}
          onSubmitEditing={onSubmit}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          accessibilityLabel={label}
          style={styles.input}
        />
        {secure && (
          <Pressable
            onPress={() => setHidden(current => !current)}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Show password' : 'Hide password'}>
            <Icon name={hidden ? 'eye-outline' : 'eye-off-outline'} size={21} color={colors.mute} />
          </Pressable>
        )}
      </View>
      {!!error && (
        <View style={styles.errorRow}>
          <Icon name="alert-circle" size={14} color={colors.bad} />
          <AppText style={styles.error}>{error}</AppText>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {marginBottom: vs(16)},
  label: {
    fontFamily: fonts.semibold,
    fontSize: fs(13),
    color: colors.ink,
    marginBottom: vs(7),
  },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ms(10),
    height: vs(54),
    borderRadius: ms(16),
    borderWidth: 1.5,
    borderColor: '#E7ECEA',
    backgroundColor: '#F5F8F7',
    paddingHorizontal: s(14),
  },
  boxFocused: {borderColor: colors.green, backgroundColor: colors.white},
  boxError: {borderColor: colors.bad, backgroundColor: '#FFF6F4'},
  input: {
    flex: 1,
    // The box sets the height; no padding of its own, so the text sits centred.
    paddingVertical: 0,
    fontFamily: fonts.medium,
    fontSize: fs(15.5),
    color: colors.ink,
  },
  errorRow: {flexDirection: 'row', alignItems: 'center', gap: ms(5), marginTop: vs(6)},
  error: {flex: 1, fontFamily: fonts.medium, fontSize: fs(12.5), color: colors.bad},
});
