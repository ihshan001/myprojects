import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose';

const googleKeys = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'), { timeoutDuration: 10_000 });
export type GoogleIdentity = { subject: string; expiresAt: number };
/** Prototype verification in the browser. A future backend must verify independently. */
export async function verifyGoogleCredential(token: string, clientId: string, nonce: string, key: JWTVerifyGetKey | CryptoKey = googleKeys): Promise<GoogleIdentity> {
  if (!token || !clientId || !nonce) throw new Error('Missing credential details.');
  const options = { issuer: ['https://accounts.google.com', 'accounts.google.com'], audience: clientId, algorithms: ['RS256'], requiredClaims: ['iss', 'aud', 'exp', 'iat', 'sub', 'nonce'] };
  const result = typeof key === 'function' ? await jwtVerify(token, key, options) : await jwtVerify(token, key, options);
  const { payload } = result;
  if (payload.nonce !== nonce || !payload.sub || typeof payload.exp !== 'number') throw new Error('Credential verification failed.');
  if (Array.isArray(payload.aud) && payload.aud.length > 1 && payload.azp !== clientId) throw new Error('Credential verification failed.');
  return { subject: payload.sub, expiresAt: payload.exp * 1000 };
}
