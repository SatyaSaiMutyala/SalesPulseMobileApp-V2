import React, {useRef} from 'react';
import {ActivityIndicator, Pressable, StyleSheet, View} from 'react-native';
import {AppText, Button, Field, Sheet} from '../../components/ui';
import {colors, fs, ms, s, vs} from '../../theme';
import {RULES, t12, takeSelfie} from '../../services/visits';
import {Photo} from './VisitPhoto';

/**
 * The check-in in progress:
 *  - `work`    camera and GPS are running
 *  - `error`   the location (or camera) failed
 *  - `confirm` selfie and position are in; the user reviews and confirms
 */
export type CheckInState = {
  v: any;
  stage: 'work' | 'confirm' | 'error';
  loc?: any;
  ph?: any;
  /** Metres from the client's pinned location (null when there is no pin yet). */
  dist?: number | null;
  /** `ok` within range, `out` outside it, `ref` first check-in (becomes the pin). */
  range?: string;
  t?: string;
  reason?: string;
  err?: string;
};

type Props = {
  state: CheckInState | null;
  setState: React.Dispatch<React.SetStateAction<CheckInState | null>>;
  /** Start the check-in again for a visit (after an error). */
  onRetry: (visit: any) => void;
  patchVisit: (id: string, patch: any) => void;
  toast: (message: string) => void;
};

function RangeBanner({info}: {info: CheckInState}) {
  const table: Record<string, [string, string, string]> = {
    ref: [
      '#E3EFE9',
      colors.ok,
      'Location recorded. This becomes the reference point for this client.',
    ],
    ok: [
      '#DDF1E6',
      colors.ok,
      `Within range of the client location (${info.dist} m)`,
    ],
    out: [
      '#F2DAD7',
      '#8A1F12',
      `Outside the client location (${info.dist} m away, limit ${RULES.range} m)`,
    ],
    unknown: [
      '#FCEBC8',
      '#6B4200',
      'Could not verify against the client location',
    ],
  };
  const [bg, fg, text] = table[info.range as string];
  return (
    <View style={[styles.banner, {backgroundColor: bg}]}>
      <AppText sm bold color={fg}>
        {text}
      </AppText>
    </View>
  );
}

/** Check-in sheet: progress, error, or the selfie + GPS confirmation step. */
export function CheckInSheet({state, setState, onRetry, patchVisit, toast}: Props) {
  const photoRef = useRef<React.ElementRef<typeof View>>(null);
  const close = () => setState(null);

  const confirm = () => {
    const current = state as CheckInState;
    // Out-of-range check-ins need a reason of at least 5 characters.
    if (current.range === 'out' && (current.reason as string).trim().length < 5) {
      setState({
        ...current,
        err: 'Say why you are checking in away from the client location.',
      });
      return;
    }
    patchVisit(current.v.id, {
      st: 'in',
      in: {
        stamped: false,
        t: current.t,
        la: current.loc.la,
        lo: current.loc.lo,
        acc: current.loc.acc,
        mock: current.loc.mock,
        sample: current.loc.sample,
        addr: current.loc.addr,
        photo: current.ph.uri,
        photoSample: current.ph.sample,
        dist: current.dist,
        range: current.range,
        reason: (current.reason as string).trim() || undefined,
      },
    });
    setState(null);
    toast('Checked in at ' + current.v.client + ' · ' + t12(current.t as string));
  };

  const retake = async () => {
    try {
      const photo = await takeSelfie();
      if (photo) {
        // The sheet may have been closed while the camera was open.
        setState(previous => (previous ? {...previous, ph: photo} : previous));
      }
    } catch (error: any) {
      toast(String((error && error.message) || error));
    }
  };

  return (
    <Sheet
      visible={!!state}
      onClose={close}
      title={state ? 'Check in · ' + state.v.client : ''}
      footer={
        state && state.stage === 'confirm' ? (
          <>
            <Button variant="outline" title="Cancel" onPress={close} />
            <Button variant="gold" title="Confirm check-in" onPress={confirm} />
          </>
        ) : (
          <Button variant="outline" title="Close" onPress={close} />
        )
      }>
      {state && state.stage === 'work' && (
        <View style={styles.working}>
          <ActivityIndicator color={colors.green} size="large" />
          <AppText bold style={styles.workingTitle}>
            Opening the camera and finding your location…
          </AppText>
          <AppText sm muted style={styles.workingText}>
            Take a selfie at the client's place. Your position and the time are
            recorded with it.
          </AppText>
        </View>
      )}

      {state && state.stage === 'error' && (
        <View style={styles.error}>
          <AppText bold color={colors.bad}>
            Could not check in
          </AppText>
          <AppText sm style={styles.errorText}>
            {state.err}
          </AppText>
          <Button variant="gold" title="Try again" onPress={() => onRetry(state.v)} />
        </View>
      )}

      {state && state.stage === 'confirm' && (
        <>
          <Photo
            ref={photoRef}
            uri={state.ph.uri}
            sample={state.ph.sample}
            h={300}
            st={{
              client: state.v.client,
              emp: state.v.emp,
              date: state.v.date,
              t: state.t as string,
              la: state.loc.la,
              lo: state.loc.lo,
              acc: state.loc.acc,
              addr: state.loc.addr,
              id: state.v.id,
              mock: state.loc.mock,
            }}
          />
          <View style={styles.retakeRow}>
            <Pressable onPress={retake} style={styles.retake}>
              <AppText sm bold>
                Retake selfie
              </AppText>
            </Pressable>
          </View>
          <View style={styles.facts}>
            {[
              ['Check-in time', t12(state.t as string)],
              ['GPS accuracy', '±' + Math.round(state.loc.acc) + ' m'],
              ['Latitude', state.loc.la.toFixed(5)],
              ['Longitude', state.loc.lo.toFixed(5)],
            ].map(([label, value]) => (
              <View key={label} style={styles.fact}>
                <AppText mono sm muted style={styles.factLabel}>
                  {label.toUpperCase()}
                </AppText>
                <AppText bold>{value}</AppText>
              </View>
            ))}
          </View>
          {!!state.loc.addr && (
            <AppText sm muted style={styles.addr}>
              {state.loc.addr}
            </AppText>
          )}
          <RangeBanner info={state} />
          {state.loc.mock && (
            <View style={[styles.banner, styles.bannerGap, styles.mockBg]}>
              <AppText sm bold color="#8A1F12">
                A mock-location app is switched on. This check-in will be flagged.
              </AppText>
            </View>
          )}
          {state.loc.acc > RULES.weakGps && (
            <View style={[styles.banner, styles.bannerGap, styles.weakBg]}>
              <AppText sm bold color="#6B4200">
                GPS is weak here. Step outside for a better fix, or continue and it
                will be flagged.
              </AppText>
            </View>
          )}
          {(state.loc.sample || state.ph.sample) && (
            <View style={[styles.banner, styles.bannerGap, styles.sampleBg]}>
              <AppText sm color="#7A4800">
                <AppText sm bold color="#7A4800">
                  Browser preview.
                </AppText>
                {' ' +
                  (state.ph.sample
                    ? 'There is no camera here, so a dummy photo is used. '
                    : '') +
                  (state.loc.sample ? 'The position is a sample. ' : '') +
                  'On a phone the real camera and GPS are used.'}
              </AppText>
            </View>
          )}
          {state.range === 'out' && (
            <View style={styles.reason}>
              <Field
                label="Reason for checking in away from the client *"
                value={state.reason as string}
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
  working: {alignItems: 'center', padding: ms(24)},
  workingTitle: {marginTop: vs(12)},
  workingText: {textAlign: 'center', marginTop: vs(4)},
  error: {padding: ms(10)},
  errorText: {marginVertical: vs(8)},
  retakeRow: {marginTop: vs(8), alignItems: 'flex-start'},
  retake: {
    paddingHorizontal: s(12),
    height: vs(36),
    borderRadius: ms(10),
    borderWidth: 1.5,
    borderColor: colors.fieldBorder,
    justifyContent: 'center',
    backgroundColor: colors.white,
  },
  facts: {flexDirection: 'row', flexWrap: 'wrap', marginVertical: vs(10)},
  fact: {width: '50%', paddingVertical: vs(6)},
  factLabel: {fontSize: fs(10.5)},
  addr: {marginBottom: vs(8)},
  banner: {borderRadius: ms(10), padding: ms(10)},
  bannerGap: {marginTop: vs(8)},
  mockBg: {backgroundColor: '#F2DAD7'},
  weakBg: {backgroundColor: '#FCEBC8'},
  sampleBg: {backgroundColor: '#FFF3D6'},
  reason: {marginTop: vs(12)},
  err: {marginTop: vs(8)},
});
