import React, {useEffect, useState} from 'react';
import {Animated, DimensionValue, Easing, StyleProp, StyleSheet, View, ViewStyle} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import {colors, ms, radius, s, shadow, vs} from '../../theme';

/**
 * Shimmer loading placeholders.
 *
 * While a screen waits for its data it shows grey shapes laid out like the real content, with
 * a soft light band sweeping across them, instead of a spinner on an empty page.
 *
 *     {list.isLoading ? <Skeleton kind="cards" /> : rows.map(...)}
 *
 * `kind` picks the shape that matches the screen:
 *   cards   a list of cards (leads, plans, reports)        rows    avatar + two lines (contacts, people)
 *   tiles   the 2 x 2 headline tiles                       detail  a record opened in full (lead, quote)
 *   day     a hero block and visit cards (today's visits)  lines   a few plain lines (inside a sheet)
 *
 * For anything else, build the shape from <Bone /> blocks: they all shimmer together.
 */

const BASE = '#E9E4D6';
const BAND = ['#E9E4D600', '#FFFFFFB0', '#E9E4D600'];
const SWEEP_MS = 1300;

// One clock for every block on screen, so the band moves across the whole page as one sweep
// and a long list costs a single animation. It runs only while a block is mounted.
const clock = new Animated.Value(0);
let mounted = 0;
let running: Animated.CompositeAnimation | null = null;
// Under Jest nothing is drawn, so the clock stays still and no timer is left running.
const isTest = !!(globalThis as any).process?.env?.JEST_WORKER_ID;

const start = () => {
  mounted += 1;
  if (mounted === 1 && !isTest) {
    clock.setValue(0);
    running = Animated.loop(
      Animated.timing(clock, {toValue: 1, duration: SWEEP_MS, easing: Easing.inOut(Easing.quad), useNativeDriver: true}),
    );
    running.start();
  }
};
const stop = () => {
  mounted -= 1;
  if (mounted === 0 && running) {
    running.stop();
    running = null;
  }
};

type BoneProps = {
  /** Width: a number of points or a percentage ('60%'). Default: fills the row. */
  w?: DimensionValue;
  /** Height in points. Default: one line of text. */
  h?: number;
  /** Corner radius. Default: 6; pass a large number for a circle or a pill. */
  r?: number;
  style?: StyleProp<ViewStyle>;
};

/** One grey block with the light band moving across it. */
export function Bone({w = '100%', h = vs(12), r = ms(6), style}: BoneProps) {
  const [width, setWidth] = useState(0);
  useEffect(() => {
    start();
    return stop;
  }, []);

  return (
    <View
      onLayout={event => setWidth(event.nativeEvent.layout.width)}
      style={[styles.bone, {width: w, height: h, borderRadius: r}, style]}>
      {width > 0 && (
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            {transform: [{translateX: clock.interpolate({inputRange: [0, 1], outputRange: [-width, width]})}]},
          ]}>
          <LinearGradient colors={BAND} start={{x: 0, y: 0.5}} end={{x: 1, y: 0.5}} style={StyleSheet.absoluteFill} />
        </Animated.View>
      )}
    </View>
  );
}

const Panel = ({children, style}: {children: React.ReactNode; style?: StyleProp<ViewStyle>}) => (
  <View style={[styles.panel, style]}>{children}</View>
);

const CardBones = () => (
  <Panel>
    <View style={styles.row}>
      <Bone w={s(46)} h={s(46)} r={ms(12)} />
      <View style={styles.flex}>
        <Bone w="70%" h={vs(14)} />
        <Bone w="45%" style={styles.gap} />
      </View>
      <Bone w={s(64)} h={vs(22)} r={99} />
    </View>
    <Bone w="92%" style={styles.gapLarge} />
    <Bone w="60%" style={styles.gap} />
    <View style={[styles.row, styles.gapLarge]}>
      <Bone w="30%" h={vs(10)} />
      <Bone w="30%" h={vs(10)} />
    </View>
  </Panel>
);

const RowBones = () => (
  <Panel style={styles.rowPanel}>
    <Bone w={s(42)} h={s(42)} r={99} />
    <View style={styles.flex}>
      <Bone w="55%" h={vs(14)} />
      <Bone w="80%" style={styles.gap} />
    </View>
  </Panel>
);

const TileBones = () => (
  <View style={styles.tiles}>
    {[0, 1, 2, 3].map(index => (
      <Panel key={index} style={styles.tile}>
        <Bone w="55%" h={vs(9)} />
        <Bone w="40%" h={vs(22)} style={styles.gap} />
        <Bone w="75%" h={vs(9)} style={styles.gap} />
      </Panel>
    ))}
  </View>
);

const DetailBones = () => (
  <>
    <Panel>
      <Bone w="65%" h={vs(20)} />
      <Bone w="40%" style={styles.gap} />
      <View style={[styles.row, styles.gapLarge]}>
        <Bone w={s(84)} h={vs(26)} r={99} />
        <Bone w={s(84)} h={vs(26)} r={99} />
      </View>
    </Panel>
    <View style={styles.steps}>
      {[0, 1, 2, 3, 4].map(index => (
        <Bone key={index} w={s(54)} h={vs(30)} r={ms(10)} />
      ))}
    </View>
    {[0, 1].map(section => (
      <Panel key={section}>
        <Bone w="35%" h={vs(14)} />
        {[0, 1, 2, 3].map(line => (
          <View key={line} style={[styles.row, styles.gapLarge]}>
            <Bone w="30%" />
            <View style={styles.flex} />
            <Bone w="40%" />
          </View>
        ))}
      </Panel>
    ))}
  </>
);

const DayBones = ({count}: {count: number}) => (
  <>
    {Array.from({length: count}, (_, index) => (
      <Panel key={index}>
        <View style={styles.row}>
          <Bone w={s(30)} h={s(30)} r={99} />
          <View style={styles.flex}>
            <Bone w="60%" h={vs(14)} />
            <Bone w={s(80)} h={vs(18)} r={ms(8)} style={styles.gap} />
          </View>
        </View>
        <Bone h={vs(44)} r={ms(12)} style={styles.gapLarge} />
      </Panel>
    ))}
  </>
);

const LineBones = ({count}: {count: number}) => (
  <View style={styles.lines}>
    {Array.from({length: count}, (_, index) => (
      <Bone key={index} w={index % 3 === 2 ? '55%' : index % 2 ? '80%' : '100%'} h={vs(13)} style={styles.gapLarge} />
    ))}
  </View>
);

export type SkeletonKind = 'cards' | 'rows' | 'tiles' | 'detail' | 'day' | 'lines';

type Props = {
  kind?: SkeletonKind;
  /** How many cards / rows / lines to draw. A sensible number per kind when left out. */
  count?: number;
  style?: StyleProp<ViewStyle>;
};

/** A loading placeholder shaped like the content that is on its way. */
export function Skeleton({kind = 'cards', count, style}: Props) {
  const repeat = (n: number, Item: React.ComponentType) =>
    Array.from({length: count ?? n}, (_, index) => <Item key={index} />);
  return (
    <View
      style={style}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Loading"
      accessibilityState={{busy: true}}>
      {kind === 'rows' ? (
        repeat(6, RowBones)
      ) : kind === 'tiles' ? (
        <TileBones />
      ) : kind === 'detail' ? (
        <DetailBones />
      ) : kind === 'day' ? (
        <DayBones count={count ?? 3} />
      ) : kind === 'lines' ? (
        <LineBones count={count ?? 5} />
      ) : (
        repeat(4, CardBones)
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  bone: {backgroundColor: BASE, overflow: 'hidden'},
  panel: {
    backgroundColor: colors.white,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.line,
    padding: ms(14),
    marginBottom: vs(12),
    ...shadow.card,
  },
  rowPanel: {flexDirection: 'row', alignItems: 'center', gap: ms(12)},
  row: {flexDirection: 'row', alignItems: 'center', gap: ms(10)},
  gap: {marginTop: vs(8)},
  gapLarge: {marginTop: vs(14)},
  tiles: {flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between'},
  tile: {width: '48.5%', marginBottom: vs(10)},
  steps: {flexDirection: 'row', gap: ms(8), marginBottom: vs(12)},
  lines: {paddingVertical: vs(4)},
});
