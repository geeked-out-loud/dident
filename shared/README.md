# @dident/shared

Shared types, utilities, and constants for the DIDENT SSI platform.

## Contents

- **types/contracts**: Edge cases, exports all TypeScript interfaces
  - `DidString` - DID type (`did:dident:...`)
  - `AuthChallenge` - Login challenge structure
  - `AuthSignaturePackage` - Signed challenge package
  - `VerifiableCredential` - Credential schema
  - Plus helpers for key pairs, subjects, proofs

- **utils**: Common functions used by all modules
  - `deriveDidFromPublicKey()` - Generate DID from Ed25519 key
  - `canonicalizeChallengePayload()` - Deterministic JSON for signing
  - `validateDidFormat()`, `validateTimestamp()` - Validation utilities
  - Base58btc encoding/decoding

- **constants**: Shared configuration
  - `ALGORITHM = "Ed25519"`
  - `CHALLENGE_TTL_MS = 300000` (5 min)
  - `SESSION_TTL_MS = 86400000` (24 hr)
  - Error codes

- **test-helpers**: Mock data generators
  - `generateSampleDid()`
  - `generateSampleChallenge()`
  - `generateSampleCredential()`

## Usage

```typescript
import { 
  DidString, 
  deriveDidFromPublicKey, 
  canonicalizeChallengePayload,
  generateSampleChallenge 
} from '@dident/shared';
```

## Building

```bash
npm run build -w @dident/shared
```

## Testing

```bash
npm test
```

All 16 tests must pass before other modules can use this.
