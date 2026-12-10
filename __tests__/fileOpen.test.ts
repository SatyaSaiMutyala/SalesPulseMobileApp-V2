/** services/fileOpen: the DOS PDF is downloaded into the app and opened there; the browser only as a fallback. */
import {Linking, Platform, TurboModuleRegistry} from 'react-native';

const mockBlob = {
  fs: {dirs: {CacheDir: '/cache'}, unlink: jest.fn(async () => {})},
  config: jest.fn(),
  ios: {previewDocument: jest.fn(async () => {})},
  android: {actionViewIntent: jest.fn(async () => {})},
};
jest.mock('react-native-blob-util', () => ({__esModule: true, default: mockBlob}));

const realOS = Platform.OS;
let status = 200;

/** A fresh copy of the service: it remembers whether the native library is there. */
const service = (native: boolean) => {
  jest.spyOn(TurboModuleRegistry, 'get').mockImplementation((name: string) => (native && name === 'ReactNativeBlobUtil' ? ({} as any) : null));
  let loaded: any;
  jest.isolateModules(() => {
    loaded = require('../src/services/fileOpen');
  });
  return loaded;
};

beforeEach(() => {
  status = 200;
  jest.clearAllMocks();
  mockBlob.config.mockImplementation(() => ({fetch: jest.fn(async () => ({info: () => ({status})}))}));
  jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
});
afterEach(() => {
  (Platform as any).OS = realOS;
  jest.restoreAllMocks();
});

test('iPhone: the PDF comes into the app and opens in Quick Look', async () => {
  (Platform as any).OS = 'ios';
  const {downloadAndOpen} = service(true);
  expect(await downloadAndOpen('https://x.test/dos.pdf?sig=1', 'DOS - Anantapur Lab - 2026-12-09.pdf')).toBe('opened');
  expect(mockBlob.config).toHaveBeenCalledWith({path: '/cache/DOS - Anantapur Lab - 2026-12-09.pdf', timeout: 120000});
  expect(mockBlob.ios.previewDocument).toHaveBeenCalledWith('/cache/DOS - Anantapur Lab - 2026-12-09.pdf');
  expect(Linking.openURL).not.toHaveBeenCalled();
});

test('Android: the PDF opens in the phone\'s viewer; with no viewer, the browser downloads it', async () => {
  (Platform as any).OS = 'android';
  const {downloadAndOpen} = service(true);
  expect(await downloadAndOpen('https://x.test/dos.pdf', 'DOS.pdf')).toBe('opened');
  expect(mockBlob.android.actionViewIntent).toHaveBeenCalledWith('/cache/DOS.pdf', 'application/pdf', 'Open with');

  mockBlob.android.actionViewIntent.mockRejectedValueOnce(new Error('No app'));
  expect(await downloadAndOpen('https://x.test/dos.pdf', 'DOS.pdf')).toBe('browser');
  expect(Linking.openURL).toHaveBeenCalledWith('https://x.test/dos.pdf');
});

test('a link that has run out says so, and nothing opens', async () => {
  const {downloadAndOpen, DownloadError} = service(true);
  status = 403;
  await expect(downloadAndOpen('https://x.test/dos.pdf', 'DOS.pdf')).rejects.toEqual(
    new DownloadError('The download link has run out. Tap Download again.'),
  );
  expect(mockBlob.ios.previewDocument).not.toHaveBeenCalled();
  expect(mockBlob.fs.unlink).toHaveBeenCalledWith('/cache/DOS.pdf');
});

test('an app built before the library opens the link in the browser, as before', async () => {
  const {downloadAndOpen} = service(false);
  expect(await downloadAndOpen('https://x.test/dos.pdf', 'DOS.pdf')).toBe('browser');
  expect(Linking.openURL).toHaveBeenCalledWith('https://x.test/dos.pdf');
  expect(mockBlob.config).not.toHaveBeenCalled();
});
