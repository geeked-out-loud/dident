# @dident/app-backend

DIDENT App Backend - Authentication verification and forum API.

## Responsibilities

- Create and manage authentication challenges
- Verify wallet signatures
- Issue and validate session tokens
- Verify VerifiableCredentials
- Manage user profiles and sessions
- Provide forum API

## Key Modules (Phase 4 - Hardest)

- **challenge.ts**: Challenge lifecycle and replay protection
- **auth.ts**: Signature verification and session management
- **credentials.ts**: Credential verification
- **user.ts**: User storage and retrieval
- **api.ts**: Express HTTP endpoints
- **middleware.ts**: Express middleware for auth and credentials
- **tests/**: Unit and E2E tests

## Building

```bash
npm run build -w @dident/app-backend
npm run dev -w @dident/app-backend  # Start HTTP server
```

## Testing

```bash
npm run test -w @dident/app-backend
```

## Phase 4 Tasks

See [PHASE_4_AppBackend.md](../../project_context/PHASE_4_AppBackend.md) for detailed implementation guide.

### Starter Prompt

Copy the "Starter Prompt for Coding Agent" from PHASE_4_AppBackend.md and run it in your coding agent.

### What You Need to Implement

1. **challenge.ts** - Challenge creation and anti-replay
2. **auth.ts** - Signature and session verification
3. **credentials.ts** - Credential verification
4. **user.ts** - User management
5. **api.ts** - All HTTP endpoints
6. **issuer-client.ts** - Call issuer API
7. **middleware.ts** - Express middleware
8. **config.ts** - Configuration
9. **index.ts** - Express app setup
10. **tests/auth.test.ts** - Unit tests
11. **tests/e2e.test.ts** - End-to-end tests

### Success Criteria

- Challenges have TTL and nonces
- Replay protection works
- Signatures verify with wallet's
- DID and public key consistency checks pass
- Session tokens are issued and validated
- Credentials can be verified with issuer's public key
- All E2E tests pass

## Server

**Default port**: 3000

**Endpoints**:
- `POST /auth/challenge` - Create challenge
- `POST /auth/verify` - Verify signature and issue session
- `POST /auth/session` - Validate session token
- `POST /credentials/verify` - Verify credential
- `GET /me` - Get authenticated user

## Dependencies

- `@dident/shared` (types and utils)
- `tweetnacl.js` (Ed25519)
- `express` (HTTP server)
- `jsonwebtoken` (session tokens)
- `uuid` (IDs)
