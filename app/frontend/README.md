# @dident/app-frontend

DIDENT App Frontend - Browser-based application UI.

## Responsibilities

- Display wallet interface
- Request authentication challenges
- Communicate with wallet module
- Sign challenges with wallet
- Display user profile and credentials
- Publish forum posts (optional)

## Key Modules (Phase 4)

- **wallet-bridge.ts**: Communication with wallet
- **auth.ts**: Handle authentication flow
- **UI components**: Display and interaction
- **tests/**: Frontend unit tests

## Building

```bash
npm run build -w @dident/app-frontend
npm run dev -w @dident/app-frontend
```

## Testing

```bash
npm run test -w @dicient/app-frontend
```

## Notes

Frontend is minimal in v1 - focus is on backend authentication and verification logic.

Real implementation would use:
- React or similar framework
- Secure localStorage
- WebSocket for real-time updates

## Dependencies

- `@dident/shared` (types)
