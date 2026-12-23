# Social login (Google + Facebook)

This project uses **MongoDB** (existing `customers` collection), not DynamoDB. Social identities are stored in `customer_social_accounts`.

Existing email/password login, OTP registration, `/api/auth/refresh`, `/api/auth/logout`, and `/api/auth/me` are unchanged.

## Architecture

1. Website button → `GET /api/auth/google` or `GET /api/auth/facebook`
2. Backend creates PKCE verifier, nonce, CSRF `state` (Mongo TTL 10 min)
3. Customer authenticates at the provider
4. Callback validates `state`, exchanges the code, verifies the provider identity **on the server**
5. Backend issues a one-time ticket (2 min) and redirects to `/{locale}/auth/callback`
6. Website exchanges the ticket for the existing JWT access + refresh tokens

Accounts are **never** auto-merged by matching email. If the email already belongs to a password account, the customer must log in and link from Profile.

## Environment

```
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_CALLBACK_URL=http://localhost:5004/api/auth/google/callback

FACEBOOK_APP_ID=
FACEBOOK_APP_SECRET=
FACEBOOK_CALLBACK_URL=http://localhost:5004/api/auth/facebook/callback

JWT_ACCESS_SECRET=
JWT_REFRESH_SECRET=
FRONTEND_URL=http://localhost:5104
```

Production callbacks must be HTTPS and match the provider console exactly.

## Google Cloud setup

1. Create an OAuth 2.0 Web client.
2. Authorized JavaScript origins: `http://localhost:5104`, `https://uttarsiri.com`
3. Authorized redirect URIs: the `GOOGLE_CALLBACK_URL` value
4. Enable OpenID, email, profile scopes

## Facebook setup

1. Create a Facebook app → Facebook Login
2. Valid OAuth Redirect URIs: the `FACEBOOK_CALLBACK_URL` value
3. Request `email` and `public_profile` (and `openid` when available)
4. App must be Live (or the tester account used) to complete real logins

## API examples

Start Google (browser):

`GET /api/auth/google?locale=en&next=/en/account`

Exchange ticket:

```
POST /api/auth/social/exchange
{ "ticket": "..." }
```

Success matches existing login:

```
{ "success": true, "message": "Login successful", "data": { "user": {}, "accessToken": "...", "refreshToken": "..." } }
```

Link while signed in:

```
POST /api/auth/social/google/link
Authorization: Bearer <access>
{ "locale": "en" }
→ { "data": { "url": "https://accounts.google.com/..." } }
```

Aliases kept for compatibility with the requested contract:

- `GET /api/auth/profile` → same as `/api/auth/me`
- `POST /api/auth/refresh-token` → same as `/api/auth/refresh`
- `POST /api/auth/facebook` starts login or accepts `{ code, state }`

## Local test checklist

1. New Google customer
2. Returning Google customer
3. Facebook login
4. Cancel at provider (`social_error=cancelled`)
5. Tampered/invalid ID token
6. Expired access token → existing refresh flow
7. Same Google account twice (no duplicate customer)
8. Logged-in customer links the other provider
9. Refresh token rotation (`POST /api/auth/refresh`)
10. Logout clears refresh token
11. Blocked customer is rejected
12. Link conflict when the social ID belongs to someone else

Without `GOOGLE_*` / `FACEBOOK_*` secrets, start endpoints return a configuration error. Dummy OAuth is not used.
