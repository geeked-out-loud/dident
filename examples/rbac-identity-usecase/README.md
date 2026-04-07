# Consumer Portal (Identity + RBAC)

This folder contains a realistic consumer portal example (not a toy role picker) that uses the IdP backend as an external identity provider.

## What this app does

- User login via IdP challenge-sign-verify flow
- App-managed user session (`x-app-session`)
- Trusted role claims refreshed from IdP
- Consumer authorization checks for protected resources
- Role request workflow (`writer` or `admin`) with admin approval queue

## Security model

- Users cannot self-assign privileged roles.
- Elevated roles are granted only by admin approval endpoint.
- Admin approval endpoint requires `CONSUMER_ADMIN_KEY` on server side.
- Access checks use trusted role claims from session/IdP, not client-submitted role arrays.

## Run from repo root

1. Start issuer and backend:

```bash
npm run dev
```

2. In another terminal, start this consumer portal:

```bash
npx tsx examples/rbac-identity-usecase/server.ts
```

3. Open in browser:

- http://127.0.0.1:3300

## Optional environment variables

- `DIDENT_DEMO_PORT` (default `3300`)
- `DIDENT_IDP_URL` (default `http://127.0.0.1:3000`)
- `CONSUMER_ADMIN_KEY` (required to approve role requests)

## Main endpoints in this app

- `POST /api/auth/login`
- `GET /api/auth/session`
- `POST /api/auth/logout`
- `POST /api/roles/request`
- `GET /api/admin/requests`
- `POST /api/admin/approve`
- `GET /api/me`
- `GET /api/access/:resource`

The frontend stays plain HTML + vanilla JS for portability, but the behavior now follows a normal application workflow.
