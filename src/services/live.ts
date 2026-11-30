import {API_BASE_URL} from '../config/env';

/** Where to connect, from GET /broadcasts/live. */
export type LiveTarget = {key: string; host: string; port: number; tls: boolean; channel: string};

export type LiveOptions = {
  target: LiveTarget;
  /** The sign-in token, read each time it is needed. */
  token: () => string | null;
  /** An event arrived on my channel: its name and its data. */
  onEvent: (event: string, data: any) => void;
  /** True once my channel is joined; false whenever the line drops. */
  onState: (connected: boolean) => void;
};

/** Waits between tries to reconnect, in ms. The last one repeats. */
const RETRY_MS = [1000, 2000, 5000, 10000, 30000];
/** With nothing heard for this long, ask the server if it is still there. */
const QUIET_MS = 30000;
/** No answer to that within this long: the line is dead, start again. */
const PONG_MS = 10000;

/**
 * The app's open line to the server, for things that must show at once (chat messages,
 * ticks, "typing"). It speaks the Pusher protocol to Laravel Reverb over the phone's own
 * WebSocket, so nothing native is added to the build.
 *
 *     const stop = openLive({target, token, onEvent, onState});
 *     ...
 *     stop();
 *
 * It joins one private channel (the server checks it is this person's), answers the server's
 * pings, and reconnects by itself when the network comes back.
 */
export function openLive({target, token, onEvent, onState}: LiveOptions): () => void {
  let socket: WebSocket | null = null;
  let stopped = false;
  let tries = 0;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;
  let quietTimer: ReturnType<typeof setTimeout> | null = null;
  let pongTimer: ReturnType<typeof setTimeout> | null = null;
  const channel = `private-${target.channel}`;

  const clear = () => {
    [retryTimer, quietTimer, pongTimer].forEach(t => t && clearTimeout(t));
    retryTimer = quietTimer = pongTimer = null;
  };

  const drop = () => {
    clear();
    onState(false);
    if (socket) {
      const old = socket;
      socket = null;
      old.onopen = old.onmessage = old.onerror = old.onclose = null;
      try {
        old.close();
      } catch {
        // Already closed.
      }
    }
  };

  const retry = () => {
    drop();
    if (stopped) {
      return;
    }
    const wait = RETRY_MS[Math.min(tries, RETRY_MS.length - 1)];
    tries += 1;
    retryTimer = setTimeout(connect, wait);
  };

  const send = (event: string, data: object) => {
    try {
      socket?.send(JSON.stringify({event, data}));
    } catch {
      retry();
    }
  };

  /** Any word from the server proves the line is alive; after a quiet spell, check. */
  const heard = () => {
    if (quietTimer) {
      clearTimeout(quietTimer);
    }
    if (pongTimer) {
      clearTimeout(pongTimer);
      pongTimer = null;
    }
    quietTimer = setTimeout(() => {
      send('pusher:ping', {});
      pongTimer = setTimeout(retry, PONG_MS);
    }, QUIET_MS);
  };

  const join = async (socketId: string) => {
    const mine = socket;
    try {
      const response = await fetch(`${API_BASE_URL}/broadcasting/auth`, {
        method: 'POST',
        headers: {Accept: 'application/json', 'Content-Type': 'application/json', Authorization: `Bearer ${token() || ''}`},
        body: JSON.stringify({socket_id: socketId, channel_name: channel}),
      });
      if (!response.ok) {
        throw new Error('refused');
      }
      const answer = await response.json();
      if (socket === mine && !stopped) {
        send('pusher:subscribe', {channel, auth: answer.auth});
      }
    } catch {
      if (socket === mine) {
        retry();
      }
    }
  };

  function connect() {
    if (stopped) {
      return;
    }
    const url = `${target.tls ? 'wss' : 'ws'}://${target.host}:${target.port}/app/${target.key}?protocol=7&client=js&version=8.4.0&flash=false`;
    try {
      socket = new WebSocket(url);
    } catch {
      return retry();
    }
    socket.onmessage = message => {
      heard();
      let frame: any;
      try {
        frame = JSON.parse(String(message.data));
      } catch {
        return;
      }
      const data = typeof frame.data === 'string' && frame.data ? safeParse(frame.data) : frame.data;
      switch (frame.event) {
        case 'pusher:connection_established':
          join(data?.socket_id);
          break;
        case 'pusher_internal:subscription_succeeded':
          tries = 0;
          onState(true);
          break;
        case 'pusher:ping':
          send('pusher:pong', {});
          break;
        case 'pusher:pong':
          break;
        case 'pusher:error':
          // 4000-4099: do not come back the same way; anything else, try again.
          if (!(data?.code >= 4000 && data?.code < 4100)) {
            retry();
          }
          break;
        default:
          if (frame.channel === channel) {
            onEvent(frame.event, data);
          }
      }
    };
    socket.onerror = retry;
    socket.onclose = retry;
  }

  connect();

  return () => {
    stopped = true;
    drop();
  };
}

const safeParse = (text: string) => {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
};
