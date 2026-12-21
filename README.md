# wids-frontend

Operator dashboard for [WNDA System](https://github.com/wnda-system). Network staff use it to watch live alerts, review history and check the capture device.

> 🚧 **Status:** project scaffolding in progress.

## Stack

| Concern | Choice |
|---|---|
| Framework | React + Vite + TypeScript |
| Data fetching | TanStack Query |
| UI | Tailwind CSS + shadcn/ui |
| Charts | ECharts |
| API types | Generated from the backend's OpenAPI spec with [openapi-typescript](https://openapi-ts.dev/) |

## Pages

| Route | Page | Shows |
|---|---|---|
| `/login` | Login | Staff sign-in (no self sign-up; accounts are created by an administrator) |
| `/` | Overview | KPI cards (open alerts by confidence, alerts in 24 h, sensors online, frames/s, new APs), alert charts, latest open alerts |
| `/alerts` | Alerts | Filterable, paged alert table. Filters live in the URL. New alerts appear at the top |
| `/alerts/:id` | Alert detail | Explanation, features, details, timeseries around the alert, evidence downloads, action history. Admins can change the status |
| `/access-points` | Access Points | Every AP seen by the sensors, with classification and notes. `authorized` = allowlist. Supports `?q=` |
| `/sensors` | Sensors | One card per capture device with online state and the last heartbeat; click for frames/s over the last hour |
| `/admin` | Users & Settings | Admin only. Users, system settings and the audit log |

New alerts appear without refreshing, through Server-Sent Events (`/api/v1/alerts/stream`). Viewers get a read-only UI; the server enforces roles as well. Dates are shown in the Asia/Bangkok time zone.

## Authentication

The backend issues an `httpOnly` session cookie. The dashboard is served from the same origin as the API, so no tokens are stored in JavaScript.

## Getting started

```bash
npm install
npm run gen:api   # regenerate src/api/schema.d.ts from ../wids-backend/api/openapi.yaml
npm run dev       # http://localhost:5173, /api is proxied to http://localhost:8080
```

### Scripts

| Script | Does |
|---|---|
| `npm run dev` | Vite dev server (SSE passes through the proxy) |
| `npm run dev:mock` | Dev server with the mock API, no backend needed |
| `npm run typecheck` | `tsc` in strict mode |
| `npm run lint` | ESLint (flat config) |
| `npm run test` | Vitest + Testing Library |
| `npm run build` | Type-check, then build static files into `dist/` |
| `npm run gen:api` | Regenerate the API types |

`dist/` is plain static files. Caddy serves it from the same origin as the API; there is no Dockerfile.

### Mock mode

With `VITE_MOCK=1` (`npm run dev:mock`) an [MSW](https://mswjs.io/) service worker answers every `/api/v1` call from the small dataset in `src/mocks/fixtures.ts`, so the UI can be demoed without a backend. Sign in with any username and password (a username starting with `viewer` gets the viewer role; the password `wrong` shows the error path). A fake alert is pushed over SSE every 20 seconds. Mock code is not included in production builds.

## Contributing

- Branch from `dev`, open a pull request back to `dev`. `main` receives releases only.
- Pull request titles follow [Conventional Commits](https://www.conventionalcommits.org/). Pull requests are squash-merged.
- Do not edit generated API types by hand.

## Team

- Naran Wongvuttisaroj
- Boonyapon Boontub
