import React, {useMemo, useState} from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {colors, fonts, fs, ms, radius, s, vs} from '../../theme';
import {Icon} from './Icon';

/** One choice. A plain string is both what is shown and what is saved. */
export type SelectOption = string | {label: string; value: string; note?: string};

type Props = {
  label: string;
  /** The saved value ('' when nothing is chosen). */
  value: string;
  options: SelectOption[];
  /** Called with the chosen value; '' when the choice is cleared. */
  onChange: (value: string, option?: SelectOption) => void;
  placeholder?: string;
  error?: string | false | null;
  hint?: string;
  /** The list is on its way from the server. */
  loading?: boolean;
  /** Not usable yet; `disabledHint` says why ("Choose a state first"). */
  disabled?: boolean;
  disabledHint?: string;
  /** Show a search box in the list. Default: when there are more than 8 choices. */
  searchable?: boolean;
  /** Offer "Clear" in the list. Default true; pass false for a field that must have a value. */
  clearable?: boolean;
};

const labelOf = (option: SelectOption) => (typeof option === 'string' ? option : option.label);
const valueOf = (option: SelectOption) => (typeof option === 'string' ? option : option.value);
const noteOf = (option: SelectOption) => (typeof option === 'string' ? undefined : option.note);

/**
 * A dropdown: looks like a text field, opens a list to choose from.
 * Long lists get a search box. The list opens over whatever is on screen,
 * including a form that is itself in a sheet.
 */
export function SelectField({
  label,
  value,
  options,
  onChange,
  placeholder = 'Select',
  error,
  hint,
  loading,
  disabled,
  disabledHint,
  searchable,
  clearable = true,
}: Props) {
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const selected = options.find(option => valueOf(option) === value);
  // A saved value that is no longer in the list (an old lead) is still shown as it is.
  const shown = selected ? labelOf(selected) : value;
  const withSearch = searchable ?? options.length > 8;

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return needle
      ? options.filter(option => (labelOf(option) + ' ' + (noteOf(option) || '')).toLowerCase().includes(needle))
      : options;
  }, [options, query]);

  const close = () => {
    setOpen(false);
    setQuery('');
  };

  const choose = (option?: SelectOption) => {
    onChange(option ? valueOf(option) : '', option);
    close();
  };

  const blocked = disabled || loading;
  // What the field shows when nothing is chosen; a waiting field says what it is waiting for.
  const emptyText = (disabled && disabledHint) || placeholder;

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        onPress={() => setOpen(true)}
        disabled={blocked}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityValue={{text: shown || emptyText}}
        accessibilityState={{disabled: !!blocked}}
        style={({pressed}) => [
          styles.box,
          {
            borderColor: error ? colors.bad : colors.fieldBorder,
            backgroundColor: error ? '#FFF6F4' : disabled ? colors.pressed : pressed ? colors.pressed : colors.white,
          },
        ]}>
        <Text style={[styles.value, !shown && styles.placeholder]} numberOfLines={1}>
          {shown || emptyText}
        </Text>
        {loading ? (
          <ActivityIndicator color={colors.green} />
        ) : (
          <Icon name="chevron-down" size={20} color={disabled ? colors.placeholder : colors.mute} />
        )}
      </Pressable>
      {!!hint && !error && <Text style={styles.hint}>{hint}</Text>}
      {!!error && <Text style={styles.error}>{error}</Text>}

      <Modal visible={open} transparent animationType="slide" statusBarTranslucent onRequestClose={close}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.backdrop}>
          <Pressable style={styles.flex} onPress={close} accessibilityLabel="Close" />
          <View style={[styles.sheet, {paddingBottom: insets.bottom + vs(8)}]}>
            <View style={styles.grabber} />
            <View style={styles.head}>
              <Text style={styles.title} numberOfLines={1}>
                {label.replace(/\s*\*$/, '')}
              </Text>
              {clearable && !!value && (
                <Pressable onPress={() => choose()} hitSlop={10} accessibilityRole="button">
                  <Text style={styles.clear}>Clear</Text>
                </Pressable>
              )}
              <Pressable onPress={close} hitSlop={12} accessibilityLabel="Close list">
                <Icon name="close" size={26} />
              </Pressable>
            </View>

            {withSearch && (
              <View style={styles.search}>
                <Icon name="search" size={18} color={colors.mute} />
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder="Search"
                  placeholderTextColor={colors.placeholder}
                  autoCorrect={false}
                  accessibilityLabel={'Search ' + label}
                  style={styles.searchInput}
                />
              </View>
            )}

            <FlatList bounces={false} overScrollMode="never"
              data={visible}
              keyExtractor={option => valueOf(option)}
              keyboardShouldPersistTaps="handled"
              initialNumToRender={20}
              ListEmptyComponent={
                <Text style={styles.empty}>{query ? 'Nothing matches your search.' : 'Nothing to choose from yet.'}</Text>
              }
              renderItem={({item}) => {
                const on = valueOf(item) === value;
                return (
                  <Pressable
                    onPress={() => choose(item)}
                    accessibilityRole="button"
                    accessibilityState={{selected: on}}
                    style={({pressed}) => [styles.option, (pressed || on) && styles.optionOn]}>
                    <View style={styles.flex}>
                      <Text style={[styles.optionText, on && styles.optionTextOn]}>{labelOf(item)}</Text>
                      {!!noteOf(item) && <Text style={styles.optionNote}>{noteOf(item)}</Text>}
                    </View>
                    {on && <Icon name="checkmark" size={20} color={colors.green} />}
                  </Pressable>
                );
              }}
            />
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  wrap: {marginBottom: vs(14)},
  label: {fontFamily: fonts.bold, fontSize: fs(14), marginBottom: vs(6), color: colors.ink},
  box: {
    minHeight: vs(52),
    borderWidth: 1.5,
    borderRadius: radius.field,
    paddingHorizontal: s(14),
    flexDirection: 'row',
    alignItems: 'center',
    gap: ms(8),
  },
  value: {flex: 1, fontFamily: fonts.regular, fontSize: fs(16), color: colors.ink},
  placeholder: {color: colors.placeholder},
  hint: {fontFamily: fonts.regular, fontSize: fs(12.5), color: colors.mute, marginTop: vs(4)},
  error: {fontSize: fs(13), color: colors.bad, fontFamily: fonts.semibold, marginTop: vs(4)},

  backdrop: {flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end'},
  sheet: {
    backgroundColor: colors.white,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    maxHeight: '75%',
    paddingTop: vs(8),
  },
  grabber: {alignSelf: 'center', width: s(44), height: 5, borderRadius: 3, backgroundColor: colors.line},
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ms(14),
    paddingHorizontal: s(18),
    paddingTop: vs(10),
    paddingBottom: vs(8),
  },
  title: {flex: 1, fontFamily: fonts.bold, fontSize: fs(18), color: colors.ink},
  clear: {fontFamily: fonts.bold, fontSize: fs(14), color: colors.bad},
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ms(8),
    marginHorizontal: s(18),
    marginBottom: vs(6),
    paddingHorizontal: s(12),
    height: vs(44),
    borderRadius: ms(12),
    backgroundColor: '#F5F8F7',
    borderWidth: 1,
    borderColor: colors.line,
  },
  searchInput: {flex: 1, paddingVertical: 0, fontFamily: fonts.regular, fontSize: fs(15), color: colors.ink},
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ms(10),
    paddingHorizontal: s(18),
    paddingVertical: vs(13),
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  optionOn: {backgroundColor: '#F4FAF8'},
  optionText: {fontFamily: fonts.regular, fontSize: fs(15.5), color: colors.ink},
  optionTextOn: {fontFamily: fonts.bold, color: colors.green},
  optionNote: {fontFamily: fonts.regular, fontSize: fs(12.5), color: colors.mute, marginTop: vs(1)},
  empty: {
    fontFamily: fonts.regular,
    fontSize: fs(14),
    color: colors.mute,
    textAlign: 'center',
    paddingVertical: vs(28),
    paddingHorizontal: s(18),
  },
});
