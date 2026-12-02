# Google sign-in prototype setup

The web prototype uses **Google Identity Services directly**. It does not use Supabase. The Google Web client ID is public; no client secret belongs in this application. The prototype does not create a business workspace, upload demo data, provide backup or enable paid features.

## Configure Google Cloud Console

1. Configure the Google OAuth consent screen. If the app is in testing mode, add the Google accounts that will test it.
2. Create an OAuth client of type **Web application**.
3. Add the exact application origin under **Authorized JavaScript origins**, for example `http://localhost:3000` for local development. For the Arena preview, use its actual HTTPS origin without a trailing path. Preview hostnames can change, and each origin must be authorized. The Google Identity Services button delivers its credential to a JavaScript callback; this prototype does not use a redirect URI.
4. Copy `.env.example` to `.env.local` and set `VITE_GOOGLE_WEB_CLIENT_ID` to the public client ID. Restart Vite. Never put a Google client secret, access token, password, or other private credential in a Vite variable or chat.
5. Open the Google account panel from onboarding or More, and sign in online. Verify that demo data remains unchanged. Google services must be reachable from the browser.

## Security and limitations

- This is an **unconfigured web prototype**, not a production login. The Google button is loaded only when this panel opens and the client ID is configured. Android native sign-in is not implemented or tested.
- A fresh nonce is sent with the Google Identity Services request. The prototype checks the returned ID token's signature using Google's public keys, issuer, audience, expiration and nonce before displaying an in-memory identity. Real Google end-to-end testing still requires an authorized client and reachable Google services.
- The token is not persisted and the displayed identity is lost on refresh, expiry or sign-out. There is no secure offline session or authenticated business workspace. Clearing the identity does not revoke the user's Google account permissions.
- Browser-side verification is **not** a security boundary for a server or authorization. Any future backend must independently verify Google ID tokens and establish an appropriate secure session before protecting business data. Native session storage, encryption and security review are also still required.
- The Google client ID does not provide a database, sync, or account recovery. A suitable future backend remains to be chosen, independently of Google's identity service.
