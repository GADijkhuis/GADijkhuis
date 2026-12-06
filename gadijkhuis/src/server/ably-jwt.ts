import { createHmac } from 'node:crypto';

const base64url = (value: unknown): string => Buffer.from(JSON.stringify(value)).toString('base64url');

/**
 * Signs an Ably JWT (HS256) with an Ably API key, so no Ably SDK is needed on the server.
 * An Ably key looks like `appId.keyId:secret`: the part before the colon is the JWT `kid`,
 * the part after it is the HMAC secret. The token can never exceed the key's own capabilities.
 */
export function signAblyJwt(
  apiKey: string,
  capability: Record<string, string[]>,
  clientId: string,
  ttlSeconds: number,
  nowSeconds = Math.floor(Date.now() / 1000),
): string {
  const separator = apiKey.indexOf(':');
  if (separator < 1) throw new Error('Invalid Ably key format');
  const kid = apiKey.slice(0, separator);
  const secret = apiKey.slice(separator + 1);

  const header = base64url({ typ: 'JWT', alg: 'HS256', kid });
  const claims = base64url({
    iat: nowSeconds,
    exp: nowSeconds + ttlSeconds,
    'x-ably-capability': JSON.stringify(capability),
    'x-ably-clientId': clientId,
  });
  const signature = createHmac('sha256', secret).update(`${header}.${claims}`).digest('base64url');
  return `${header}.${claims}.${signature}`;
}
