# @dident/app-backend

DIDENT Identity Provider (IdP) backend - authentication and credential services.

## Responsibilities

- Create and manage authentication challenges
- Verify wallet signatures
- Issue and validate session tokens
- Issue and verify VerifiableCredentials
- Persist users, sessions, credentials, and revocations (SQLite)
- Record auth and credential audit events
- Apply route-level rate limiting for auth and credential endpoints
- Provide reusable IdP APIs for consumer applications

## Key Modules (Phase 4 - Hardest)

- **challenge.ts**: Challenge lifecycle and replay protection
- **auth.ts**: Signature verification and session management
- **credentials.ts**: Credential verification
- **credential-service.ts**: Credential issue/verify/revoke orchestration
- **storage.ts**: SQLite repositories and schema
- **audit.ts**: Audit log writer service
- **rate-limit.ts**: In-memory fixed-window rate limiter middleware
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

**Primary IdP Endpoints**:
- `GET /idp/.well-known/dident-idp` - IdP discovery metadata
- `POST /idp/auth/challenge` - Create challenge
- `POST /idp/auth/verify` - Verify signature and issue session
- `POST /idp/auth/session` - Validate session token
- `POST /idp/credentials/issue` - Issue credential via issuer and persist
- `POST /idp/credentials/verify` - Verify credential (signature + expiry + subject + revocation)
- `POST /idp/credentials/revoke` - Revoke persisted credential
- `GET /idp/me` - Get authenticated user profile

**Ops Browser Endpoints**:
- `GET /` - Simple runtime page for status + audit visibility
- `GET /ops/status` - Service status summary
- `GET /ops/audits?limit=80` - Recent audit events

## Authorization Boundary

- DIDENT backend provides identity and credential trust services.
- Consumer applications define their own business permissions/roles and enforce authorization.
- Role values in credentials should be treated as consumer-defined claims, not hardcoded global permissions.

## Dependencies

- `@dident/shared` (types and utils)
- `tweetnacl.js` (Ed25519)
- `express` (HTTP server)
- `jsonwebtoken` (session tokens)
- `uuid` (IDs)
