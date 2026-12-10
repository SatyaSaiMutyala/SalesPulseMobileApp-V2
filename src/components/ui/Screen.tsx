import React from 'react';
import {
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {KeyboardAvoider} from './KeyboardAvoider';
import LinearGradient from 'react-native-linear-gradient';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {GUTTER, colors, fonts, fs, ms, s, shadow, vs} from '../../theme';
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
  /** Padding around the body: the screen gutter left and right, 16 above (default true). */
  padded?: boolean;
  /**
   * Pull down to refresh. Only screens that pass this can be pulled; every other
   * screen stops at its edges with no bounce.
   */
  onRefresh?: () => void;
  refreshing?: boolean;
  /**
   * The body has its own form ScrollView (scroll={false} + a ScrollView with
   * automaticallyAdjustKeyboardInsets). On iOS that scroller moves the focused field
   * above the keyboard itself, so the screen does not shrink as well.
   */
  ownScroller?: boolean;
};

const GRADIENT = [...colors.headerGradient];

/** The tab screens' title band: a title and one line under it, the same on every tab. */
const BAND_TITLE_LINE = fs(28);
const BAND_SUBTITLE_LINE = fs(18);
const BAND_HEIGHT = vs(14) + vs(16) + BAND_TITLE_LINE + BAND_SUBTITLE_LINE + vs(2);

/**
 * The teal header background. It fills its parent and carries no padding of its own:
 * on iOS a gradient with padding is drawn inset by that padding, which made the header
 * narrower than the screen. The padding belongs to the plain View around it.
 */
function HeaderGradient() {
  return (
    <LinearGradient
      colors={GRADIENT}
      start={{x: 0, y: 0}}
      end={{x: 1, y: 1}}
      style={StyleSheet.absoluteFill}
    />
  );
}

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
  onRefresh,
  refreshing = false,
  ownScroller = false,
}: Props) {
  // The space taken by the notch / status bar. Applied as plain padding, which is
  // right from the first frame on both iOS and Android.
  const insets = useSafeAreaInsets();
  const body = scroll ? (
    <ScrollView
      // No rubber-band at the edges, except where pulling down refreshes the screen.
      bounces={!!onRefresh}
      overScrollMode={onRefresh ? 'auto' : 'never'}
      refreshControl={
        onRefresh ? (
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.green}
            colors={[colors.green]}
          />
        ) : undefined
      }
      contentContainerStyle={{
        paddingTop: padded ? ms(16) : 0,
        paddingHorizontal: padded ? s(GUTTER) : 0,
        paddingBottom: vs(40),
      }}
      keyboardShouldPersistTaps="handled"
      // iOS: lift the content above the keyboard and scroll the focused field into view.
      automaticallyAdjustKeyboardInsets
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

  // Keeps fields clear of the keyboard. Android draws edge-to-edge, so the window is not
  // resized for the keyboard: the screen shrinks by the keyboard's height instead, and the
  // scroll view then keeps the focused field in sight. On iOS a scroll view does that job
  // itself (automaticallyAdjustKeyboardInsets), so only fixed layouts shrink.
  const avoid = Platform.OS === 'android' || (!scroll && !ownScroller);

  if (back) {
    return (
      <KeyboardAvoider enabled={avoid} style={[styles.backRoot, {paddingTop: insets.top}]}>
        <StatusBar barStyle="light-content" />
        <View style={styles.backHeader}>
          <HeaderGradient />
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
        </View>
        <View style={styles.body}>{body}</View>
      </KeyboardAvoider>
    );
  }

  return (
    <KeyboardAvoider enabled={avoid} style={[styles.tabRoot, {paddingTop: insets.top}]}>
      <StatusBar barStyle="dark-content" />
      <View style={styles.brandBar}>
        <Logo height={44} />
        <View style={styles.brandRight}>
          <Text style={styles.brandName}>SALES PULSE 365</Text>
          <View style={styles.brandRule} />
        </View>
      </View>
      <View style={styles.body}>
        <View style={styles.band}>
          {/* The clip sits on its own layer, so the band keeps its shadow. */}
          <View style={styles.bandFill}>
            <HeaderGradient />
          </View>
          <View style={styles.flex}>
            <Text style={[styles.title, styles.bandTitle]} numberOfLines={1}>
              {title}
            </Text>
            {!!subtitle && (
              <Text style={[styles.subtitle, styles.bandSubtitle]} numberOfLines={1}>
                {subtitle}
              </Text>
            )}
            {!!subtitle2 && (
              <Text style={[styles.subtitle, styles.bandSubtitle]} numberOfLines={1}>
                {subtitle2}
              </Text>
            )}
          </View>
          {right}
        </View>
        <View style={styles.flex}>{body}</View>
      </View>
    </KeyboardAvoider>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  sampleWrap: {marginBottom: vs(10)},
  body: {flex: 1, backgroundColor: colors.bg},
  backRoot: {flex: 1, backgroundColor: colors.deep},
  backHeader: {
    // The colour under the gradient, in case it has not been drawn yet.
    backgroundColor: colors.deep,
    paddingHorizontal: s(GUTTER),
    paddingVertical: vs(14),
    flexDirection: 'row',
    alignItems: 'center',
  },
  backBtn: {marginRight: s(10)},
  tabRoot: {flex: 1, backgroundColor: colors.white},
  brandBar: {
    backgroundColor: colors.white,
    paddingHorizontal: s(GUTTER),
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
  bandFill: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderBottomLeftRadius: ms(24),
    borderBottomRightRadius: ms(24),
    overflow: 'hidden',
  },
  band: {
    // A solid colour gives the shadow something to be cast by on iOS.
    backgroundColor: colors.deep,
    paddingHorizontal: s(18),
    paddingTop: vs(14),
    paddingBottom: vs(16),
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomLeftRadius: ms(24),
    borderBottomRightRadius: ms(24),
    // Every tab has the same band height: a title and one line under it. Each tab screen gives
    // both, so no band looks empty; one that gave only a title would keep the height, centred.
    minHeight: BAND_HEIGHT,
    ...shadow.card,
  },
  // Fixed line heights, so the band's height can be worked out exactly.
  bandTitle: {lineHeight: BAND_TITLE_LINE},
  bandSubtitle: {lineHeight: BAND_SUBTITLE_LINE},
  title: {color: colors.white, fontSize: fs(20), fontFamily: fonts.bold},
  subtitle: {
    color: colors.headerSub,
    fontFamily: fonts.regular,
    fontSize: fs(13),
    marginTop: vs(2),
  },
});
