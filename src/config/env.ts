/**
 * Where the Sales Pulse 365 server lives: the live server. Every build — on a phone in testing and the
 * Play Store / App Store build — talks to it.
 */
export const API_HOST = 'https://salespulse365.mytrustlab.co.in';
// LOCAL (this Mac on Wi-Fi), for testing against the local server only:
// export const API_HOST = 'http://192.168.29.207:8010';

/** Every mobile endpoint sits under this path. */
export const API_BASE_URL = `${API_HOST}/api/mobile/v1`;

/** Give up on a request after this long and tell the person. */
export const API_TIMEOUT_MS = 15000;
