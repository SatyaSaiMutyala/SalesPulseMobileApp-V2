import React, {useState} from 'react';
import {
  KeyboardTypeOptions,
  Pressable,
  ReturnKeyTypeOptions,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
} from 'react-native';
import {colors, fonts, fs, radius, s, vs} from '../../theme';
import {Icon} from './Icon';

/** What a ref to the input gives you: `ref.current?.focus()`. */
export type InputHandle = React.ComponentRef<typeof TextInput>;

type Props = {
  label: string;
  value: string;
  onChangeText?: (text: string) => void;
  keyboardType?: KeyboardTypeOptions;
  placeholder?: string;
  multiline?: boolean;
  /** Error message; turns the field red. */
  error?: string | false | null;
  hint?: string;
  readOnly?: boolean;
  /** Password field: hides the text and adds a show/hide eye. */
  secure?: boolean;
  autoCapitalize?: TextInputProps['autoCapitalize'];
  /** Lets the phone offer saved emails and passwords. */
  autoComplete?: TextInputProps['autoComplete'];
  textContentType?: TextInputProps['textContentType'];
  returnKeyType?: ReturnKeyTypeOptions;
  /** Called when the keyboard's action key is pressed. */
  onSubmit?: () => void;
  inputRef?: React.Ref<InputHandle>;
};

/** Labelled text input. */
export function Field({
  label,
  value,
  onChangeText,
  keyboardType,
  placeholder,
  multiline,
  error,
  hint,
  readOnly,
  secure,
  autoCapitalize,
  autoComplete,
  textContentType,
  returnKeyType,
  onSubmit,
  inputRef,
}: Props) {
  const [hidden, setHidden] = useState(true);
  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <View>
        <TextInput
          ref={inputRef}
          secureTextEntry={secure && hidden}
          autoCapitalize={secure ? 'none' : autoCapitalize}
          autoCorrect={secure || autoCapitalize === 'none' ? false : undefined}
          autoComplete={autoComplete}
          textContentType={textContentType}
          returnKeyType={returnKeyType}
          onSubmitEditing={onSubmit}
          value={value}
          onChangeText={onChangeText}
          editable={!readOnly}
          keyboardType={keyboardType}
          placeholder={placeholder}
          placeholderTextColor={colors.placeholder}
          multiline={multiline}
          accessibilityLabel={label}
          style={[
            styles.input,
            {
              minHeight: vs(multiline ? 96 : 52),
              borderColor: error ? colors.bad : colors.fieldBorder,
              backgroundColor: error ? '#FFF6F4' : colors.white,
              paddingTop: multiline ? vs(12) : 0,
              textAlignVertical: multiline ? 'top' : 'center',
              paddingRight: secure ? s(48) : s(14),
            },
          ]}
        />
        {secure && (
          <Pressable
            onPress={() => setHidden(value => !value)}
            hitSlop={10}
            style={styles.eye}
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Show password' : 'Hide password'}>
            <Icon name={hidden ? 'eye-outline' : 'eye-off-outline'} size={21} color={colors.mute} />
          </Pressable>
        )}
      </View>
      {!!hint && !error && <Text style={styles.hint}>{hint}</Text>}
      {!!error && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {marginBottom: vs(14)},
  label: {
    fontFamily: fonts.bold,
    fontSize: fs(14),
    marginBottom: vs(6),
    color: colors.ink,
  },
  input: {
    borderWidth: 1.5,
    borderRadius: radius.field,
    paddingHorizontal: s(14),
    paddingBottom: 0,
    fontFamily: fonts.regular,
    fontSize: fs(16),
    color: colors.ink,
  },
  // Sits inside the input, centred on its height.
  eye: {position: 'absolute', right: s(14), top: 0, bottom: 0, justifyContent: 'center'},
  hint: {
    fontFamily: fonts.regular,
    fontSize: fs(12.5),
    color: colors.mute,
    marginTop: vs(4),
  },
  error: {
    fontSize: fs(13),
    color: colors.bad,
    fontFamily: fonts.semibold,
    marginTop: vs(4),
  },
});
