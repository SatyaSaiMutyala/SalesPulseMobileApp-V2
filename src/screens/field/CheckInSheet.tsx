import React from 'react';
import {ActivityIndicator, Image, Linking, Pressable, StyleSheet, View} from 'react-native';
import {AppText, Button, Field, Icon, Sheet} from '../../components/ui';
import type {Visit} from '../../features/dcr/dcrApi';
import type {PickedFile} from '../../services/filePicker';
import type {Fix} from '../../services/location';
import {colors, fs, ms, s, vs} from '../../theme';
import {Chip, dayLabel} from './visitBits';
import {t12} from '../../services/visits';

/**
 * The check-in in progress, in the order of the previous app:
 *  - `ask`     "Capture Selfie": the person is asked to open the camera
 *  - `review`  the Check In page: selfie, current location and address, then Submit
 * The location is looked for from the first moment, so it is usually there before the selfie.
 */
export type CheckInState = {
  v: Visit;
  stage: 'ask' | 'review';
  /** The camera is open. */
  shooting?: boolean;
  ph?: PickedFile;
  loc?: Fix;
  /** Why the location could not be read ('' while it is being looked for, or once it is found). */
  locError?: string;
  addr?: string;
  /** Metres from the client's reference point (null when there is none yet). */
  dist?: number | null;
  /** `ok` within range, `out` outside it, `ref` first check-in (becomes the reference point). */
  range?: string;
  /** The phone's time when the page opened; the server stamps its own on saving. */
  t?: string;
  reason?: string;
  /** HQ or Ex-HQ, asked on the first check-in of the day. */
  hq?: string;
  err?: string;
};

type Props = {
  state: CheckInState | null;
  setState: React.Dispatch<React.SetStateAction<CheckInState | null>>;
  /** Opens the camera for the selfie (also used to take it again). */
  onOpenCamera: () => void;
  /** Looks for the location again after it failed. */
  onRetryLocation: () => void;
  /** Sends the check-in to the server. */
  onSubmit: (state: CheckInState) => void;
  /** The server is saving the check-in. */
  saving: boolean;
  /** Distance and GPS limits, from the server. */
  rules: {range: number; weakGps: number};
  /** HQ / Ex-HQ choices; empty when the day has already started. */
  hqTypes: string[];
};

/** Check In, laid out as in the previous app: selfie verification, current location, submit. */
export function CheckInSheet({state, setState, onOpenCamera, onRetryLocation, onSubmit, saving, rules, hqTypes}: Props) {
  const close = () => !saving && setState(null);

  const submit = () => {
    const current = state as CheckInState;
    if (!current.loc) {
      setState({...current, err: current.locError || 'Please wait, fetching location data...'});
      return;
    }
    if (!current.ph) {
      setState({...current, err: 'Please capture a photo before submitting.'});
      return;
    }
    if (hqTypes.length > 0 && !current.hq) {
      setState({...current, err: 'Choose HQ or Ex-HQ for today.'});
      return;
    }
    if (current.range === 'out' && (current.reason || '').trim().length < 5) {
      setState({...current, err: 'Say why you are checking in away from the client location.'});
      return;
    }
    onSubmit(current);
  };

  const asking = !!state && state.stage === 'ask';

  return (
    <Sheet
      visible={!!state}
      onClose={close}
      title={asking ? 'Capture Selfie' : 'Check In'}
      footer={
        asking ? (
          <>
            <Button variant="outline" title="Cancel" onPress={close} />
            <Button variant="gold" icon="camera" title="Open Camera" loading={!!state?.shooting} onPress={onOpenCamera} />
          </>
        ) : (
          <>
            <Button variant="outline" title="Cancel" disabled={saving} onPress={close} />
            <Button variant="gold" title="Submit Check-In" loading={saving} onPress={submit} />
          </>
        )
      }>
      {state && asking && (
        <View style={styles.ask}>
          <View style={styles.askIcon}>
            <Icon name="camera" size={34} color={colors.green} />
          </View>
          <AppText bold style={styles.askTitle}>
            {state.v.client}
          </AppText>
          <AppText muted style={styles.askText}>
            Please take a selfie to confirm your check-in.
          </AppText>
          {!!state.err && (
            <AppText sm bold color={colors.bad} style={styles.err}>
              {state.err}
            </AppText>
          )}
        </View>
      )}

      {state && !asking && (
        <>
          <AppText bold>{state.v.client}</AppText>
          <AppText sm muted style={styles.when}>
            {dayLabel(state.v.date) + (state.t ? ' · ' + t12(state.t) : '')}
          </AppText>

          <View style={styles.card}>
            <View style={styles.cardHead}>
              <Icon name="person-circle-outline" size={20} color={colors.green} />
              <AppText bold style={styles.flex}>
                Selfie Verification
              </AppText>
              <Pressable onPress={onOpenCamera} disabled={saving || state.shooting} hitSlop={8} accessibilityRole="button">
                <AppText sm bold color={colors.green}>
                  {state.ph ? 'Retake' : 'Open Camera'}
                </AppText>
              </Pressable>
            </View>
            {state.ph ? (
              <Image source={{uri: state.ph.uri}} style={styles.photo} resizeMode="cover" accessibilityLabel="Check-in selfie" />
            ) : (
              <View style={[styles.photo, styles.noPhoto]}>
                <Icon name="image-outline" size={34} color={colors.mute} />
                <AppText sm muted>
                  No selfie captured yet
                </AppText>
              </View>
            )}
          </View>

          <View style={styles.card}>
            <View style={styles.cardHead}>
              <Icon name="location-outline" size={20} color={colors.green} />
              <AppText bold style={styles.flex}>
                Current Location
              </AppText>
            </View>
            {state.loc ? (
              <>
                <View style={styles.map}>
                  <Icon name="location" size={30} color="#C0392B" />
                  <AppText mono sm bold>
                    {state.loc.la.toFixed(6) + ', ' + state.loc.lo.toFixed(6)}
                  </AppText>
                  <AppText sm muted>
                    {'GPS accuracy ±' + Math.round(state.loc.acc) + ' m'}
                  </AppText>
                  <Pressable
                    onPress={() => Linking.openURL(`https://www.google.com/maps?q=${state.loc!.la},${state.loc!.lo}`)}
                    accessibilityRole="link"
                    hitSlop={8}>
                    <AppText sm bold color={colors.green}>
                      Open in Google Maps ↗
                    </AppText>
                  </Pressable>
                </View>
                <View style={styles.address}>
                  <AppText sm bold>
                    {state.addr || 'Finding the address…'}
                  </AppText>
                </View>
              </>
            ) : state.locError ? (
              <View style={styles.map}>
                <AppText sm bold color={colors.bad} style={styles.center}>
                  {state.locError}
                </AppText>
                <View style={styles.retry}>
                  <Button small variant="outline" icon="refresh" title="Try again" onPress={onRetryLocation} />
                </View>
              </View>
            ) : (
              <View style={styles.map}>
                <ActivityIndicator color={colors.green} />
                <AppText sm muted>
                  Fetching location…
                </AppText>
              </View>
            )}
          </View>

          {!!state.loc && state.range === 'ok' && (
            <View style={[styles.banner, styles.okBg]}>
              <AppText sm bold color={colors.ok}>{`Within range of the client location (${state.dist} m)`}</AppText>
            </View>
          )}
          {!!state.loc && state.range === 'out' && (
            <View style={[styles.banner, styles.outBg]}>
              <AppText sm bold color="#8A1F12">
                {`Outside the client location (${state.dist} m away, limit ${rules.range} m)`}
              </AppText>
            </View>
          )}
          {!!state.loc && state.loc.mock && (
            <View style={[styles.banner, styles.outBg]}>
              <AppText sm bold color="#8A1F12">
                A mock-location app is switched on. This check-in will be flagged.
              </AppText>
            </View>
          )}
          {!!state.loc && state.loc.acc > rules.weakGps && (
            <View style={[styles.banner, styles.weakBg]}>
              <AppText sm bold color="#6B4200">
                GPS is weak here. Step outside for a better fix, or continue and it will be flagged.
              </AppText>
            </View>
          )}

          {hqTypes.length > 0 && (
            <View style={styles.hq}>
              <AppText bold>Where are you working today? *</AppText>
              <View style={styles.hqChips}>
                {hqTypes.map(type => (
                  <Chip
                    key={type}
                    on={state.hq === type}
                    label={type === 'HQ' ? 'HQ (headquarters town)' : type === 'Ex-HQ' ? 'Ex-HQ (outstation)' : type}
                    onPress={() => setState({...state, hq: type, err: ''})}
                  />
                ))}
              </View>
            </View>
          )}
          {state.range === 'out' && (
            <View style={styles.reason}>
              <Field
                label="Reason for checking in away from the client *"
                value={state.reason || ''}
                onChangeText={text => setState({...state, reason: text, err: ''})}
                multiline
                placeholder="e.g. Met the doctor at the hospital canteen"
              />
            </View>
          )}
          {!!state.err && (
            <AppText sm bold color={colors.bad} style={styles.err}>
              {state.err}
            </AppText>
          )}
        </>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  center: {textAlign: 'center'},
  ask: {alignItems: 'center', paddingVertical: vs(18), paddingHorizontal: s(10)},
  askIcon: {
    width: s(72),
    height: s(72),
    borderRadius: 99,
    backgroundColor: '#E3EFE9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  askTitle: {fontSize: fs(17), marginTop: vs(12), textAlign: 'center'},
  askText: {textAlign: 'center', marginTop: vs(4)},
  when: {marginBottom: vs(10)},
  card: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: ms(16),
    padding: ms(12),
    marginBottom: vs(12),
    backgroundColor: colors.white,
  },
  cardHead: {flexDirection: 'row', alignItems: 'center', gap: ms(8), marginBottom: vs(10)},
  photo: {width: '100%', aspectRatio: 4 / 3, borderRadius: ms(12), backgroundColor: colors.neutralPill},
  noPhoto: {alignItems: 'center', justifyContent: 'center', gap: ms(6)},
  map: {
    minHeight: vs(120),
    borderRadius: ms(12),
    backgroundColor: '#EEF5F1',
    alignItems: 'center',
    justifyContent: 'center',
    gap: ms(4),
    padding: ms(12),
  },
  address: {marginTop: vs(10), backgroundColor: colors.bg, borderRadius: ms(10), padding: ms(10)},
  retry: {flexDirection: 'row', width: s(160), marginTop: vs(6)},
  banner: {borderRadius: ms(10), padding: ms(10), marginBottom: vs(8)},
  okBg: {backgroundColor: '#DDF1E6'},
  outBg: {backgroundColor: '#F2DAD7'},
  weakBg: {backgroundColor: '#FCEBC8'},
  hq: {marginTop: vs(4)},
  hqChips: {flexDirection: 'row', flexWrap: 'wrap', gap: ms(8), marginTop: vs(6)},
  reason: {marginTop: vs(12)},
  err: {marginTop: vs(8)},
});
