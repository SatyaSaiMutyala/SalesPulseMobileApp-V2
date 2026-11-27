import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {colors, fonts, fs, s, vs} from '../../theme';

export type PillTone = 'neutral' | 'ok' | 'warn' | 'bad' | 'blue';

const TONES: Record<PillTone, [string, string]> = {
  neutral: [colors.neutralPill, colors.ink],
  ok: [colors.okBg, colors.ok],
  warn: [colors.warnBg, colors.warn],
  bad: [colors.badBg, colors.bad],
  blue: [colors.blueBg, colors.blue],
};

type Props = {label: React.ReactNode; tone?: PillTone};

/** Small status chip. */
export function Pill({label, tone = 'neutral'}: Props) {
  const [bg, fg] = TONES[tone] || TONES.neutral;
  return (
    <View style={[styles.pill, {backgroundColor: bg}]}>
      <Text style={[styles.text, {color: fg}]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    paddingHorizontal: s(9),
    paddingVertical: vs(4),
    borderRadius: 99,
    alignSelf: 'flex-start',
  },
  text: {fontSize: fs(12), fontFamily: fonts.bold},
});
