import React, {useRef, useState} from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  View,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {fieldError} from '../../api/types';
import {AppText, Button, Footer, Icon} from '../../components/ui';
import type {InputHandle} from '../../components/ui';
import {useLoginMutation} from '../../features/auth/authApi';
import {AuthInput} from './AuthInput';
import {colors, fonts, fs, ms, s, vs} from '../../theme';

const GRADIENT = [...colors.headerGradient];
/** The 3D TrustLab mark shown on the left of the website's login page. */
const LOGIN_LOGO = require('../../assets/images/login-logo.png');
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Sent with the sign-in so the server can name this phone, e.g. "iPhone" or "Android · Pixel 8". */
const deviceName = (): string => {
  if (Platform.OS === 'ios') {
    return Platform.isPad ? 'iPad' : 'iPhone';
  }
  const model = (Platform.constants as {Model?: string}).Model;
  return model ? `Android · ${model}` : 'Android phone';
};

/**
 * Sign-in. On success the auth slice changes to "signedIn" and the navigator
 * swaps this screen for the app, so there is nothing to navigate to here.
 */
export function LoginScreen() {
  const [login, {isLoading, error}] = useLoginMutation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  /** Problems found on the phone, before anything is sent. */
  const [local, setLocal] = useState<{email?: string; password?: string}>({});
  /** Fields edited since the last attempt: their server error is no longer shown. */
  const [touched, setTouched] = useState<{email?: boolean; password?: boolean}>({});
  const passwordRef = useRef<InputHandle>(null);
  const insets = useSafeAreaInsets();

  const submit = () => {
    if (isLoading) {
      return;
    }
    const cleanEmail = email.trim().toLowerCase();
    const problems: typeof local = {};
    if (!cleanEmail) {
      problems.email = 'Please enter your email address.';
    } else if (!EMAIL.test(cleanEmail)) {
      problems.email = 'Please enter a valid email address.';
    }
    if (!password) {
      problems.password = 'Please enter your password.';
    }
    setLocal(problems);
    setTouched({});
    if (problems.email || problems.password) {
      return;
    }
    // Failures are reported by the API layer's snackbar; success swaps the screen.
    login({email: cleanEmail, password, device_name: deviceName()});
  };

  const emailError = local.email || (!touched.email && fieldError(error, 'email'));
  const passwordError = local.password || (!touched.password && fieldError(error, 'password'));

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" />
      {/* Teal fills the whole screen; the white sheet below sits on top of it. */}
      <LinearGradient
        colors={GRADIENT}
        start={{x: 0, y: 0}}
        end={{x: 1, y: 1}}
        style={StyleSheet.absoluteFill}
      />
      {/* Soft circles, for depth. They are decoration only. */}
      <View pointerEvents="none" style={[styles.bubble, styles.bubbleTop]} />
      <View pointerEvents="none" style={[styles.bubble, styles.bubbleSide]} />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          bounces={false}>
          <View style={[styles.hero, {paddingTop: insets.top + vs(18)}]}>
            <Image
              source={LOGIN_LOGO}
              style={styles.logo}
              resizeMode="contain"
              accessibilityLabel="TrustLab"
            />
            <AppText style={styles.brand}>SALES PULSE 365</AppText>
            <AppText style={styles.tagline}>Your sales day, in one place</AppText>
          </View>

          <View style={[styles.sheet, {paddingBottom: insets.bottom + vs(14)}]}>
            <AppText style={styles.title}>Welcome back</AppText>
            <AppText style={styles.lead}>Sign in with your work email and password.</AppText>

            <AuthInput
              label="Email"
              icon="mail-outline"
              value={email}
              onChangeText={text => {
                setEmail(text);
                setLocal(current => ({...current, email: undefined}));
                setTouched(current => ({...current, email: true}));
              }}
              placeholder="name@trustlab.in"
              keyboardType="email-address"
              autoComplete="email"
              textContentType="username"
              returnKeyType="next"
              onSubmit={() => passwordRef.current?.focus()}
              error={emailError}
            />
            <AuthInput
              label="Password"
              icon="lock-closed-outline"
              value={password}
              onChangeText={text => {
                setPassword(text);
                setLocal(current => ({...current, password: undefined}));
                setTouched(current => ({...current, password: true}));
              }}
              placeholder="Enter your password"
              secure
              autoComplete="current-password"
              textContentType="password"
              returnKeyType="go"
              onSubmit={submit}
              inputRef={passwordRef}
              error={passwordError}
            />

            <View style={styles.action}>
              <Button
                title={isLoading ? 'Signing in…' : 'Sign in'}
                onPress={submit}
                loading={isLoading}
              />
            </View>

            <View style={styles.helpRow}>
              <Icon name="help-circle-outline" size={16} color={colors.mute} />
              <AppText style={styles.help}>
                Forgot your password? Ask your manager to reset it.
              </AppText>
            </View>

            {/* Pushes the copyright line to the bottom on tall phones. */}
            <View style={styles.flex} />
            <Footer tight />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1, backgroundColor: colors.deep},
  flex: {flex: 1},
  // Fills the screen, so the white sheet always reaches the bottom edge.
  scroll: {flexGrow: 1},

  bubble: {position: 'absolute', backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 999},
  bubbleTop: {width: s(220), height: s(220), top: -s(70), right: -s(60)},
  bubbleSide: {width: s(140), height: s(140), top: vs(150), left: -s(60)},

  hero: {
    alignItems: 'center',
    paddingHorizontal: s(24),
    paddingBottom: vs(34),
  },
  // Same artwork as the website's login page; 1125 x 949.
  logo: {width: s(150), height: s(150) * (949 / 1125)},
  brand: {
    color: colors.white,
    fontFamily: fonts.bold,
    fontSize: fs(24),
    letterSpacing: 2,
    marginTop: vs(10),
  },
  tagline: {
    color: colors.headerSub,
    fontFamily: fonts.medium,
    fontSize: fs(14),
    marginTop: vs(4),
  },

  sheet: {
    flex: 1,
    backgroundColor: colors.white,
    borderTopLeftRadius: ms(30),
    borderTopRightRadius: ms(30),
    paddingHorizontal: s(22),
    paddingTop: vs(28),
  },
  title: {fontFamily: fonts.bold, fontSize: fs(24), color: colors.ink},
  lead: {
    fontFamily: fonts.regular,
    fontSize: fs(14),
    color: colors.mute,
    marginTop: vs(4),
    marginBottom: vs(24),
  },
  // Button stretches with flex: 1, so it needs a row to size against.
  action: {flexDirection: 'row', marginTop: vs(8)},
  helpRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: ms(6),
    marginTop: vs(18),
    marginBottom: vs(18),
  },
  help: {fontFamily: fonts.regular, fontSize: fs(12.5), color: colors.mute, flexShrink: 1},
});
