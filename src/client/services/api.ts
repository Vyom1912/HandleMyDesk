import { AppEvent } from '../../types';

export const STORAGE_TOKEN_KEY = 'handlemydesk_token';

/*
 * The session lives in sessionStorage, which belongs to a single browser tab. Every tab (and
 * every device) signs in on its own, so two people can work side by side in one browser
 * without one sign-in replacing the other. It still survives reloading the tab.
 */
try {
  // Sessions used to be shared by all tabs through localStorage; drop that old copy
  localStorage.removeItem(STORAGE_TOKEN_KEY);
} catch {
  // Storage unavailable
}

export function getStoredToken(): string | null {
  try {
    return sessionStorage.getItem(STORAGE_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) sessionStorage.setItem(STORAGE_TOKEN_KEY, token);
    else sessionStorage.removeItem(STORAGE_TOKEN_KEY);
  } catch {
    // Storage unavailable (private mode): the session just won't survive a reload
  }
}

/** What the sign-in token says (not verified here; the server checks it on every call). */
export function tokenClaims(token = getStoredToken()): { kind?: string; cid?: string; sup?: string } {
  try {
    const part = token?.split('.')[1];
    if (!part) return {};
    return JSON.parse(atob(part.replace(/-/g, '+').replace(/_/g, '/')));
  } catch {
    return {};
  }
}

export const isOwnerSession = () => tokenClaims().kind === 'owner';

// While the HandleMyDesk owner works inside an office, their owner sign-in waits here
const OWNER_TOKEN_KEY = 'handlemydesk_owner_token';

/** Owner console → inside an office as support. */
export function enterOfficeAsSupport(officeToken: string) {
  const owner = getStoredToken();
  try {
    if (owner) sessionStorage.setItem(OWNER_TOKEN_KEY, owner);
  } catch {
    // Storage unavailable: the owner signs in again afterwards
  }
  setStoredToken(officeToken);
  window.location.assign('/');
}

/** Inside an office as support → back to the owner console. */
export function returnToOwnerConsole() {
  let owner: string | null = null;
  try {
    owner = sessionStorage.getItem(OWNER_TOKEN_KEY);
    sessionStorage.removeItem(OWNER_TOKEN_KEY);
  } catch {
    // Storage unavailable
  }
  setStoredToken(owner);
  window.location.assign('/');
}

// Fired when the server rejects our token, so the app can return to the sign-in screen
export const UNAUTHORIZED_EVENT = 'handlemydesk-unauthorized';

// Connection state events for slow/waking-up Render servers ('slow' | 'offline' | 'ok')
export const NET_STATE_EVENT = 'handlemydesk:net';
let lastNetState: 'slow' | 'offline' | 'ok' = 'ok';
function emitNetState(state: 'slow' | 'offline' | 'ok') {
  if (state === lastNetState) return;
  lastNetState = state;
  window.dispatchEvent(new CustomEvent(NET_STATE_EVENT, { detail: { state } }));
}
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

function authHeaders(init?: HeadersInit): Headers {
  const headers = new Headers(init || {});
  const token = getStoredToken();
  if (token) headers.set('Authorization', `Bearer ${token}`);
  return headers;
}

async function errorFrom(response: Response): Promise<Error> {
  if (response.status === 401 && getStoredToken()) {
    window.dispatchEvent(new CustomEvent(UNAUTHORIZED_EVENT));
  }
  let message = response.statusText || 'An error occurred';
  let data: any = null;
  try {
    data = await response.json();
    message = data.error || message;
  } catch {
    // Non-JSON error body
  }
  // The full reply stays available for errors that carry more than a message (e.g. CHOOSE_OFFICE)
  return Object.assign(new Error(message), { status: response.status, data });
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const headers = authHeaders(options.headers);
  // FormData sets its own multipart boundary
  if (!(options.body instanceof FormData)) headers.set('Content-Type', 'application/json');

  const isRead = !options.method || options.method === 'GET';
  const slowTimer = setTimeout(() => emitNetState('slow'), 4000);
  let response: Response;
  try {
    // Reads are retried with backoff (e.g. Render cold start); writes are never sent twice.
    for (let attempt = 0; ; attempt += 1) {
      try {
        response = await fetch(endpoint, { ...options, headers });
        break;
      } catch {
        if (!isRead || attempt >= 2) {
          emitNetState('offline');
          throw new Error('Cannot reach the server. Check your connection and try again.');
        }
        emitNetState('slow');
        await wait(3000 * (attempt + 1));
      }
    }
    emitNetState('ok');
  } finally {
    clearTimeout(slowTimer);
  }

  // Sliding token renewal: keep active sessions fresh without re-login
  const renewed = response.headers.get('X-Auth-Token');
  if (renewed && getStoredToken()) setStoredToken(renewed);

  if (!response.ok) throw await errorFrom(response);
  return response.json();
}

export const api = {
  get: <T>(url: string) => request<T>(url, { method: 'GET' }),
  post: <T>(url: string, body?: unknown) =>
    request<T>(url, { method: 'POST', body: body ? JSON.stringify(body) : undefined }),
  put: <T>(url: string, body?: unknown) =>
    request<T>(url, { method: 'PUT', body: body ? JSON.stringify(body) : undefined }),
  delete: <T>(url: string) => request<T>(url, { method: 'DELETE' }),
  upload: <T>(url: string, form: FormData) => request<T>(url, { method: 'POST', body: form }),

  // Downloads need the auth header, so fetch the file and hand the browser a blob URL
  download: async (url: string, fallbackName: string) => {
    const response = await fetch(url, { headers: authHeaders() });
    if (!response.ok) throw await errorFrom(response);
    const renewed = response.headers.get('X-Auth-Token');
    if (renewed && getStoredToken()) setStoredToken(renewed);
    const disposition = response.headers.get('Content-Disposition') || '';
    const match = /filename="?([^"]+)"?/.exec(disposition);
    const blobUrl = URL.createObjectURL(await response.blob());
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = match ? match[1] : fallbackName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(blobUrl), 1500);
  },
};

/**
 * Subscribes to the server's live event stream. Uses fetch rather than EventSource so the
 * token travels in a header instead of the URL. Reconnects with backoff; returns a stop function.
 */
export type ConnectionStatus = 'connected' | 'reconnecting';

export function openEventStream(onEvent: (event: AppEvent) => void, onStatus?: (status: ConnectionStatus) => void): () => void {
  let stopped = false;
  let controller: AbortController | null = null;
  let retryDelay = 1000;

  const connect = async () => {
    while (!stopped) {
      controller = new AbortController();
      // The server sends a keep-alive every 15 s. Silence for 40 s means the connection is dead
      // even if it still looks open (proxies, sleeping laptops, changed Wi-Fi), so start over.
      let lastData = Date.now();
      const current = controller;
      const watchdog = setInterval(() => {
        if (Date.now() - lastData > 40000) current.abort();
      }, 5000);
      try {
        const response = await fetch('/api/events', { headers: authHeaders(), signal: controller.signal });
        if (response.status === 401) {
          window.dispatchEvent(new CustomEvent(UNAUTHORIZED_EVENT));
          return;
        }
        if (!response.ok || !response.body) throw new Error('stream unavailable');
        retryDelay = 1000;
        onStatus?.('connected');

        const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
        let buffer = '';
        while (!stopped) {
          const { value, done } = await reader.read();
          lastData = Date.now();
          if (done) break;
          buffer += value;
          let sep: number;
          while ((sep = buffer.indexOf('\n\n')) !== -1) {
            const frame = buffer.slice(0, sep);
            buffer = buffer.slice(sep + 2);
            const data = frame
              .split('\n')
              .filter((line) => line.startsWith('data: '))
              .map((line) => line.slice(6))
              .join('\n');
            if (data) {
              try {
                onEvent(JSON.parse(data));
              } catch {
                // Ignore malformed frames
              }
            }
          }
        }
      } catch {
        // Network drop or abort; fall through to retry
      }
      clearInterval(watchdog);
      if (stopped) return;
      onStatus?.('reconnecting');
      await new Promise((r) => setTimeout(r, retryDelay));
      retryDelay = Math.min(retryDelay * 2, 30000);
    }
  };

  connect();
  return () => {
    stopped = true;
    controller?.abort();
  };
}
