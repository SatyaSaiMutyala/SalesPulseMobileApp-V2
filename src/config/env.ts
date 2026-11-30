import {Platform} from 'react-native';

/**
 * Where the Sales Pulse 365 server lives.
 *
 * SERVER picks it:
 *   'uat'    the UAT server on the internet (works on any phone, any network)
 *   'local'  the server running on this Mac (`php artisan serve --host=0.0.0.0`), for trying
 *            backend changes before they are deployed
 */
const SERVER = 'uat' as 'uat' | 'local';

const UAT_HOST = 'https://salespulse365.mytrustlab.co.in';

/*
 * Only for SERVER = 'local':
 *  - a real phone needs this Mac's Wi-Fi address. It changes when the network changes:
 *    check with `ipconfig getifaddr en0`.
 *  - the Android emulator reaches the Mac at 10.0.2.2, the iOS simulator at localhost.
 */
const MAC_ON_WIFI = 'http://192.168.29.127:8000';
/** true = testing on a real phone; false = emulator / simulator. */
const REAL_DEVICE = true;

const LOCAL_HOST = REAL_DEVICE
  ? MAC_ON_WIFI
  : Platform.select({
      android: 'http://10.0.2.2:8000',
      default: 'http://localhost:8000',
    });

/** A release build never talks to a developer's Mac. Change this to the live server before a store build. */
const RELEASE_HOST = UAT_HOST;

export const API_HOST = __DEV__ ? (SERVER === 'local' ? LOCAL_HOST : UAT_HOST) : RELEASE_HOST;

/** Every mobile endpoint sits under this path. */
export const API_BASE_URL = `${API_HOST}/api/mobile/v1`;

/** Give up on a request after this long and tell the person. */
export const API_TIMEOUT_MS = 15000;
