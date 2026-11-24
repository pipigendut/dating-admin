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
and `SUPERADMIN_PASSWORD`).

| Script                        | What it does                               |
| ----------------------------- | ------------------------------------------ |
| `npm run dev`                 | Development server                         |
| `npm run build` / `npm start` | Production build and server                |
| `npm run lint`                | ESLint                                     |
| `npm run typecheck`           | Generates route types, then `tsc --noEmit` |
| `npm run format`              | Prettier                                   |

## How it is built

**Authentication (backend for frontend).** The browser never holds a token.
`POST /api/auth/login` (a route handler) signs in against the backend and stores
the access and refresh tokens in httpOnly cookies. Browser code calls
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
    api/uploads/           server-side upload of admin files (ad images)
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

| Variable        | Default                 |                                                                                           |
| --------------- | ----------------------- | ----------------------------------------------------------------------------------------- |
| `BACKEND_URL`   | `http://localhost:8080` | Origin of dating-backend. Used by the server only.                                        |
| `COOKIE_SECURE` | `true` in production    | Set to `false` only to run a production build over plain HTTP on a non-localhost address. |
