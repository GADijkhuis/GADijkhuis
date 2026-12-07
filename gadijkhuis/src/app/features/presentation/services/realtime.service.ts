import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import type { PubSubClient, RealtimeChannel } from '@ably/pubsub-device';

type ConnectionStatus = 'connecting' | 'connected' | 'reconnecting' | 'offline';

export const stateChannel = (id: string): string => `pres:${id}:state`; // presenter -> everyone
export const inChannel = (id: string): string => `pres:${id}:in`; // phones -> presenter

/** From the token endpoints: 401 = wrong authenticator code, 503 = server env vars not set. */
export class TokenError extends Error {
  constructor(readonly status: number) {
    super(`token request failed (${status})`);
  }
}

/** Asks our own server (never Ably directly) for a short-lived Ably token. The API keys stay server-side. */
export async function fetchToken(endpoint: string, body: object): Promise<{ token: string; expiresAt?: number }> {
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new TokenError(response.status);
  return response.json();
}

/**
 * Browser-only wrapper around the Ably device SDK, provided per page so the connection lives and
 * dies with the route. Ably is imported lazily: it never reaches the home page bundle or SSR.
 * Accounts on MAU pricing need every device to carry a clientId; the server puts it in the token.
 */
@Injectable()
export class RealtimeService {
  readonly status = signal<ConnectionStatus>('connecting');
  private client: PubSubClient | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.close());
  }

  async connect(getToken: () => Promise<string>): Promise<void> {
    if (this.client) return;
    // Fetch the first token up front so a wrong code or missing server config fails right here,
    // instead of as an endless reconnect loop inside the SDK.
    let first: string | null = await getToken();
    const { createClient } = await import('@ably/pubsub-device');
    const client = createClient({
      // The SDK calls this again by itself before the token expires.
      authCallback: (_params, callback) => {
        const token = first ? Promise.resolve(first) : getToken();
        first = null;
        token.then(
          (value) => callback(null, value),
          (error) => callback(String(error), null),
        );
      },
      echoMessages: false,
      closeOnUnload: true,
    });
    this.client = client;

    const apply = (state: string) => {
      if (state === 'connected') this.status.set('connected');
      else if (state === 'disconnected' || state === 'connecting') this.status.set(this.status() === 'connected' ? 'reconnecting' : 'connecting');
      else if (state === 'suspended' || state === 'failed' || state === 'closed') this.status.set('offline');
    };
    client.connection.on((change) => apply(change.current));
    apply(client.connection.state);
  }

  /** `rewind` makes a newly attached channel replay its last message (phones use it to catch up). */
  channel(name: string, rewind = false): RealtimeChannel {
    if (!this.client) throw new Error('Not connected yet');
    return this.client.channels.get(name, rewind ? { params: { rewind: '1' } } : undefined);
  }

  onConnected(callback: () => void): void {
    this.client?.connection.on('connected', callback);
  }

  close(): void {
    this.client?.close();
    this.client = null;
  }
}
