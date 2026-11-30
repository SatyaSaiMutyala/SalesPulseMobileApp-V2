import React from 'react';
import {ActivityIndicator, Image, StatusBar, StyleSheet} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import {AppText} from '../../components/ui';
import {colors, fonts, fs, s, vs} from '../../theme';

const GRADIENT = [...colors.headerGradient];
/** The 3D TrustLab mark shown on the left of the website's login page. */
const LOGIN_LOGO = require('../../assets/images/login-logo.png');

/** Shown for a moment while the saved sign-in is read from the phone's secure storage. */
export function BootScreen() {
  return (
    <LinearGradient colors={GRADIENT} start={{x: 0, y: 0}} end={{x: 1, y: 1}} style={styles.root}>
      <StatusBar barStyle="light-content" />
      <Image
        source={LOGIN_LOGO}
        style={styles.logo}
        resizeMode="contain"
        accessibilityLabel="TrustLab"
      />
      <AppText style={styles.brand}>SALES PULSE 365</AppText>
      <ActivityIndicator color={colors.white} style={styles.spinner} />
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1, alignItems: 'center', justifyContent: 'center'},
  // Same artwork as the website's login page; 1125 x 949.
  logo: {width: s(150), height: s(150) * (949 / 1125)},
  brand: {
    color: colors.white,
    fontFamily: fonts.bold,
    fontSize: fs(22),
    letterSpacing: 1.5,
    marginTop: vs(18),
  },
  spinner: {marginTop: vs(22)},
});
