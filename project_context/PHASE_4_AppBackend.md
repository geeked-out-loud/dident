# Phase 4: App Backend (Integration & Verification)

**Status**: ✅ COMPLETE (Backend + persistence/security modules, 2026-04-07)  
**Duration**: ~7-8 hours cumulative  
**Complexity**: High, integration point

---

## Overview

Phase 4 implements the relying application backend, which is the integration point that ties together wallet, issuer, and application logic. This phase handles challenge-response authentication, credential verification, and forum user management.

As of 2026-04-07, this phase also includes BTech-minimal production-style modules:
- SQLite persistence for users, sessions, credentials, revocations, and audit logs
- Credential revocation endpoint and verification blocking for revoked IDs
- Route-level rate limiting on auth and credential APIs
- Startup environment validation checks

---

## What Happens in This Phase

1. **Challenge Lifecycle Management**
   - Generate one-time challenges with nonces
   - Enforce TTL (5 minutes)
   - Prevent replay attacks
   - Store challenge state securely

2. **Authentication Verification**
   - Receive signed challenge from wallet
   - Verify signature integrity
   - Check DID-public key consistency
   - Establish user session

3. **Credential Verification**
   - Receive VerifiableCredential from wallet
   - Verify issuer signature
   - Check credential expiration (if present)
   - Check credential subject matches authenticated user
   - Optional: Enforce credential roles

4. **User & Session Management**
   - Map authenticated DID to forum user
   - Create session tokens
   - Store minimal user profile (DID, username, roles)
   - Manage session lifecycle
  - Persist users and sessions in SQLite

5. **Forum API Foundation**
   - Setup basic routes for posts, comments
   - Enforce authentication middleware
   - Optional credential-gated routes

6. **Integration with Wallet & Issuer**
   - Call issuer API to issue credentials (first-time user)
   - Expose wallet bridge contract endpoints
   - Server as the bridge between wallet and app

7. **Security & Operational Modules (BTech-Real v1)**
  - Add fixed-window rate limit middleware for key endpoints
  - Add audit event logging for auth and credential operations
  - Validate required/optional environment values at startup

---

## Tasks

1. Create [app/backend/src/challenge.ts](../../app/backend/src/challenge.ts):
   - `class ChallengeManager`
   - `createChallenge(did: DidString): AuthChallenge`
   - `verifyChallengeNotExpired(challenge: AuthChallenge): boolean`
   - `markChallengeUsed(challengeId: string): void` (anti-replay)
   - `getChallengeById(challengeId: string): AuthChallenge | null`
   - Keep challenges in memory with TTL (5 minutes)

2. Create [app/backend/src/auth.ts](../../app/backend/src/auth.ts):
   - `class AuthService`
   - `verifySignaturePackage(pkg: AuthSignaturePackage, challenge: AuthChallenge): boolean`
   - Check:
     - Challenge not expired
     - Challenge not replayed
     - DID matches derived DID from public key (using shared utility)
     - Signature valid against canonical challenge
   - `issueSessionToken(did: DidString): string` (JWT or similar)
   - `verifySessionToken(token: string): { did: DidString } | null`

3. Create [app/backend/src/credentials.ts](../../app/backend/src/credentials.ts):
   - `class CredentialVerifier`
   - `verifyCredentialSignature(credential: VerifiableCredential, issuerPublicKey: string): boolean`
   - `verifyCredentialNotExpired(credential: VerifiableCredential): boolean`
   - `verifyCredentialSubjectMatchesUser(credential: VerifiableCredential, userDid: DidString): boolean`
   - Fetch issuer public key from config

4. Create [app/backend/src/user.ts](../../app/backend/src/user.ts):
   - `class UserService`
   - User schema:
     {
       id: string (auto-generated)
       did: DidString
       username: string
       roles: string[]
       createdAt: ISO-8601
       lastLoginAt: ISO-8601
     }
   - `getOrCreateUser(did: DidString, username: string): User`
   - `getUserByDid(did: DidString): User | null`
   - `updateUserRoles(did: DidString, roles: string[]): void` (for credential verification)
  - Use repository-backed storage (SQLite in runtime, in-memory fallback in tests)

5. Create [app/backend/src/api.ts](../../app/backend/src/api.ts):
   - `POST /auth/challenge` → Create auth challenge
     - Request: `{ did: DidString }`
     - Response: `AuthChallenge`
   - `POST /auth/verify` → Verify signed challenge
     - Request: `{ signaturePackage: AuthSignaturePackage; challenge: AuthChallenge }`
     - Response: `{ sessionToken: string; user: User }`
   - `POST /auth/session` → Validate session token
     - Request: `{ token: string }`
     - Response: `{ valid: boolean; user?: User }`
   - `POST /credentials/verify` → Verify credential (wallet sends credential)
     - Request: `{ credential: VerifiableCredential; userDid: DidString }`
     - Response: `{ verified: boolean; roles: string[] }`
   - `GET /me` → Get current user (requires session token)
     - Response: `User`

6. Create [app/backend/src/issuer-client.ts](../../app/backend/src/issuer-client.ts):
   - `class IssuerClient`
   - `issueCredentialForUser(userDid: DidString, username: string, roles: string[]): Promise<VerifiableCredential>`
   - Call issuer API endpoint
   - Cache issuer's public key

7. Create [app/backend/src/middleware.ts](../../app/backend/src/middleware.ts):
   - `authMiddleware(req, res, next)` - Extract and validate session token
   - `credentialMiddleware(roles: string[])(req, res, next)` - Check user has required roles
   - Attach user to req.user if valid

8. Create [app/backend/src/config.ts](../../app/backend/src/config.ts):
   - `ISSUER_URL`: URL of issuer service (http://localhost:3001)
   - `ISSUER_DID`: Issuer's public DID
   - `ISSUER_PUBLIC_KEY`: Issuer's public key for verification
   - `CHALLENGE_TTL_MS`: 300000 (5 minutes)
   - `SESSION_TTL_MS`: 86400000 (1 day)

9. Update [app/backend/src/index.ts](../../app/backend/src/index.ts):
   - Create Express app
   - Setup all services (ChallengeManager, AuthService, UserService, etc.)
   - Attach middleware
   - Mount API routes
   - Export app for testing

10. Create [app/backend/tests/auth.test.ts](../../app/backend/tests/auth.test.ts):
    - Test challenge creation
    - Test challenge expiration
    - Test replay protection
    - Test signature verification
    - Test DID re-derivation and matching
    - Test session token issuance and validation

11. Create [app/backend/tests/e2e.test.ts](../../app/backend/tests/e2e.test.ts):
    - End-to-end test:
      1. Create wallet and identity
      2. Generate challenge from backend
      3. Wallet signs challenge
      4. Backend verifies signature
      5. Backend issues session token
      6. Backend validates session token

---

## Success Criteria

- [x] Challenge creation and expiration works
- [x] Replay protection prevents reuse of same challenge
- [x] Signature verification matches wallet signing
- [x] DID and public key are consistent
- [x] Session tokens can be issued and validated
- [x] Credentials can be verified against issuer public key
- [x] Users can be created and retrieved
- [x] Authentication middleware works
- [x] All E2E tests pass

---

## Starter Prompt for Coding Agent

```
You are implementing Phase 4 of the DIDENT SSI platform.

**Your Role**: Build the app backend that integrates wallet, issuer, and application logic.

**Prerequisites**:
- Phase 1 (Shared) is complete
- Phase 2 (Wallet) is complete and can sign challenges
- Phase 3 (Issuer) is complete and can issue credentials
- You can import from shared/src/index.ts
- You can call wallet and issuer APIs/functions

**What You Must Do**:

1. Create [app/backend/src/challenge.ts](../../app/backend/src/challenge.ts):
   - Implement ChallengeManager class:
     - Store challenges in Map<challengeId, challenge>
     - Each challenge has expiresAt timestamp
     - createChallenge(did: DidString): AuthChallenge
       - Generate random nonce (crypto.randomBytes(32).toString('hex'))
       - Generate unique challengeId (UUID)
       - Calculate expiresAt = now + 5 minutes
       - Return AuthChallenge
     - verifyChallengeNotExpired(challenge): boolean
       - Check if Date.now() < challenge.expiresAt
     - markChallengeUsed(challengeId): void
       - Delete challenge from map (prevents replay)
     - getChallengeById(challengeId): AuthChallenge | null
   - Use in-memory Map for v1

2. Create [app/backend/src/auth.ts](../../app/backend/src/auth.ts):
   - Implement AuthService class:
     - verifySignaturePackage(pkg: AuthSignaturePackage, challenge: AuthChallenge): boolean
       - Check: challenge not expired (use ChallengeManager)
       - Check: challenge not already used (use ChallengeManager)
       - Check: pkg.did matches re-derived DID from pkg.publicKey
         - Use shared utility: deriveDidFromPublicKey(pkg.publicKey)
       - Check: signature is valid
         - Get canonical challenge from shared utility
         - Verify signature using pkg.publicKey
       - If all checks pass: mark challenge used and return true
     - issueSessionToken(did: DidString): string
       - Create JWT or simple token: base64({ did, issuedAt, expiresAt })
       - Token expires in 24 hours
     - verifySessionToken(token: string): { did: DidString } | null
       - Decode JWT
       - Check not expired
       - Return { did } or null

3. Create [app/backend/src/credentials.ts](../../app/backend/src/credentials.ts):
   - Implement CredentialVerifier class:
     - verifyCredentialSignature(credential: VerifiableCredential, issuerPublicKey: string): boolean
       - Extract credential without proof
       - Canonicalize using shared utility
       - Verify credential.proof.jws signature using issuerPublicKey
     - verifyCredentialNotExpired(credential: VerifiableCredential): boolean
       - If credential.expirationDate exists, check Date.now() < new Date(credential.expirationDate)
       - If no expirationDate, return true
     - verifyCredentialSubjectMatchesUser(credential: VerifiableCredential, userDid: DidString): boolean
       - Check credential.credentialSubject.id === userDid

4. Create [app/backend/src/user.ts](../../app/backend/src/user.ts):
   - Define User interface:
     {
       id: string;
       did: DidString;
       username: string;
       roles: string[];
       createdAt: string;
       lastLoginAt: string;
     }
   - Implement UserService class:
     - Store users in Map<did, user>
     - getOrCreateUser(did: DidString, username: string): User
       - If user exists, update lastLoginAt
       - If new, create with id, did, username, roles=[], createdAt, lastLoginAt
     - getUserByDid(did: DidString): User | null
     - updateUserRoles(did: DidString, roles: string[]): void

5. Create [app/backend/src/api.ts](../../app/backend/src/api.ts):
   - Use Express framework
   - Inject services via constructor or middleware
   - Implement routes:

     POST /auth/challenge
     Request: { did: DidString }
     Response: AuthChallenge
     Implementation:
       - Create challenge using ChallengeManager
       - Return challenge

     POST /auth/verify
     Request: { signaturePackage: AuthSignaturePackage; challenge: AuthChallenge }
     Response: { sessionToken: string; user: User }
     Implementation:
       - Verify signature using AuthService
       - If valid: issue session token
       - Get or create user
       - Return token and user
       - If invalid: return 401 error

     POST /auth/session
     Request: { token: string }
     Response: { valid: boolean; user?: User }
     Implementation:
       - Verify token using AuthService
       - If valid: get user and return { valid: true, user }
       - If invalid: return { valid: false }

     POST /credentials/verify
     Request: { credential: VerifiableCredential; userDid: DidString }
     Response: { verified: boolean; roles: string[] }
     Implementation:
       - Verify credential signature using issuer public key
       - Verify not expired
       - Verify subject matches userDid
       - If all valid: update user roles
       - Return { verified: true, roles } or { verified: false, roles: [] }

     GET /me
     Headers: Authorization: Bearer <token>
     Response: User
     Implementation:
       - Extract token from Authorization header
       - Verify token
       - Get user
       - Return user or 401

6. Create [app/backend/src/issuer-client.ts](../../app/backend/src/issuer-client.ts):
   - Implement IssuerClient class:
     - issueCredentialForUser(userDid: DidString, username: string, roles: string[]): Promise<VerifiableCredential>
       - POST to issuer: /credentials
       - Body: { subjectDid: userDid, username, roles }
       - Return credential
     - getIssuerPublicKey(): string
       - Return from config or fetch from issuer

7. Create [app/backend/src/middleware.ts](../../app/backend/src/middleware.ts):
   - authMiddleware(services: Services)(req, res, next)
     - Extract bearer token from Authorization header
     - Verify token using AuthService
     - If valid: req.user = user, call next()
     - If invalid: return 401
   - credentialMiddleware(services: Services, requiredRoles: string[])(req, res, next)
     - Check req.user exists (previous middleware)
     - Check user.roles includes any of requiredRoles
     - If valid: call next()
     - If invalid: return 403

8. Create [app/backend/src/config.ts](../../app/backend/src/config.ts):
   - Export ISSUER_URL = process.env.ISSUER_URL || "http://localhost:3001"
   - Export ISSUER_DID = process.env.ISSUER_DID (from Phase 3)
   - Export ISSUER_PUBLIC_KEY = process.env.ISSUER_PUBLIC_KEY (from Phase 3)
   - Export CHALLENGE_TTL_MS = 300000
   - Export SESSION_TTL_MS = 86400000

9. Update [app/backend/src/index.ts](../../app/backend/src/index.ts):
   - Create Express app
   - Instantiate all services
   - Attach middleware
   - Register all routes from api.ts
   - Export app

10. Create [app/backend/tests/auth.test.ts](../../app/backend/tests/auth.test.ts):
    - Test ChallengeManager:
      - Challenge creation
      - Challenge expiration
      - Replay prevention
    - Test AuthService:
      - Signature package validation
      - DID re-derivation check
      - Session token issuance and validation
    - Test CredentialVerifier:
      - Signature verification
      - Expiration checks

11. Create [app/backend/tests/e2e.test.ts](../../app/backend/tests/e2e.test.ts):
    - End-to-end scenario:
      1. Use wallet from Phase 2 to create identity
      2. Call GET /auth/challenge with DID
      3. Receive AuthChallenge
      4. Use wallet to sign challenge
      5. Call POST /auth/verify with signature package
      6. Receive sessionToken and user
      7. Call GET /me with sessionToken
      8. Verify user data matches
      9. Optional: issue credential using issuer
      10. POST /credentials/verify with credential
      11. Verify credential and user roles updated

12. Add persistence/security modules:
    - [app/backend/src/storage.ts](../../app/backend/src/storage.ts) for SQLite repositories and schema
    - [app/backend/src/credential-service.ts](../../app/backend/src/credential-service.ts) for issue/verify/revoke orchestration
    - [app/backend/src/audit.ts](../../app/backend/src/audit.ts) for audit logging
    - [app/backend/src/rate-limit.ts](../../app/backend/src/rate-limit.ts) for endpoint throttling
    - [app/backend/src/env-validation.ts](../../app/backend/src/env-validation.ts) for startup env checks
    - [app/backend/tests/env-validation.test.ts](../../app/backend/tests/env-validation.test.ts)

**Key Integration Points**:
- ChallengeManager: singleton, shared across requests
- AuthService: stateless, uses ChallengeManager
- CredentialVerifier: stateless
- UserService: singleton, shared user store
- Challenge TTL: 5 minutes (CHALLENGE_TTL_MS)
- Session TTL: 24 hours (SESSION_TTL_MS)
- Challenge replay: mark used immediately after verification

**Constraints**:
- No database (in-memory for v1)
- Single issuer
- JWT or simple token format (not cryptographically bound to DID yet)
- All DIDs and public keys come from wallet/issuer

**When Done**:
- Update "Completion Notes?" section below
- Run E2E test to verify wallet → backend → issuer integration
```

---

## Completion Notes?

After implementation, please fill out:

- [x] Challenges are created with proper TTL and nonces
- [x] Challenge expiration is enforced
- [x] Replay protection prevents reuse of same challenge
- [x] Signature verification works and matches wallet signing
- [x] DID and public key consistency check passes
- [x] Session tokens are issued and validated
- [x] Users are created and retrieved
- [x] Credentials can be verified with issuer public key
- [x] Authentication middleware works
- [x] Credential verification middleware works
- [x] E2E test passes (wallet + backend + issuer)
- [x] All unit tests pass
- [x] SQLite persistence enabled for users/sessions/credentials/revocations/audit
- [x] Credential revocation endpoint implemented and validated
- [x] Rate limiting applied to auth and credential endpoints
- [x] Environment validation runs at startup

**Known Issues or Decisions Made**:
- Runtime direct dist execution is not required for this project; standard runtime path is `npm run dev`.
- Credential revocation scope is local to backend persistence and intentionally not federated.
- Rate limiting uses in-memory buckets (sufficient for single-instance student deployment).

**Files Created**:
- [x] app/backend/src/challenge.ts
- [x] app/backend/src/auth.ts
- [x] app/backend/src/credentials.ts
- [x] app/backend/src/user.ts
- [x] app/backend/src/api.ts
- [x] app/backend/src/issuer-client.ts
- [x] app/backend/src/middleware.ts
- [x] app/backend/src/config.ts
- [x] app/backend/src/index.ts (updated)
- [x] app/backend/tests/auth.test.ts
- [x] app/backend/tests/e2e.test.ts
- [x] app/backend/src/storage.ts
- [x] app/backend/src/credential-service.ts
- [x] app/backend/src/audit.ts
- [x] app/backend/src/rate-limit.ts
- [x] app/backend/src/env-validation.ts
- [x] app/backend/tests/env-validation.test.ts

**Dependencies Added**:
- [x] Express.js
- [x] jsonwebtoken (JWT handling)
- [x] uuid (ID generation)
- [x] better-sqlite3 (SQLite persistence)
- [x] Jest (or equivalent)

**Integration Status**:
- [x] Wallet signing works with backend verification
- [x] Issuer credentials can be verified by backend
- [x] Session management works end-to-end
- [x] All three modules (wallet, issuer, app) communicate correctly
- [x] Credential lifecycle works end-to-end (issue -> verify -> revoke -> reject)
