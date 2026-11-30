import {PermissionsAndroid, Platform} from 'react-native';
import Geolocation from '@react-native-community/geolocation';
import {launchCamera} from 'react-native-image-picker';
import type {PickedFile} from './filePicker';

/** Where the phone is, as a visit check-in records it. */
export type Fix = {
  la: number;
  lo: number;
  /** GPS accuracy in metres. */
  acc: number;
  /** The phone says the position comes from a fake-location app (Android only). */
  mock: boolean;
};

const askAndroid = async (permission: any, message: string): Promise<void> => {
  if (Platform.OS !== 'android') {
    return;
  }
  const result = await PermissionsAndroid.request(permission);
  if (result !== PermissionsAndroid.RESULTS.GRANTED) {
    throw new Error(message);
  }
};

/**
 * The phone's current position. Asks for permission the first time. Rejects with a sentence
 * that can be shown as it is when the position cannot be read.
 */
export async function getFix(): Promise<Fix> {
  try {
    // Whatever the phone does, the person gets an answer within half a minute.
    return await Promise.race([
      readFix(),
      new Promise<Fix>((_, reject) =>
        setTimeout(() => reject(new Error('Your location could not be read. Turn on GPS, step outside and try again.')), 30000),
      ),
    ]);
  } catch (error: any) {
    // The app on this phone was built before the GPS part was added: say that, not the raw library text.
    if (/doesn't seem to be linked|could not be found|of null|of undefined/i.test(String(error?.message || error))) {
      throw new Error('This copy of the app is older than the check-in feature. Install the latest build and try again.');
    }
    throw error;
  }
}

async function readFix(): Promise<Fix> {
  const denied = 'Allow location for Sales Pulse 365 in the phone settings to check in.';
  await askAndroid(PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION, denied);
  // On iOS the position request asks for permission by itself. (Asking separately must not be
  // waited for: the phone only answers that the first time, and never again once it is allowed.)

  const read = (highAccuracy: boolean) =>
    new Promise<Fix>((resolve, reject) =>
      Geolocation.getCurrentPosition(
        position =>
          resolve({
            la: +position.coords.latitude.toFixed(7),
            lo: +position.coords.longitude.toFixed(7),
            acc: Math.round(position.coords.accuracy || 0),
            mock: !!(position as any).mocked,
          }),
        error => reject(error),
        {enableHighAccuracy: highAccuracy, timeout: highAccuracy ? 12000 : 8000, maximumAge: 15000},
      ),
    );

  try {
    return await read(true);
  } catch (first: any) {
    if (first && first.code === 1) {
      throw new Error(denied);
    }
    // Indoors the satellites may not answer in time: take the network position instead.
    try {
      return await read(false);
    } catch {
      throw new Error('Your location could not be read. Turn on GPS, step outside and try again.');
    }
  }
}

/**
 * Takes the check-in selfie with the front camera (the gallery is never offered).
 * Resolves null when the person closes the camera without a photo.
 */
export async function takeSelfie(): Promise<PickedFile | null> {
  const denied = 'Allow the camera for Sales Pulse 365 in the phone settings to check in.';
  await askAndroid(PermissionsAndroid.PERMISSIONS.CAMERA, denied);
  const result = await launchCamera({
    mediaType: 'photo',
    cameraType: 'front',
    quality: 0.7,
    maxWidth: 1280,
    maxHeight: 1280,
    saveToPhotos: false,
  });
  if (result.didCancel) {
    return null;
  }
  if (result.errorCode) {
    throw new Error(
      result.errorCode === 'camera_unavailable'
        ? 'This phone has no camera available.'
        : result.errorCode === 'permission'
        ? denied
        : result.errorMessage || 'The photo could not be taken. Try again.',
    );
  }
  const asset = result.assets?.[0];
  return asset?.uri ? {uri: asset.uri, name: asset.fileName || 'selfie.jpg', type: asset.type || 'image/jpeg', size: asset.fileSize} : null;
}

/** Distance between two positions in whole metres (the same formula the server uses). */
export const metresBetween = (from: {la: number; lo: number}, to: {la: number; lo: number}): number => {
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const h =
    Math.sin(rad(to.la - from.la) / 2) ** 2 +
    Math.cos(rad(from.la)) * Math.cos(rad(to.la)) * Math.sin(rad(to.lo - from.lo) / 2) ** 2;
  return Math.round(12742000 * Math.asin(Math.min(1, Math.sqrt(h))));
};
