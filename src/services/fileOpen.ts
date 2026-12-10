import {Linking, Platform, TurboModuleRegistry} from 'react-native';

/**
 * Downloads a file into the app and opens it there (react-native-blob-util).
 *
 * The library is native: it exists only in an app built after it was added. Before it is loaded,
 * the phone is asked whether it has the native module (as services/push.ts does for Firebase). In
 * an older build, and under Jest, it does not: the file then opens in the browser, as it did before.
 */
let blobModule: any | null | undefined;

const blobUtil = (): any | null => {
  if (blobModule === undefined) {
    blobModule = null;
    try {
      // `get` answers null for a missing module; it never throws and never reports an error.
      if (TurboModuleRegistry.get('ReactNativeBlobUtil') != null) {
        blobModule = require('react-native-blob-util').default;
      }
    } catch {
      blobModule = null;
    }
  }
  return blobModule;
};

/** Why a download did not open, in words for the person. */
export class DownloadError extends Error {}

/**
 * Downloads `url` (a signed link) to the app's own cache folder as `fileName`, and opens it:
 *   iOS      Quick Look, inside the app: "Done" comes back, Share saves it to Files or sends it on.
 *   Android  the phone's PDF viewer (or a choice of them); its Share / Save works from there.
 * The app's own folder needs no storage permission. Returns 'browser' when it opened in the
 * browser instead (an older build, or an Android phone with no app that opens the file).
 */
export async function downloadAndOpen(url: string, fileName: string, mime = 'application/pdf'): Promise<'opened' | 'browser'> {
  const blob = blobUtil();
  if (!blob) {
    await Linking.openURL(url);
    return 'browser';
  }
  const name = fileName.replace(/[\\/:*?"<>|]+/g, '-').trim() || 'download.pdf';
  const path = `${blob.fs.dirs.CacheDir}/${name}`;
  await blob.fs.unlink(path).catch(() => {});

  let status = 0;
  try {
    const response = await blob.config({path, timeout: 120000}).fetch('GET', url);
    status = response.info().status;
  } catch {
    throw new DownloadError('Could not download the file. Check the network and try again.');
  }
  if (status < 200 || status >= 300) {
    await blob.fs.unlink(path).catch(() => {});
    throw new DownloadError(
      status === 403 ? 'The download link has run out. Tap Download again.' : 'Could not download the file. Try again.',
    );
  }

  if (Platform.OS === 'ios') {
    await blob.ios.previewDocument(path);
    return 'opened';
  }
  try {
    await blob.android.actionViewIntent(path, mime, 'Open with');
    return 'opened';
  } catch {
    // No app on this phone opens the file: the browser downloads it instead.
    await Linking.openURL(url);
    return 'browser';
  }
}
