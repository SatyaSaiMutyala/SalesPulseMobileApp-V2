import React from 'react';
import {Image, StyleSheet, Text, View} from 'react-native';
import {colors, fonts, fs, s, vs} from '../../theme';

const LOGO = require('../../assets/images/trustlab-logo.png');
const EMBLEM = require('../../assets/images/trustlab-emblem.png');
/** width / height of each image */
const LOGO_RATIO = 3.0612;
const EMBLEM_RATIO = 1.2773;

/** Full TrustLab Diagnostics logo. `height` is the design height in px. */
export function Logo({height = 40}: {height?: number}) {
  const h = vs(height);
  return (
    <Image
      source={LOGO}
      style={{height: h, width: h * LOGO_RATIO}}
      resizeMode="contain"
      accessibilityLabel="TrustLab Diagnostics"
    />
  );
}

/** The TrustLab mark on its own. */
export function Emblem({height = 30}: {height?: number}) {
  const h = vs(height);
  return (
    <Image
      source={EMBLEM}
      style={{height: h, width: h * EMBLEM_RATIO}}
      resizeMode="contain"
      accessibilityLabel="TrustLab"
    />
  );
}

/** "SAMPLE DATA" marker shown while screens run on dummy data. */
export function SampleTag() {
  return (
    <View style={styles.sample}>
      <Text style={styles.sampleText}>SAMPLE DATA</Text>
    </View>
  );
}

/** Copyright line. `tight` is the one-line form used under fixed layouts. */
export function Footer({tight}: {tight?: boolean}) {
  return (
    <View
      accessibilityLabel="Copyright"
      style={[
        styles.footer,
        {paddingTop: vs(tight ? 4 : 22), paddingBottom: tight ? vs(4) : 0},
      ]}>
      <Text style={styles.footerText}>
        Copyright © 2026. TRUSTLAB DIAGNOSTICS PVT LTD.
        {tight ? '  ·  V2.0' : ''}
      </Text>
      {!tight && <Text style={styles.footerVersion}>V2.0</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  sample: {
    alignSelf: 'flex-start',
    backgroundColor: '#FFF3D6',
    paddingHorizontal: s(8),
    paddingVertical: vs(5),
    borderRadius: 6,
  },
  sampleText: {
    color: colors.warn,
    fontSize: fs(11),
    fontFamily: fonts.bold,
    letterSpacing: 0.5,
  },
  footer: {alignItems: 'center', paddingHorizontal: s(12)},
  footerText: {
    fontFamily: fonts.regular,
    fontSize: fs(11),
    color: colors.mute,
    textAlign: 'center',
    letterSpacing: 0.3,
  },
  footerVersion: {
    fontSize: fs(11),
    color: colors.mute,
    fontFamily: fonts.bold,
    marginTop: vs(2),
  },
});
