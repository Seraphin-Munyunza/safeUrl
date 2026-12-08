# SafeURL

**Check a link, or a whole suspicious message, before you trust it.**

SafeURL is a full-stack web app that tells you if a link is dangerous and explains scam messages in plain language. Links are checked against Google Safe Browsing. An AI reads pasted messages and screenshots and points out the warning signs.

**Live demo:** https://safeurlcheck.netlify.app

> The back end runs on a free hosting plan that goes to sleep when it is not used. The first request after a quiet period can take up to a minute.

<!-- Add screenshots here. Save the pictures in docs/screenshots and link them, for example:
![Check page](docs/screenshots/check.png)
-->

## Features

- **Check a link.** Paste a link and see if Google lists it as dangerous: malware, social engineering (fake pages), unwanted software, or a potentially harmful application. Each threat is explained in plain words.
- **Use AI.** Paste a suspicious SMS, email or chat message, or upload a screenshot of it. The AI explains the scam signs and what to do. The result can be shown in English, Swahili, French or Luganda.
- **Links inside messages are checked too.** Every link found in a message is also checked with Google. The final risk is never lower than what Google found.
- **One history.** Link checks and message scans appear together, with tabs for All, Links and Messages. You can view an entry, re-check a link, delete an entry, and load more.
- **Accounts.** Sign up, log in, change your name, and change your password.
- **Safety tips** on the main page, written for everyday users.
- **Responsive design** that works on phones, tablets and computers.

AI results are always labelled as an assessment that can be wrong. SafeURL never says that a link or a message is guaranteed safe.

## Tech stack

| Part | Technology |
|---|---|
| Front end | React, TypeScript, Vite, React Router, Bootstrap and custom CSS |
| Back end | Bun, Express 5, TypeScript |
| Database | PostgreSQL with Prisma 7 |
| Authentication | JWT access tokens, rotating refresh tokens in an HttpOnly cookie, password hashing with Bun (Argon2id) |
| External services | Google Safe Browsing API, Google Gemini API, Have I Been Pwned (leaked password check) |
| Hosting | Netlify (front end) and Render (back end and database) |

## How it fits together

```mermaid
flowchart LR
  A[Browser] -->|React app| B[Netlify]
  B -->|/api is forwarded| C[Express API on Render]
  C --> D[(PostgreSQL via Prisma)]
  C --> E[Google Safe Browsing]
  C --> F[Google Gemini]
```

The browser only talks to the Netlify address. Netlify forwards every `/api` request to the back end, so the login cookie is a normal first-party cookie, and it also works on Safari.

## Project structure

```
backend/
  prisma/
    schema.prisma         database tables
    migrations/           database history (needed for deployment)
  src/
    index.ts              starts the server
    app.ts                middleware and routes
    config.ts             token secrets and lifetimes
    db.ts                 Prisma client
    tokens.ts             creates and cancels tokens
    cookies.ts            the refresh token cookie
    rateLimits.ts         request limits and account lock
    passwordRules.ts      password rules and the leaked password check
    safeBrowsing.ts       Google Safe Browsing check for one link
    ai.ts                 Gemini analysis of a message or screenshot
    analysisFormat.ts     shapes a saved scan for the front end
    history.ts            saves a link check in the history
    middleware/auth.ts    checks the access token
    routers/              auth, user, url, history and analyze routes
frontend/
  public/_redirects       forwards /api to the back end
  src/
    pages/                Login, SignUp, CheckUrl, Result, MessageResult, History, Profile
    components/           Navbar, ProtectedRoute, AuthLayout, AnalysisCard
    auth.ts               access token kept in memory
    authPost.ts           requests with the token, and silent renewal
    AuthContext.tsx       restores the session after a page reload
    config.ts             back end addresses
```

## Run it on your computer

### What you need

- [Bun](https://bun.sh)
- Node.js and npm
- PostgreSQL, running on your computer
- A Google Safe Browsing API key
- A Gemini API key from Google AI Studio

### 1. Back end

```bash
cd backend
bun install
```

Create a file named `.env` in the `backend` folder:

```
DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/urlchecker"
JWT_SECRET="a-long-random-text"
JWT_REFRESH_SECRET="a-different-long-random-text"
SAFE_BROWSING_API_KEY="your-google-safe-browsing-key"
GEMINI_API_KEY="your-gemini-key"
PORT=5000
```

Create the tables and start the server:

```bash
bunx prisma migrate dev
bunx prisma generate
bun run dev
```

The back end runs at http://localhost:5000. Open http://localhost:5000/health to check it.

### 2. Front end

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. The front end calls `http://localhost:5000/api` by default.

### Environment variables

**Back end**

| Name | Required | What it is |
|---|---|---|
| `DATABASE_URL` | yes | PostgreSQL connection address |
| `JWT_SECRET` | yes | Secret for the access tokens |
| `JWT_REFRESH_SECRET` | yes | Secret for the refresh tokens. Use a different text from `JWT_SECRET` |
| `SAFE_BROWSING_API_KEY` | yes | Google Safe Browsing key |
| `GEMINI_API_KEY` | yes | Gemini key, used by Use AI |
| `GEMINI_MODEL` | no | Gemini model name. The default is `gemini-3.5-flash-lite` |
| `FRONTEND_URL` | no | Address of the front end, for CORS. Default `http://localhost:5173` |
| `COOKIE_SECURE` | in production | Set to `true` so the refresh cookie is only sent over https |
| `PORT` | no | Port of the server. Default 5000 |

**Front end**

| Name | Required | What it is |
|---|---|---|
| `VITE_API_URL` | in production | Set to `/api` when deployed. Locally it is not needed |

## API

All routes start with `/api`. A route marked "token" needs the header `Authorization: Bearer <access token>`.

| Method | Route | Access | What it does |
|---|---|---|---|
| POST | `/auth/signup` | public | Create an account |
| POST | `/auth/login` | public | Log in, returns an access token and sets the refresh cookie |
| POST | `/auth/refresh` | cookie | Replaces the refresh token and returns a new access token |
| POST | `/auth/logout` | cookie | Cancels the refresh token |
| GET | `/users/me` | token | Your profile |
| PATCH | `/users/me` | token | Change your first and second name |
| PATCH | `/users/me/password` | token | Change your password |
| POST | `/urls/check` | token | Check one link with Google Safe Browsing |
| POST | `/analyze` | token | Analyze a message or a screenshot (multipart form) |
| GET | `/history?type=&before=` | token | Link checks and message scans together, newest first |
| DELETE | `/history/:id` | token | Delete a link check |
| DELETE | `/analyze/history/:id` | token | Delete a message scan |
| GET | `/health` | public | Check that the server is running |

## Security

- The refresh token is in a cookie that is HttpOnly, SameSite Strict, and Secure in production. JavaScript cannot read it. The access token lives only in memory and lasts 5 minutes.
- Refresh tokens can be used once. Only a hash of each one is stored. Logging out or changing the password cancels them on the server.
- Rate limits on log in, sign up, token refresh and password change. After 5 wrong passwords an account is locked for 15 minutes.
- Log in takes the same time whether or not the email exists, and gives the same message.
- Passwords need at least 8 characters, and are checked against known data breaches. Only the first 5 characters of a hash are sent to the checking service.
- Every history query uses the user id from the token, so users can only reach their own data.
- Uploaded screenshots are processed in memory and never saved.
- The AI is told that the message is untrusted text and must not be obeyed. Its answer must follow a fixed format, and Google's verdict on links always wins.

## Deployment

**Back end on Render**

| Setting | Value |
|---|---|
| Root directory | `backend` |
| Runtime | Node |
| Build command | `bun install && bunx prisma generate && bunx prisma migrate deploy` |
| Start command | `bun src/index.ts` |
| Health check path | `/health` |

Add the environment variables from the table above. Use `COOKIE_SECURE=true` and set `FRONTEND_URL` to the Netlify address.

**Front end on Netlify**

| Setting | Value |
|---|---|
| Base directory | `frontend` |
| Build command | `npm run build` |
| Publish directory | `dist` |
| Environment variable | `VITE_API_URL` = `/api` |

`frontend/public/_redirects` forwards `/api` to the Render address and sends every other path to `index.html`, so page refreshes work.

## Known limitations

- The free Render plan sleeps when idle, and Netlify gives up on a forwarded request after 26 seconds. The first request after a quiet period can fail once.
- Rate limit counters are kept in memory, so they reset when the server restarts.
- Sign up still tells you if an email is already used. Fixing this needs email verification.
- There is no password reset yet, because it needs an email service.
- The Safe Browsing API is meant for non-commercial use. A commercial version would need Google's Web Risk API, and `safeBrowsing.ts` is the one file to change.
- On the free Gemini plan, Google may use submitted text to improve its products. Before real users rely on the AI feature, move to a paid plan or ask users for consent.
- A link written without `http` or `www`, such as `bit.ly/abc`, is not found inside messages.
- There are no automated tests yet.

## Ideas for the future

- Password reset and email verification
- Share a link to SafeURL from a phone, as an installable web app
- A browser extension that checks a link with a right click
- Reveal where shortened links really lead
- Automated tests

## Author

Built by [Seraphin Munyunza](https://github.com/Seraphin-Munyunza).

## License

Add a `LICENSE` file to choose how others may use this code, for example MIT.
