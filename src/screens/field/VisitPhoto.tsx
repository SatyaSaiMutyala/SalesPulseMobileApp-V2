import React from 'react';
import {Image, StyleSheet, View} from 'react-native';
import {AppText, Icon} from '../../components/ui';
import {colors, fs, ms, s, vs} from '../../theme';
import {t12} from '../../services/visits';
import {dayLabel} from './visitBits';

/** What is printed over a check-in photo. */
export type PhotoStamp = {
  client: string;
  emp: string;
  date: string;
  t: string;
  la: number | null;
  lo: number | null;
  acc: number | null;
  addr?: string;
  id?: string;
  mock?: boolean;
};

/** Stamp details for a visit's check-in photo (undefined until checked in). */
export const stampOf = (visit: any): PhotoStamp | undefined =>
  visit && visit.in
    ? {
        client: visit.client,
        emp: visit.emp,
        date: visit.date,
        t: visit.in.t,
        la: visit.in.la,
        lo: visit.in.lo,
        acc: visit.in.acc,
        addr: visit.in.addr,
        id: visit.id,
        mock: visit.in.mock,
      }
    : undefined;

export type PhotoProps = {
  uri?: string;
  /** True when the photo is the dummy sample rather than a camera shot. */
  sample?: boolean;
  /** Design height; above 90 the photo is "large" and shows its overlays. */
  h?: number;
  /** Stamp overlay (large photos only). */
  st?: PhotoStamp;
  /** The stamp is already part of the image, so the overlay is not drawn. */
  burned?: boolean;
};

/** Check-in selfie with the location / time stamp overlaid. */
export const Photo = React.forwardRef<React.ElementRef<typeof View>, PhotoProps>(
  ({uri, sample, h = 120, st, burned}, ref) => {
    const large = h > 90;
    return (
      <View
        ref={ref}
        collapsable={false}
        style={[
          styles.frame,
          {height: large ? vs(h) : s(h), borderRadius: ms(large ? 12 : 10)},
        ]}>
        {uri ? (
          <Image
            source={{uri}}
            style={styles.image}
            resizeMode="cover"
            accessibilityLabel="Check-in selfie"
          />
        ) : (
          <View style={styles.empty}>
            <Icon name="person-circle" color="#8A857A" size={large ? 44 : 28} />
            {large && (
              <AppText sm muted style={styles.noPhoto}>
                No photo
              </AppText>
            )}
          </View>
        )}
        {large && sample && (
          <View style={styles.sampleTag}>
            <AppText sm bold color="#7A4800" style={styles.sampleText}>
              DUMMY PHOTO · browser preview
            </AppText>
          </View>
        )}
        {large && st && !burned && (
          <View accessibilityLabel="Photo stamp" style={styles.stamp}>
            <View style={styles.stampPin}>
              <Icon name="location" color="#C0392B" size={26} />
            </View>
            <View style={styles.flex}>
              <AppText bold color={colors.white} style={styles.stampClient}>
                {st.client}
              </AppText>
              {!!st.addr && (
                <AppText color={colors.white} style={styles.stampAddr}>
                  {st.addr}
                </AppText>
              )}
              <AppText mono color={colors.white} style={styles.stampLine}>
                {st.la === null || st.lo === null
                  ? 'Position not recorded'
                  : 'Lat ' +
                    st.la.toFixed(6) +
                    '°  Long ' +
                    st.lo.toFixed(6) +
                    '°' +
                    (st.acc === null ? '' : '  ±' + Math.round(st.acc) + ' m')}
              </AppText>
              <AppText mono color={colors.white} style={styles.stampLine}>
                {dayLabel(st.date) + ' · ' + t12(st.t) + ' IST'}
              </AppText>
              <AppText color="#FFD98A" style={styles.stampLine}>
                {st.emp +
                  ' · Check-in' +
                  (st.id ? ' · ' + st.id : '') +
                  (st.mock ? ' · MOCK LOCATION' : '')}
              </AppText>
            </View>
          </View>
        )}
      </View>
    );
  },
);

const styles = StyleSheet.create({
  flex: {flex: 1},
  frame: {overflow: 'hidden', backgroundColor: '#DCD7C6'},
  image: {width: '100%', height: '100%'},
  empty: {flex: 1, alignItems: 'center', justifyContent: 'center'},
  noPhoto: {fontSize: fs(11.5)},
  sampleTag: {
    position: 'absolute',
    top: vs(8),
    left: s(8),
    backgroundColor: '#FFF3D6',
    paddingHorizontal: s(8),
    paddingVertical: vs(3),
    borderRadius: ms(6),
  },
  sampleText: {fontSize: fs(11)},
  stamp: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.62)',
    paddingHorizontal: s(10),
    paddingVertical: vs(8),
    flexDirection: 'row',
    gap: ms(8),
  },
  stampPin: {
    width: s(46),
    height: s(46),
    borderRadius: ms(8),
    backgroundColor: '#E8E3D3',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stampClient: {fontSize: fs(13)},
  stampAddr: {fontSize: fs(10.5), lineHeight: fs(13)},
  stampLine: {fontSize: fs(10.5), lineHeight: fs(14)},
});
