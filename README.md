# Trimmer

Authentication backend and Next.js frontend for Trimmer. The Express API is in
`backend/`; the frontend is in `frontend/`.
Local accounts use bcrypt password hashes; passwords must be at least 8
characters and include a letter, a number, and a special character.

## Requirements and setup

- Node.js 20+
- MongoDB
- A Google OAuth web client ID and secret to enable Google sign-in

1. Install backend dependencies with `npm install --prefix backend`.
2. Copy `backend/.env.example` to `backend/.env`. Set Google client credentials to enable
   Google login. Keep the three signing
   secrets independent, random, and at least 32 characters long.
3. Install frontend dependencies from `frontend` using `npm install`.
4. Start MongoDB, then run `npm run dev --prefix backend` in the repository root.
5. In a second terminal, run `npm run dev` from `frontend`.
6. The API runs at `http://localhost:3000`; the frontend runs at
   `http://localhost:3001`.

Configure an OAuth **Web application** client in Google Cloud Console and add the exact value of
`GOOGLE_REDIRECT_URI` (by default
`http://localhost:3000/auth/google/callback`) under **Authorized redirect
URIs**. Put both the client ID and client secret in `backend/.env`. Then open
`http://localhost:3001` and use **Continue with Google**. After Google consent, the backend returns to the frontend and creates a session
using a short-lived, single-use exchange code.
Google sign-in is disabled if either credential is blank. `FRONTEND_URL`
controls the backend callback redirect. The Next.js server calls the backend
using `AUTH_API_URL`; its local default is in `backend/.env.example`.
`CORS_ORIGIN` can be left empty because authentication requests are made
server-to-server by Next.js.

## Frontend

The authentication UI lives in `frontend/` and follows the Trimmer sign-in
design from [dua703/trimmer](https://github.com/dua703/trimmer). Its original
NextAuth/Prisma SQLite persistence is not used; the UI now calls this Express
API, so there is one account store and one session authority. The unused
face-scan/product-preview UI is not included in this authentication module.
The login, Google callback, registration, recovery-key reset, profile editor,
avatar management, and logout screens are wired to the API. The frontend and API use separate
local ports so they can run together without conflicts.

## Endpoints

| Method | Path | Description |
| --- | --- | --- |
| POST | `/auth/register` | Create an account and return a bearer token and five recovery keys |
| POST | `/auth/login` | Sign in with `identifier` (email or username) and password; returns a bearer JWT |
| POST | `/auth/google` | Verify a Google `idToken`; returns a bearer JWT |
| GET | `/auth/google/start` | Start backend-only Google OAuth in a browser |
| GET | `/auth/google/callback` | Google OAuth callback; redirects to the frontend with a short-lived handoff code |
| POST | `/auth/google/exchange` | Exchange the one-time Google handoff code for a bearer JWT |
| POST | `/auth/forgot-password` | Change a password using account `identifier`, one recovery key, and matching new password fields |
| GET | `/auth/me` | Return the authenticated account |
| POST | `/auth/logout` | Revoke the current bearer-token session |
| GET | `/profile` | Get personal, grooming, and preference information |
| PATCH | `/profile` | Update personal, grooming, and preference information |
| GET | `/profile/picture` | Get the authenticated user's private profile picture |
| POST | `/profile/picture` | Upload a JPEG, PNG, or WebP profile picture (maximum 5 MB) |
| DELETE | `/profile/picture` | Remove the current user's profile picture |
| GET | `/profile/assessments` | List the signed-in user's assessment history |
| POST | `/profile/assessments` | Save a skin, hair, grooming, or general assessment |
| DELETE | `/profile/assessments/:assessmentId` | Delete one of the signed-in user's assessment records |
| GET | `/health` | Health check |

Assessment data is user-scoped and supports scores, structured results, summaries,
and recommended routines. This module stores and displays assessment records;
it does not include an AI assessment engine. Profile pictures are stored locally
under `backend/uploads/avatars/`, excluded from version control, and served only through
an authenticated API endpoint (or the frontend's same-origin image proxy).

Registration accepts `firstName`, optional `middleName`, `lastName`, `username`,
`email`, `password`, `confirmPassword`, and `dateOfBirth` (`YYYY-MM-DD`).
Usernames are case-insensitively unique and support letters, numbers, `_`, and
`.`. Google-only accounts may not have a date of birth because Google does not
provide it to this sign-in flow.

Registration returns five randomly generated recovery keys once. Save or copy
them immediately; the server stores keyed digests, never the raw keys. Google
sign-up also returns recovery keys once. Any one key can be reused to reset
that account's password. A successful reset revokes all active sessions.
Email-based two-factor verification has been removed; account access uses the
password or Google sign-in directly.

Access tokens are signed with HS256, expire after 15 minutes, and are checked
against server-side sessions on each authenticated request. Logout revokes the
current session immediately. There is no browser cookie or refresh-token flow.
The frontend stores the access token in an HttpOnly, SameSite=Lax cookie and
does not expose it to client-side JavaScript. The dashboard reads its profile
from the API; it does not use a second database or create a separate auth
session.

## Example requests

```json
{
  "firstName": "Amina",
  "middleName": "",
  "lastName": "Khan",
  "username": "amina.khan",
  "email": "amina@example.com",
  "password": "Strong!Pass123",
  "confirmPassword": "Strong!Pass123",
  "dateOfBirth": "1998-04-12"
}
```

```json
{ "identifier": "amina.khan", "password": "Strong!Pass123" }
```

Use the returned `accessToken` as `Authorization: Bearer <accessToken>` for
`/auth/me` and `/auth/logout`.

## Operational security

- Use HTTPS in production and restrict network access to MongoDB. Email changes
  take effect immediately; add an ownership-verification step before relying on
  changed addresses for account recovery.
- Keep `.env` out of version control; rotate all secrets if exposed.
- The built-in rate limiter uses in-memory state. Use a shared rate-limit
  store when running multiple API instances.
- Set the reverse proxy's forwarded-IP handling deliberately before deploying
  behind a proxy; do not trust arbitrary client-supplied forwarding headers.
