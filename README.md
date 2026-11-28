# Swipee Admin

The admin dashboard of Swipee, built with Next.js (App Router). It talks to the
admin API of [dating-backend](../dating-backend) under `/api/admin`.

## Getting started

```bash
cp .env.example .env.local   # BACKEND_URL defaults to http://localhost:8080
npm install
npm run dev                  # http://localhost:3000
```

Sign in with an admin account. The first super admin is created by the
backend's seeder (`go run ./cmd/seed` in dating-backend, from `SUPERADMIN_EMAIL`
and `SUPERADMIN_PASSWORD`). Two-factor authentication is mandatory: on the first
sign-in you scan a QR code with an authenticator app and save 10 recovery codes.

| Script                        | What it does                               |
| ----------------------------- | ------------------------------------------ |
| `npm run dev`                 | Development server                         |
| `npm run build` / `npm start` | Production build and server                |
| `npm run lint`                | ESLint                                     |
| `npm run typecheck`           | Generates route types, then `tsc --noEmit` |
| `npm run format`              | Prettier                                   |
| `npm test`                    | Unit tests (Vitest)                        |

## How it is built

**Authentication (backend for frontend).** The browser never holds a token.
`POST /api/auth/login` (a route handler) checks the password against the backend
and keeps the short-lived MFA token in an httpOnly cookie; `/api/auth/2fa/*`
finish the sign-in with a code (or set 2FA up first) and store the access and
refresh tokens in httpOnly cookies. Browser code calls
`/api/admin/*`, a route handler that attaches the access token, forwards the
request to the backend's `/api/admin/*`, and returns the response unchanged.
When the access token has expired it refreshes once and retries. Refresh tokens
are single-use, so concurrent refreshes with the same token are collapsed into
one (`src/lib/server/session.ts`). `src/proxy.ts` only redirects between the
sign-in page and the dashboard based on the presence of the session cookie;
authorisation is always enforced by the backend.

**Permissions.** `GET /api/admin/auth/me` returns the admin's permissions.
The sidebar shows only the pages the admin can open, each page is wrapped in a
`PermissionGate`, and actions are wrapped in `<Can permission="...">`. This is
for the interface only: the backend checks the same permission on every request.

**State.**

| Kind of state                          | Where it lives                                                                           |
| -------------------------------------- | ---------------------------------------------------------------------------------------- |
| Server data (users, configs, ...)      | TanStack Query, one module of query keys and hooks per feature (`src/features/*/api.ts`) |
| Filters, tabs, pagination              | The URL (`useUrlState`), so views can be shared and survive a reload                     |
| Forms                                  | React Hook Form with Zod schemas                                                         |
| Purely local UI (open dialogs, drafts) | `useState` in the component                                                              |

There is no global client store: nothing in the dashboard needs one. Mutations
update or invalidate the affected queries, and every failed mutation is
reported once by the query client.

**Layout of the code.**

```
src/
  app/
    (auth)/login/          sign-in page
    (dashboard)/           pages behind sign-in; each page.tsx is a thin server component
    api/auth/              sign-in and sign-out handlers (set and clear the cookies)
    api/admin/[...path]/   the BFF to the backend's admin API
    api/uploads/           server-side upload of admin files (announcement images, event covers)
  features/<feature>/
    api.ts                 query keys, queries and mutations
    components/            the feature's views and forms
  components/
    ui/                    shadcn/ui components
    shared/                building blocks used across features
    layout/                sidebar, navigation, permission gate
  lib/
    api/                   browser API client and response types
    server/                server-only: env, backend client, session cookies
  providers/               React Query, theme, toasts
  proxy.ts                 optimistic redirects
```

## Configuration

| Variable        | Default                 |                                                                                                                                                                                                                                        |
| --------------- | ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `BACKEND_URL`   | `http://localhost:8080` | Origin of dating-backend. Used by the server only.                                                                                                                                                                                     |
| `COOKIE_SECURE` | `true` in production    | Set to `false` only to run a production build over plain HTTP on a non-localhost address.                                                                                                                                              |
| `TRUST_PROXY`   | `false`                 | Set to `true` behind a reverse proxy that appends the client address to `X-Forwarded-For` (nginx: `$proxy_add_x_forwarded_for`). Admins' addresses are then passed to the backend. Leave unset if the dashboard is reachable directly. |

## Deployment

The Docker image is built from `.docker/Dockerfile` and is configured at
runtime with the variables above:

```bash
docker build -f .docker/Dockerfile -t swipee-admin .
docker run -p 3000:3000 -e BACKEND_URL=http://backend:8080 swipee-admin
```

`.docker/docker-compose.yml` runs it on the same server as dating-backend's
production stack. It joins that stack's network, reaches the API at
`http://app:8080`, and listens on `127.0.0.1:3000`. Put nginx in front of it
for TLS, and set `TRUST_PROXY=true` (the compose file already does).

### Serving it on a subdomain

`.nginx/admin.swipee.conf` is the nginx server block for
`admin.swipee.pipigendut.space`, in the same host-nginx setup as the API. On
the server, from this directory:

1. Point a DNS A record for `admin.swipee.pipigendut.space` at the server.
2. Start the dashboard: `docker compose -f .docker/docker-compose.yml up -d --build`.
3. Install the server block and get a certificate:

   ```bash
   sudo cp .nginx/admin.swipee.conf /etc/nginx/sites-available/admin.swipee
   sudo ln -s /etc/nginx/sites-available/admin.swipee /etc/nginx/sites-enabled/
   sudo nginx -t && sudo systemctl reload nginx
   sudo certbot --nginx -d admin.swipee.pipigendut.space
   ```

The block also sets the security headers the app does not (no framing,
`nosniff`, HSTS, `noindex`) and allows the 10 MB image uploads.

CI (`.github/workflows/ci.yml`) runs the format check, lint, typecheck, tests
and build, and builds the Docker image.
