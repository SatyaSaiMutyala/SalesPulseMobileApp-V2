import React, { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { fieldError } from '../../api/types';
import {
  AppText,
  Button,
  Card,
  Field,
  Screen,
  showSnack,
} from '../../components/ui';
import type { InputHandle } from '../../components/ui';
import { useChangePasswordMutation } from '../../features/auth/authApi';
import { vs } from '../../theme';

type Problems = { current?: string; next?: string; confirm?: string };

/**
 * The change-password form: current, new and confirm, checked here and by the server. Used by the Change password
 * screen (More) and by the popup that asks for a new password after management set or reset it.
 */
export function ChangePasswordForm({
  currentLabel = 'Current password',
  submitLabel = 'Change password',
  onDone,
}: {
  currentLabel?: string;
  submitLabel?: string;
  onDone: () => void;
}) {
  const [changePassword, { isLoading, error }] = useChangePasswordMutation();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [local, setLocal] = useState<Problems>({});
  /** True once a field is edited after an attempt: the server's field errors are then stale. */
  const [edited, setEdited] = useState(false);
  const nextRef = useRef<InputHandle>(null);
  const confirmRef = useRef<InputHandle>(null);

  const change =
    (setter: (text: string) => void, key: keyof Problems) => (text: string) => {
      setter(text);
      setEdited(true);
      setLocal(problems => ({ ...problems, [key]: undefined }));
    };

  const submit = async () => {
    if (isLoading) {
      return;
    }
    const problems: Problems = {};
    if (!current) {
      problems.current = 'Please enter your current password.';
    }
    if (!next) {
      problems.next = 'Please enter a new password.';
    } else if (next.length < 8) {
      problems.next = 'The new password must be at least 8 characters.';
    } else if (next === current) {
      problems.next =
        'The new password must be different from the current one.';
    }
    if (next && confirm !== next) {
      problems.confirm = 'The new password and its confirmation do not match.';
    }
    setLocal(problems);
    setEdited(false);
    if (problems.current || problems.next || problems.confirm) {
      return;
    }
    try {
      const result = await changePassword({
        current_password: current,
        password: next,
        password_confirmation: confirm,
      }).unwrap();
      showSnack(result.message || 'Your password has been changed.');
      onDone();
    } catch {
      // The API layer has already shown the reason in the snackbar.
    }
  };

  const server = (field: string) =>
    edited ? undefined : fieldError(error, field);

  return (
    <>
      <Field
        label={currentLabel}
        value={current}
        onChangeText={change(setCurrent, 'current')}
        secure
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="next"
        onSubmit={() => nextRef.current?.focus()}
        error={local.current || server('current_password')}
      />
      <Field
        label="New password"
        value={next}
        onChangeText={change(setNext, 'next')}
        secure
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="next"
        hint="At least 8 characters."
        onSubmit={() => confirmRef.current?.focus()}
        inputRef={nextRef}
        error={local.next || server('password')}
      />
      <Field
        label="Confirm new password"
        value={confirm}
        onChangeText={change(setConfirm, 'confirm')}
        secure
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="go"
        onSubmit={submit}
        inputRef={confirmRef}
        error={local.confirm}
      />
      <View style={styles.action}>
        <Button
          title={isLoading ? 'Saving…' : submitLabel}
          icon="lock-closed-outline"
          onPress={submit}
          loading={isLoading}
        />
      </View>
    </>
  );
}

/** Change the signed-in person's password. Other phones are signed out; this one stays in. */
export function ChangePasswordScreen() {
  const navigation = useNavigation<any>();
  return (
    <Screen
      title="Change password"
      back
      onBack={() => navigation.goBack()}
      sample={false}
    >
      <Card>
        <AppText sm muted style={styles.lead}>
          After the change, other phones signed in with this account are signed
          out. This phone stays signed in.
        </AppText>
        <ChangePasswordForm onDone={() => navigation.goBack()} />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  lead: { marginBottom: vs(16) },
  action: { flexDirection: 'row', marginTop: vs(4) },
});
