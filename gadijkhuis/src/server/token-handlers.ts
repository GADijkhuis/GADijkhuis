import { signAblyJwt } from './ably-jwt';
import { verifyTotp } from './totp';

/**
 * Hands out short-lived Ably tokens, so the Ably API keys never reach the browser.
 *  - audience: open to everyone; the token can only read slide state and publish votes
 *  - presenter: needs a valid authenticator (TOTP) code; the token can publish slide state
 * Each key's own Ably capabilities are a second line of defence (a token can't exceed its key).
 */

export interface HandlerResult {
  status: number;
  body: unknown;
}
type Env = Record<string, string | undefined>;

const AUDIENCE_CAPABILITY = { 'pres:*:state': ['subscribe'], 'pres:*:in': ['publish'] };
const PRESENTER_CAPABILITY = { 'pres:*:state': ['publish'], 'pres:*:in': ['subscribe'] };
const AUDIENCE_TTL_SECONDS = 2 * 60 * 60;
const PRESENTER_TTL_SECONDS = 4 * 60 * 60;

const notConfigured: HandlerResult = { status: 503, body: { error: 'not-configured' } };

export function audienceToken(body: unknown, env: Env): HandlerResult {
  const key = env['ABLY_AUDIENCE_KEY'];
  if (!key) return notConfigured;
  const clientId = (body as { clientId?: unknown } | null)?.clientId;
  // 'presenter' is the presenter's own identity; a phone must never be able to claim it.
  if (typeof clientId !== 'string' || !/^[A-Za-z0-9-]{8,64}$/.test(clientId) || clientId === 'presenter') {
    return { status: 400, body: { error: 'invalid-client-id' } };
  }
  return { status: 200, body: { token: signAblyJwt(key, AUDIENCE_CAPABILITY, clientId, AUDIENCE_TTL_SECONDS) } };
}

export function presenterToken(body: unknown, env: Env): HandlerResult {
  const key = env['ABLY_PRESENTER_KEY'];
  const secret = env['PRESENTER_TOTP_SECRET'];
  if (!key || !secret) return notConfigured;
  const code = (body as { code?: unknown } | null)?.code;
  if (typeof code !== 'string' || !verifyTotp(secret, code)) {
    return { status: 401, body: { error: 'invalid-code' } };
  }
  const token = signAblyJwt(key, PRESENTER_CAPABILITY, 'presenter', PRESENTER_TTL_SECONDS);
  return { status: 200, body: { token, expiresAt: Date.now() + PRESENTER_TTL_SECONDS * 1000 } };
}

/** Web-standard adapter, used by the Vercel Functions in /api. */
export async function respond(request: Request, handler: (body: unknown, env: Env) => HandlerResult): Promise<Response> {
  if (request.method !== 'POST') return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'POST' } });
  let body: unknown = null;
  try {
    body = await request.json();
  } catch {
    // an empty or malformed body is handled by the handler as invalid input
  }
  const result = handler(body, process.env);
  return Response.json(result.body, { status: result.status, headers: { 'Cache-Control': 'no-store' } });
}
