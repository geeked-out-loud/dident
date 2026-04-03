# Phase 1: Shared Contracts & Infrastructure

**Status**: Prerequisite for all other phases  
**Duration**: ~2-3 hours  
**Complexity**: Atomic, foundational

---

## Overview

Phase 1 establishes the shared type contracts, utility functions, and test infrastructure that all other modules depend on.

---

## What Happens in This Phase

1. **Finalize shared contract types** from [shared/src/contracts.ts](../shared/src/contracts.ts)
   - Lock down `DidString`, `AuthChallenge`, `AuthSignaturePackage`, `VerifiableCredential` types
   - Add helper types for Ed25519 key representations
   - Ensure types are used consistently across imports

2. **Create shared utility functions**
   - Base58btc encoding/decoding
   - DID derivation helper (public key → DID)
   - Challenge canonicalization for signing
   - Timestamp validation utilities

3. **Setup shared constants**
   - Crypto algorithm identifiers
   - Default TTLs for challenges
   - Credential type identifiers
   - Error codes and messages

4. **Create test infrastructure**
   - Mock implementations for wallet, issuer, app backends
   - Helper functions for test data generation
   - Assertion utilities for cross-module validation

---

## Tasks

1. Extend [shared/src/contracts.ts](../shared/src/contracts.ts) with:
   - Complete type definitions
   - Export all types for use in other modules

2. Create [shared/src/utils.ts](../shared/src/utils.ts) with:
   - `deriveDidFromPublicKey(publicKey: string): DidString`
   - `canonicalizeChallengePayload(challenge: AuthChallenge): string`
   - `validateDIDFormat(did: string): boolean`
   - `validateTimestamp(iso8601: string): boolean`
   - Base58btc encode/decode functions

3. Create [shared/src/constants.ts](../shared/src/constants.ts) with:
   - Algorithm constants
   - TTL values
   - Type identifiers

4. Create [shared/src/test-helpers.ts](../shared/src/test-helpers.ts) with:
   - Sample DIDs, public keys, credentials
   - Challenge and signature generation for testing

---

## Success Criteria

- [ ] All TypeScript files compile without errors
- [ ] All contract types are exported from `shared/src/index.ts`
- [ ] DID derivation is deterministic (same key → same DID every time)
- [ ] Challenge canonicalization is deterministic (same challenge → same payload)
- [ ] Test helpers generate valid test data

---

## Starter Prompt for Coding Agent

```
You are implementing Phase 1 of the DIDENT SSI platform initialization.

**Your Role**: Establish the shared contract layer that all modules depend on.

**What You Must Do**:

1. Complete [shared/src/contracts.ts](../shared/src/contracts.ts):
   - Ensure DidString, AuthChallenge, AuthSignaturePackage, VerifiableCredential 
     types are exportable and used in all other modules
   - Add Ed25519 key pair types
   - All types must be TypeScript interfaces/types, no implementations yet

2. Create [shared/src/utils.ts](../shared/src/utils.ts):
   - Implement deriveDidFromPublicKey(publicKey: string): DidString
     - Input: base58btc-encoded Ed25519 public key
     - Output: did:dident:<base58btc(publicKey)>
     - Must be deterministic
   - Implement canonicalizeChallengePayload(challenge: AuthChallenge): string
     - Canonical JSON serialization (sorted keys, no whitespace)
     - Must be deterministic
   - Implement validateDIDFormat(did: string): boolean
   - Implement validateTimestamp(iso8601: string): boolean
   - Implement base58btc encoding/decoding functions

3. Create [shared/src/constants.ts](../shared/src/constants.ts):
   - Export ALGORITHM = "Ed25519"
   - Export CHALLENGE_TTL_MS = 300000 (5 minutes)
   - Export CREDENTIAL_TYPES = ["VerifiableCredential", "ForumAccessCredential"]
   - Export PROOF_TYPE = "Ed25519Signature2020"

4. Create [shared/src/test-helpers.ts](../shared/src/test-helpers.ts):
   - Export generateSampleDid(): DidString
   - Export generateSamplePublicKey(): string
   - Export generateSampleChallenge(): AuthChallenge
   - Export generateSampleCredential(): VerifiableCredential

5. Create [shared/src/index.ts](../shared/src/index.ts):
   - Re-export all types from contracts.ts
   - Re-export all functions from utils.ts
   - Re-export all constants from constants.ts

**Constraints**:
- No cryptographic implementation yet (no actual Ed25519 signing)
- Only type definitions and utility functions
- Test helpers must use mock data, never real keys
- All code must be TypeScript

**When Done**:
- Update "Completion Notes?" section below
- Verify that importing from shared/src/index.ts works in all modules
```

---

## Completion Notes?

After implementation, please fill out:

- [ ] All TypeScript files in `shared/src/` compile without errors
- [ ] `shared/src/index.ts` exports all types and functions used by wallet, issuer, and app
- [ ] DID derivation is deterministic (tested with multiple sample keys)
- [ ] Challenge canonicalization is deterministic (tested with multiple samples)
- [ ] Test helpers generate valid sample data
- [ ] No cryptographic code implemented yet (only types and utilities)

**Known Issues or Decisions Made**:
(Please document any deviations or design decisions here)

**Files Created**:
- [ ] shared/src/contracts.ts (updated)
- [ ] shared/src/utils.ts (new)
- [ ] shared/src/constants.ts (new)
- [ ] shared/src/test-helpers.ts (new)
- [ ] shared/src/index.ts (new)

**Next Phase Readiness**:
- [ ] Can Phase 2 (Wallet) start? (confirm types are stable)
- [ ] Can Phase 3 (Issuer) start? (confirm types are stable)
