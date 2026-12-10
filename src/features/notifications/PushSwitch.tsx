import React, {useCallback, useEffect, useRef, useState} from 'react';
import {AppState, Linking, Platform, Switch} from 'react-native';
import {ConfirmDialog, ListRow, showSnack} from '../../components/ui';
import {
  askPushPermission,
  lastPushToken,
  pushPermission,
  type PushPermission,
  pushTokenIfAllowed,
  pushWanted,
  setPushWanted,
} from '../../services/push';
import {colors} from '../../theme';
import {useForgetDeviceMutation, useRegisterDeviceMutation} from './notificationsApi';

const PLATFORM = Platform.OS === 'ios' ? 'ios' : 'android';

/**
 * More → "Notifications on this phone": one switch.
 *
 * On   = the phone allows the app's notifications, and this phone is registered with the server.
 * Off  = the person turned it off here: the server forgets this phone, so no pushes come
 *        (the bell inside the app still shows everything).
 *
 * Turning it on asks the phone's own "Allow notifications?" question when the phone still can.
 * When the person said "Don't allow" before, the phone never asks again, so the app explains and
 * opens the phone's Settings instead; coming back to the app, the switch reads the phone again and
 * registers by itself.
 */
export function PushSwitch() {
  const [permission, setPermission] = useState<PushPermission | null>(null);
  const [wanted, setWanted] = useState(true);
  const [busy, setBusy] = useState(false);
  const [settingsAsk, setSettingsAsk] = useState(false);
  const [registerDevice] = useRegisterDeviceMutation();
  const [forgetDevice] = useForgetDeviceMutation();
  // Sent to Settings to turn it on: on coming back, say whether it worked.
  const sentToSettings = useRef(false);

  const register = useCallback(async () => {
    const token = await pushTokenIfAllowed();
    if (!token) {
      return false;
    }
    await registerDevice({token, platform: PLATFORM}).unwrap();
    return true;
  }, [registerDevice]);

  /** Reads the phone and the saved choice; registers when both say on (back from Settings). */
  const read = useCallback(async () => {
    const [now, want] = await Promise.all([pushPermission(), pushWanted()]);
    setPermission(now);
    setWanted(want);
    if (want && now === 'granted') {
      await register().catch(() => false);
    }
    if (sentToSettings.current) {
      sentToSettings.current = false;
      showSnack(
        now === 'granted'
          ? 'Notifications are on for this phone.'
          : 'Notifications are still off in the phone’s Settings.',
      );
    }
  }, [register]);

  useEffect(() => {
    read();
    const front = AppState.addEventListener('change', state => state === 'active' && read());
    return () => front.remove();
  }, [read]);

  const turnOn = async () => {
    setBusy(true);
    try {
      await setPushWanted(true);
      setWanted(true);
      let now = await pushPermission();
      if (now === 'ask') {
        now = await askPushPermission();
      }
      setPermission(now);
      if (now === 'granted') {
        const done = await register().catch(() => false);
        showSnack(done ? 'Notifications are on for this phone.' : 'Could not reach the server. Try again.');
      } else if (now === 'blocked') {
        setSettingsAsk(true);
      }
    } finally {
      setBusy(false);
    }
  };

  const turnOff = async () => {
    setBusy(true);
    try {
      const token = lastPushToken() || (await pushTokenIfAllowed());
      if (token) {
        await forgetDevice({token}).unwrap();
      }
      await setPushWanted(false);
      setWanted(false);
      showSnack('Notifications are off for this phone. You still see them in the bell.');
    } catch {
      // The API layer has shown why; the switch stays on.
    } finally {
      setBusy(false);
    }
  };

  const unavailable = permission === 'unavailable';
  const on = wanted && permission === 'granted';
  const subtitle =
    permission === null
      ? 'Checking…'
      : unavailable
        ? 'Not in this version of the app. Update the app to get notifications.'
        : on
          ? 'On. Approvals, broadcasts and reminders reach this phone even when the app is closed.'
          : wanted && permission === 'blocked'
            ? 'Blocked in the phone’s Settings. Turn on to fix it.'
            : 'Off. You still see everything in the bell inside the app.';

  return (
    <>
      <ListRow
        icon="notifications-circle"
        tint={on ? colors.okBg : colors.badBg}
        title="Notifications on this phone"
        subtitle={subtitle}
        right={
          <Switch
            value={on}
            onValueChange={value => (value ? turnOn() : turnOff())}
            disabled={busy || permission === null || unavailable}
            accessibilityLabel="Notifications on this phone"
            trackColor={{false: colors.fieldBorder, true: colors.green}}
            thumbColor={colors.white}
          />
        }
      />
      <ConfirmDialog
        visible={settingsAsk}
        icon="notifications-off-outline"
        title="Turn on in Settings"
        message={
          Platform.OS === 'ios'
            ? 'Notifications were not allowed for Sales Pulse 365, so the phone will not ask again. Open Settings, tap Notifications, and turn on Allow Notifications. Then come back to the app.'
            : 'Notifications were not allowed for Sales Pulse 365, so the phone will not ask again. Open Settings, tap Notifications, and turn them on. Then come back to the app.'
        }
        confirmText="Open Settings"
        cancelText="Not now"
        onCancel={() => setSettingsAsk(false)}
        onConfirm={() => {
          setSettingsAsk(false);
          sentToSettings.current = true;
          Linking.openSettings().catch(() => {
            sentToSettings.current = false;
          });
        }}
      />
    </>
  );
}
