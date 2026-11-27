import React from 'react';
import {
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import {SafeAreaView} from 'react-native-safe-area-context';
import {colors, fonts, fs, ms, s, shadow, vs} from '../../theme';
import {Footer, Logo, SampleTag} from './Brand';
import {Icon} from './Icon';

type Props = {
  title: string;
  subtitle?: string | null | false;
  /** Second subtitle line (tab screens only). */
  subtitle2?: string | null | false;
  /** Detail screen: a compact header with a back arrow instead of the brand bar. */
  back?: boolean;
  onBack?: () => void;
  /** Control(s) on the right of the header. */
  right?: React.ReactNode;
  children?: React.ReactNode;
  /** Wrap the body in a ScrollView (default). Pass false for fixed layouts. */
  scroll?: boolean;
  /** Show the "SAMPLE DATA" marker at the top of the body (default true). */
  sample?: boolean;
  /** 16px padding around the body (default true). */
  padded?: boolean;
};

const GRADIENT = [...colors.headerGradient];

/**
 * Page frame used by every screen.
 *
 * Tab screens get the white brand bar and a rounded teal title band; detail
 * screens (`back`) get a compact teal header with a back arrow. The body is
 * full-width and scrolls by default, with the copyright footer at the end.
 */
export function Screen({
  title,
  subtitle,
  subtitle2,
  back,
  onBack,
  right,
  children,
  scroll = true,
  sample = true,
  padded = true,
}: Props) {
  const body = scroll ? (
    <ScrollView
      contentContainerStyle={{
        padding: padded ? ms(16) : 0,
        paddingBottom: vs(40),
      }}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}>
      {sample && (
        <View style={styles.sampleWrap}>
          <SampleTag />
        </View>
      )}
      {children}
      <Footer />
    </ScrollView>
  ) : (
    <View style={styles.flex}>
      <View style={styles.flex}>{children}</View>
      <Footer tight />
    </View>
  );

  if (back) {
    return (
      <SafeAreaView edges={['top']} style={styles.backRoot}>
        <StatusBar barStyle="light-content"/>
        <LinearGradient
          colors={GRADIENT}
          start={{x: 0, y: 0}}
          end={{x: 1, y: 1}}
          style={styles.backHeader}>
          <Pressable
            onPress={onBack}
            hitSlop={12}
            style={styles.backBtn}
            accessibilityRole="button"
            accessibilityLabel="Back">
            <Icon name="chevron-back" color={colors.white} />
          </Pressable>
          <View style={styles.flex}>
            <Text style={styles.title} numberOfLines={1}>
              {title}
            </Text>
            {!!subtitle && (
              <Text style={styles.subtitle} numberOfLines={1}>
                {subtitle}
              </Text>
            )}
          </View>
          {right}
        </LinearGradient>
        <View style={styles.body}>{body}</View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={['top']} style={styles.tabRoot}>
      <StatusBar barStyle="dark-content"/>
      <View style={styles.brandBar}>
        <Logo height={44} />
        <View style={styles.brandRight}>
          <Text style={styles.brandName}>SALES PULSE 365</Text>
          <View style={styles.brandRule} />
        </View>
      </View>
      <View style={styles.body}>
        <LinearGradient
          colors={GRADIENT}
          start={{x: 0, y: 0}}
          end={{x: 1, y: 1}}
          style={styles.band}>
          <View style={styles.flex}>
            <Text style={styles.title} numberOfLines={1}>
              {title}
            </Text>
            {!!subtitle && (
              <Text style={styles.subtitle} numberOfLines={1}>
                {subtitle}
              </Text>
            )}
            {!!subtitle2 && (
              <Text style={styles.subtitle} numberOfLines={1}>
                {subtitle2}
              </Text>
            )}
          </View>
          {right}
        </LinearGradient>
        <View style={styles.flex}>{body}</View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  sampleWrap: {marginBottom: vs(10)},
  body: {flex: 1, backgroundColor: colors.bg},
  backRoot: {flex: 1, backgroundColor: colors.deep},
  backHeader: {
    paddingHorizontal: s(16),
    paddingVertical: vs(14),
    flexDirection: 'row',
    alignItems: 'center',
  },
  backBtn: {marginRight: s(10)},
  tabRoot: {flex: 1, backgroundColor: colors.white},
  brandBar: {
    backgroundColor: colors.white,
    paddingHorizontal: s(16),
    paddingTop: vs(8),
    paddingBottom: vs(10),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandRight: {alignItems: 'flex-end'},
  brandName: {
    fontSize: fs(10),
    fontFamily: fonts.bold,
    letterSpacing: 1.2,
    color: colors.green,
  },
  brandRule: {
    height: 3,
    width: s(44),
    borderRadius: 2,
    backgroundColor: colors.gold,
    marginTop: vs(4),
  },
  band: {
    paddingHorizontal: s(18),
    paddingTop: vs(14),
    paddingBottom: vs(16),
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomLeftRadius: ms(24),
    borderBottomRightRadius: ms(24),
    ...shadow.card,
  },
  title: {color: colors.white, fontSize: fs(20), fontFamily: fonts.bold},
  subtitle: {
    color: colors.headerSub,
    fontFamily: fonts.regular,
    fontSize: fs(13),
    marginTop: vs(2),
  },
});
