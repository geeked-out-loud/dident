# Architecture

## High-Level Components

1. Identity Wallet (Client)
2. Relying Application (Forum)
3. Credential Issuer Service

---

## Identity Wallet

Responsibilities:
- Generate and manage identity (DID)
- Store credentials locally
- Sign authentication challenges
- Control data sharing

Constraints:
- Runs as web app or browser-based interface
- No secure hardware storage assumed
- Must simulate secure storage (localStorage/session)

---

## Relying Application (Forum)

Responsibilities:
- Request authentication
- Verify signatures
- Optionally verify credentials
- Maintain minimal user mapping

Constraints:
- Must not store sensitive identity data
- Only stores public identifiers (DID/public key)

---

## Credential Issuer

Responsibilities:
- Issue signed credentials
- Act as trusted authority (simulated)

Constraints:
- Single centralized issuer (for simplicity)
- No distributed trust network

---

## Data Flow

1. User creates identity → wallet
2. Issuer generates credential → wallet stores
3. App requests login → wallet signs challenge
4. App verifies → grants access

---

## System Contracts (v1)

### 1. DID Format

- Method: `did:dident`
- Shape: `did:dident:<idstring>`
- `idstring`: base58btc-encoded Ed25519 public key bytes
- Resolution rule (local): wallet derives DID directly from the public key; app re-derives and compares before trusting signatures

Example:
- `did:dident:6MkpTHR8VNsBxYAAWHut2Geadd6EfQf9f95oM8Q4jA8R`

### 2. Credential Schema (Verifiable Credential, simplified)

Required fields:
- `id` (string)
- `type` (array, must include `VerifiableCredential` and one domain type such as `ForumAccessCredential`)
- `issuer` (string DID for issuer)
- `issuanceDate` (ISO-8601)
- `credentialSubject` (object)
- `proof` (object signature block)

`credentialSubject` minimum:
- `id` (holder DID)
- `username` (string)
- `roles` (array of strings)

`proof` minimum:
- `type` = `Ed25519Signature2020`
- `created` (ISO-8601)
- `verificationMethod` (issuer key id)
- `proofPurpose` = `assertionMethod`
- `jws` (issuer signature)

### 3. Authentication Contract (Challenge-Response)

- App creates one-time nonce challenge with short TTL
- Wallet signs canonical challenge payload using holder private key
- App verifies signature and DID/public key consistency

---

## Monorepo Architecture (npm Workspaces)

### Why a Monorepo?

**Single Repository, Multiple Packages:**
```
dident/
├── shared/          ← Shared types, utils, constants (all packages depend on this)
├── wallet/          ← Identity & signing (client-side)
├── issuer/          ← Credential issuance (server)
├── app/
│   ├── backend/     ← Auth & verification (server)
│   └── frontend/    ← UI (browser)
```

### Benefits of This Structure

1. **Unified Type Safety**
   - All packages use the same `@dident/shared` types
   - Breaking a type contract fails immediately in all 5 packages
   - No version mismatch between packages (they're always in sync)
   - Changes to shared utilities automatically propagate

2. **Parallel Development**
   - Each team member (M, G, J, S) works on one package independently
   - No merge conflicts across packages (each edits their own `src/` folder)
   - Can build/test individual packages without touching others: `npm run build -w @dident/wallet`
   - Shared layer is locked first; downstream phases are unblocked

3. **Simplified Dependency Management**
   - All packages use same Node version, TypeScript version, Jest version
   - No duplicate `node_modules/` per package (single root `node_modules/`)
   - No `package-lock.json` version conflicts
   - Single `npm install` to set up entire dev environment

4. **Deterministic CI/CD**
   - One root `build` script that compiles all 5 packages in order
   - One root `test` script that runs tests across all packages
   - Same TypeScript compiler settings for all (`tsconfig.json` inheritance)
   - Reproducible outputs (same input always produces same build artifacts)

5. **Clear Module Boundaries**
   - Each package exports only what's in its `index.ts`
   - Cross-package communication restricted to `@dident/*` imports
   - Private modules (e.g., wallet's `crypto.ts`) stay private
   - Type system enforces boundaries

6. **Easy Onboarding**
   - New team members clone once repository and have everything
   - Single build/test/clean command for entire project
   - All phases visible in one place for reference
   - Clear phase documentation shows what to implement and where

### Why NOT Multiple Separate Repos?

| Problem | Single Repo Monorepo | Multiple Repos |
|---------|----------------------|-----------------|
| Type Safety | ✅ Single version of @dident/shared | ❌ Version mismatches in npm registry |
| Dependencies | ✅ One `node_modules/`, single versions | ❌ 5× `node_modules/`, potential conflicts |
| Coordination | ✅ One PR/commit for full feature | ❌ 5 PRs to coordinate, merge delays |
| Onboarding | ✅ One clone, one install | ❌ 5 clones, 5 installs, 5 setups |
| Refactoring | ✅ Rename utility → all uses update instantly | ❌ Must bump version in registry, wait for updates |
| Testing | ✅ Full integration in one build | ❌ Must publish each package to test integration |

### How This Works in Practice

**Shared Layer (Phase 1):**
```bash
# M completes shared/ with all utilities locked
npm run build && npm run test
→ Everything compiles, 16/16 tests pass ✅
```

**Wallet Phase (Phase 2):**
```bash
# G can immediately start because @dident/shared is locked
npm run build -w @dident/wallet
→ TypeScript finds types automatically via path mappings
→ Uses latest shared utilities without version bump
```

**Issuer Phase (Phase 3):**
```bash
# J works in parallel with G—both use same shared layer
npm run build -w @dident/issuer
→ Both import from @dident/shared (same version, always)
```

**Backend Phase (Phase 4):**
```bash
# S waits for G & J to complete their implementations
# Then integrates wallet + issuer in one shot
npm run build -w @dident/app-backend
→ Wallet signing works (G done)
→ Issuer API works (J done)
→ Integration happens cleanly
```

**Final Integration:**
```bash
npm run build && npm run test
→ All 5 packages compile
→ All tests pass
→ System is production-ready
```

### Trade-offs

**Monorepo Advantages:**
- ✅ Type safety
- ✅ Easy refactoring
- ✅ Simpler onboarding
- ✅ Deterministic builds

**Monorepo Challenges:**
- ⚠️ CI/CD config more complex (but we handle it)
- ⚠️ One package error can block builds (but enforces code quality)
- ⚠️ Not everyone knows TypeScript path mappings (documented in BUILD_AND_TEST.md)

For an academic project with 4 team members building tightly-coupled SSI components, the monorepo wins decisively: you get unified types, parallel development, and deterministic integration.

Verification must reject:
- expired challenge
- replayed `challengeId`
- signature mismatch
- DID/public key mismatch

### 4. Wallet <-> App Interaction Model

- Wallet and app are independent modules
- Interaction uses a wallet bridge contract (request/response messages)
- App never reads wallet private keys or mnemonic
- Wallet returns only:
  - authentication signature package
  - user-approved credential presentation

---

## Contract Ownership

- DID and signing primitives: wallet
- Credential issuance and proof signing: issuer
- Challenge lifecycle and verification policy: app backend
- Shared type definitions: shared module (optional but recommended)

---

## Trust Model

- Trust is based on:
  - Cryptographic signatures
  - Issuer authority (hardcoded for demo)

---

## Limitations

- No decentralized storage (IPFS not required initially)
- No multi-issuer trust network
- No revocation registry

## Repository Structure

The project is organized into three primary modules:

### 1. Wallet (Client Identity Layer)

Responsibilities:
- Identity generation (DID)
- Key management
- Credential storage
- Signing operations

Structure:
wallet/
├── app/                # UI layer (pages, components)
├── core/               # identity logic (DID, key handling)
├── credentials/        # credential storage & handling
├── crypto/             # signing & verification utilities
├── state/              # client-side state management
└── utils/              # helpers

---

### 2. Issuer Service

Responsibilities:
- Create and sign credentials
- Act as trusted authority

Structure:
issuer/
├── routes/             # API endpoints
├── controllers/        # request handling
├── services/           # credential generation logic
├── crypto/             # signing logic
├── models/             # credential schemas
└── config/             # environment setup

---

### 3. Relying Application (Forum)

Responsibilities:
- Authenticate users via wallet
- Verify credentials
- Provide application features (posts, interactions)

Structure:
app/
├── frontend/
│   ├── pages/          # Next.js routes
│   ├── components/     # UI components
│   ├── hooks/          # wallet interaction hooks
│   └── services/       # API calls
│
├── backend/
│   ├── routes/         # API routes
│   ├── controllers/    # logic handlers
│   ├── services/       # auth + verification logic
│   ├── models/         # DB schemas
│   └── middleware/     # request processing

---

### Shared (Optional)

shared/
├── types/              # shared interfaces
├── constants/          # common constants
└── utils/              # reusable utilities

---

## Constraints on Structure

- Must remain modular (wallet, issuer, app independent)
- No tight coupling between wallet and app
- Communication via defined APIs only

---

## Limitations

- Monorepo structure assumed for simplicity
- No microservices orchestration
- No distributed deployment