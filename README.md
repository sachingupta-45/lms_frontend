# Fintrix frontend (LMS)

React frontend for the LMS Laravel API (`~/akiko/2_nov_backend`), styled with the Fintrix Sales CRM design.

**Stack:** React 19, Vite 8, React Router 8 (data router), TanStack Query 5, axios. Auth state in a React context.

## Run it (Docker, no Node on the host)

The backend must be running first (`cd ~/akiko/2_nov_backend && docker compose up -d`, nginx on port 8082).

```bash
cd ~/akiko/5_nov_frontend
docker compose up -d                 # installs packages, starts Vite -> http://localhost:5173
docker compose logs -f web
docker compose run --rm web npm install <package>
docker compose run --rm web npm run build   # production build in dist/
```

Vite proxies `/api` to the backend (`API_PROXY_TARGET`, default `http://host.docker.internal:8082` in Docker), so there are no CORS problems in dev. For a build served from another origin set `VITE_API_BASE_URL` (see `.env.example`); the backend then needs CORS for that origin.

First login: the Super Admin from the backend's `AdminSeeder` (username `ADMIN_SEED_USERNAME`, default `admin`, and `ADMIN_SEED_PASSWORD`). Create roles top down on **Roles & permissions**, then users on **Add user**.

## Structure

```
src/
  main.jsx               QueryClient -> AuthProvider -> ToastProvider -> RouterProvider
  router.jsx             all routes and guards
  lib/api.js             axios instance: base URL, Bearer token, 401 -> sign out
  lib/tokenStore.js      token in localStorage ("Keep me signed in") or sessionStorage
  lib/errors.js          Laravel 422 / 403 / 429 messages
  auth/AuthContext.jsx   login, logout, /me, /permissions, can(), isSuperAdmin, auto sign-out at expires_at
  auth/guards.jsx        RequireAuth(type), RequirePermission, GuestOnly, HomeRedirect
  api/                   TanStack Query hooks per area (keys.js has every query key)
  layouts/               staff shell (sidebar + header) and customer shell
  pages/                 one file per screen
  components/            Icon, Modal, Drawer, ConfirmDialog, Field, Toast, ChainList,
                         Permissions (grouped list + role-form picker) ...
  styles.css             Fintrix prototype CSS (unchanged) + app additions
```

## Pages and the endpoints they use

| Route | Who | Endpoints |
| --- | --- | --- |
| `/login` | everyone | `POST /login`, `POST /customer/login` ("Use the customer portal" link), `GET /up` (status chip) |
| `/dashboard` | `dashboard.view` (others are sent to `/profile`) | `GET /me`, `GET /permissions`, `GET /users` (all pages), `GET /roles`, `GET /me/chain` |
| `/leads/personal-loan` | `leads.view` | **Sample data** (see below); the Call column needs `leads.call_button`; moving leads between agents needs `leads.swipe` and lists agents from `GET /users`; the lead drawer shows feedback / history / its Call button with `lead_details.feedback_view` / `feedback_history_view` / `call_button` |
| `/profile` | staff | `GET /me`, `GET /me/chain`, `POST /logout` |
| `/team` | `users.view` | `GET /users` (all pages, filtered in the browser), `GET /users/{id}/chain`, `POST /users/{id}/deactivate` (`users.deactivate`) |
| `/team/new` | `users.create` | `GET /roles`, `GET /users` (all pages), `POST /users` |
| `/team/move` | `users.move` | `GET /users`, `POST /users/move` (`dry_run: true` preview, then real move) |
| `/roles` | staff | `GET /roles`, `GET /permissions`; Super Admin: `POST /roles`, `PATCH /roles/{id}`, `DELETE /roles/{id}` |
| `/customer` | customer | `GET /customer/me`, `POST /customer/logout` |

Nav items and buttons only show when the user's permissions allow them; the backend still enforces every rule.

Permissions are defined only in the backend (`RolePermissionsSeeder::PERMISSIONS`, grouped by category). `GET /permissions` returns the caller's own names plus `categories` with labels and descriptions, and `components/Permissions.jsx` shows them grouped, so a permission added in the backend appears in the role form without a frontend change. A new permission only changes behaviour here once a page checks it with `can('category.action')`.

### Personal loan leads (sample data for now)

The backend has the lead tables but no lead endpoints yet. `src/api/leads.js` serves the Fintrix prototype's five sample leads (dates relative to today) and the page shows a "Sample leads" banner. The Call button only shows a message until a dialer is connected. When the API exists:

1. Replace `fetchLeads` with `api.get('/leads/personal-loan', { params })` and `useAssignLeads` with the real POST.
2. Set `IS_SAMPLE = false`.
3. Optionally move `filterLeads` to the server: the filter state is already in the URL (`?fb=&occ=&date=&from=&to=&sub=&inc=&city=&q=&sort=`), so it can be sent as query params as is.

## Design

`src/styles.css` holds the whole design system, a water/glass theme: oklch tokens with `light-dark()` for both themes, frosted glass cards, header, drawers and menus (`--glass`, `--glass-strong`, `--blur`), two soft water washes behind the page, the Fintrix navy sidebar and a water-blue accent (`--acc`). Onest is the interface font, buttons are pills, and the spacing follows a 4px grid with one easing curve. The login page keeps the Figma frame "Fintrix CRM – Login" (its own blue, Inter and Plus Jakarta Sans, scoped to `.lg`); its assets are in `src/assets/login/`.

Lead feedback colors: Interested blue, Follow up green, Not contactable amber. Use `.fbp t-int|t-fol|t-not` for pills and `.sdot st-int|st-fol|st-not` for dots. The leads table (`.lt`) has drag-to-reorder columns (also Alt + arrow keys on a focused heading), and the order is saved in `localStorage` under `fx-lead-columns`.

## Adding an endpoint

1. Add a query key in `src/api/keys.js`.
2. Add a `useQuery` / `useMutation` hook in `src/api/<area>.js`; mutations invalidate the keys they change.
3. Use the hook in a page; show `ErrorBanner` for `error` and `Field error={fieldErrors(mutation.error).x}` for 422s.
4. New page: add it to `src/router.jsx` (inside `RequirePermission` if it needs one) and to the sidebar in `AppLayout.jsx`.
