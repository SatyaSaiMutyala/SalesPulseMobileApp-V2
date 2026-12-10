import React from 'react';
import {ScrollView, StatusBar, StyleSheet, View} from 'react-native';
import {KeyboardAvoider} from '../../components/ui/KeyboardAvoider';
import LinearGradient from 'react-native-linear-gradient';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {AppText, Button, Icon} from '../../components/ui';
import {selectUser} from '../../features/auth/authSlice';
import {signOut} from '../../features/auth/authThunks';
import {useAppDispatch, useAppSelector} from '../../store/hooks';
import {colors, ms, s, vs} from '../../theme';
import {ChangePasswordForm} from './ChangePasswordScreen';

/**
 * The popup that asks for a new password after management set or reset it in the Employee Master with "change it
 * at first sign-in" (the website's auth._force_password). It cannot be closed: until the password is changed the
 * server answers nothing else, so the only other way out is Log out. Once changed, the app opens.
 */
export function ForcePasswordScreen() {
  const insets = useSafeAreaInsets();
  const dispatch = useAppDispatch();
  const user = useAppSelector(selectUser);

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" />
      <LinearGradient colors={[...colors.headerGradient]} start={{x: 0, y: 0}} end={{x: 1, y: 1}} style={StyleSheet.absoluteFill} />
      <KeyboardAvoider style={styles.flex}>
        <ScrollView
          contentContainerStyle={[styles.center, {paddingTop: insets.top + vs(24), paddingBottom: insets.bottom + vs(24)}]}
          keyboardShouldPersistTaps="handled"
          bounces={false}>
          <View style={styles.card} accessibilityViewIsModal>
            <View style={styles.badge}>
              <Icon name="key" size={26} color={colors.green} />
            </View>
            <AppText bold style={styles.title}>
              Set your own password
            </AppText>
            <AppText sm muted style={styles.lead}>
              {`Hi ${user?.short || user?.name || 'there'}, your manager has set a new password for your account. Before you continue, please choose your own.`}
            </AppText>
            <View style={styles.note}>
              <Icon name="information-circle" size={16} color={colors.blue} />
              <AppText sm color={colors.blue} style={styles.flex}>
                Enter the password you were given, then a new one of at least 8 characters. It works on the website too.
              </AppText>
            </View>
            <ChangePasswordForm currentLabel="Password you were given" submitLabel="Save and continue" onDone={() => {}} />
            <View style={styles.logout}>
              <Button variant="outline" small icon="log-out-outline" title="Log out" onPress={() => dispatch(signOut())} />
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoider>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1},
  flex: {flex: 1},
  center: {flexGrow: 1, justifyContent: 'center', paddingHorizontal: s(18)},
  card: {backgroundColor: colors.white, borderRadius: ms(20), padding: ms(20)},
  badge: {
    width: ms(52),
    height: ms(52),
    borderRadius: ms(26),
    backgroundColor: colors.okBg,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: vs(10),
  },
  title: {fontSize: 20, textAlign: 'center'},
  lead: {textAlign: 'center', marginTop: vs(6), marginBottom: vs(12)},
  note: {flexDirection: 'row', gap: ms(6), backgroundColor: colors.blueBg, borderRadius: ms(10), padding: ms(10), marginBottom: vs(14)},
  logout: {flexDirection: 'row', justifyContent: 'center', marginTop: vs(14)},
});
