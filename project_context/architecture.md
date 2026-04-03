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