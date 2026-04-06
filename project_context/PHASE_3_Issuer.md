# Phase 3: Issuer Service

**Status**: ✅ COMPLETE (Implemented locally, 2026-04-06)  
**Duration**: ~3-4 hours  
**Complexity**: Moderate, independent scope

---

## Overview

Phase 3 implements the issuer service responsible for creating and signing verifiable credentials that can be stored in wallets and verified by applications.

---

## What Happens in This Phase

1. **Issuer Identity Setup**
   - Create issuer's own DID and key pair
   - Store issuer credentials securely
   - Expose issuer's public key for verification

2. **Credential Generation**
   - Accept credential subject data
   - Create credential JSON structure
   - Sign credential with issuer's private key

3. **Credential Schema Enforcement**
   - Validate credential subject data
   - Ensure all required fields present
   - Match contract schema from [project_context/data_pipeline.md](../data_pipeline.md)

4. **Issuer REST API**
   - Expose HTTP endpoint for credential issuance
   - Accept subject DID, username, roles
   - Return signed credential

5. **Testing & Validation**
   - Unit tests for credential generation
   - Integration tests with shared contracts
   - Verify signatures can be checked by external parties

---

## Tasks

1. Create [issuer/src/issuer.ts](../../issuer/src/issuer.ts):
   - `class Issuer`
   - `constructor(issuerDid: DidString, issuerPrivateKey: string)`
   - `issueCredential(subjectDid: DidString, username: string, roles: string[]): VerifiableCredential`
   - Sign credential and embed proof
   - Return complete VerifiableCredential

2. Create [issuer/src/crypto.ts](../../issuer/src/crypto.ts):
   - `signCredential(credentialPayload: object, privateKey: string): string`
   - `verifyCredentialSignature(credential: VerifiableCredential, issuerPublicKey: string): boolean`
   - Reuse logic from wallet or create shared crypto layer

3. Create [issuer/src/api.ts](../../issuer/src/api.ts):
   - `POST /credentials` endpoint
   - Request body: `{ subjectDid: string; username: string; roles: string[] }`
   - Response: `VerifiableCredential`
   - Error handling for invalid inputs

4. Create [issuer/src/index.ts](../../issuer/src/index.ts):
   - Export Issuer class
   - Export API setup function
   - Support standalone HTTP server or integration with app backend

5. Create [issuer/tests/issuer.test.ts](../../issuer/tests/issuer.test.ts):
   - Test credential creation
   - Test credential schema compliance
   - Test signature verification
   - Test issuer public key exposure
   - Test API endpoint

---

## Success Criteria

- [x] Can create a VerifiableCredential with required fields
- [x] Credential proof is a valid Ed25519 signature
- [x] Credentials can be verified using issuer's public key
- [x] API endpoint accepts valid requests and rejects invalid ones
- [x] Multiple credentials have unique IDs and timestamps
- [x] Issuer's public key can be retrieved for verification

---

## Starter Prompt for Coding Agent

```
You are implementing Phase 3 of the DIDENT SSI platform.

**Your Role**: Build the issuer service that creates and signs verifiable credentials.

**Prerequisites**:
- Phase 1 (Shared) is complete
- You can import from shared/src/index.ts
- shared/src/utils.ts provides canonicalization and validation functions
- You can reuse crypto functions from wallet or create a shared module

**What You Must Do**:

1. Create [issuer/src/issuer.ts](../../issuer/src/issuer.ts):
   - Define Issuer class:
     {
       issuerDid: DidString;
       issuerPublicKey: string;  // base58btc, can be public
       issuerPrivateKey: string; // base58btc, keep private
     }
   - Implement issueCredential(subjectDid: DidString, username: string, roles: string[]): VerifiableCredential
     - Generate unique ID for credential (UUID)
     - Create credential JSON:
       {
         id: uuid,
         type: ["VerifiableCredential", "ForumAccessCredential"],
         issuer: this.issuerDid,
         issuanceDate: new Date().toISOString(),
         credentialSubject: {
           id: subjectDid,
           username: username,
           roles: roles
         },
         proof: {
           type: "Ed25519Signature2020",
           created: new Date().toISOString(),
           verificationMethod: this.issuerDid + "#key-1",
           proofPurpose: "assertionMethod",
           jws: <signature to be filled>
         }
       }
     - Sign the credential payload
     - Embed signature in proof.jws
     - Return complete credential

2. Create [issuer/src/crypto.ts](../../issuer/src/crypto.ts):
   - Implement signCredential(credentialPayload: object, privateKey: string): string
     - Input: credential object (without proof.jws yet), issuer private key
     - Canonicalize credential using shared utility
     - Sign canonical form
     - Return base64url-encoded signature for proof.jws
   - Implement verifyCredentialSignature(credential: VerifiableCredential, issuerPublicKey: string): boolean
     - Extract credential without proof
     - Canonicalize it
     - Verify proof.jws signature using issuer public key
   - Use tweetnacl.js or shared crypto from wallet

3. Create [issuer/src/api.ts](../../issuer/src/api.ts):
   - Create Express/FastAPI endpoint or similar:
     POST /credentials
     Request: { subjectDid: string; username: string; roles: string[] }
     Response: VerifiableCredential
   - Validate request:
     - subjectDid matches DID format
     - username is non-empty string
     - roles is array of strings
   - Call Issuer.issueCredential()
   - Return 200 with credential or 400 with error

4. Create [issuer/src/config.ts](../../issuer/src/config.ts):
   - Export ISSUER_DID constant
   - Export ISSUER_PUBLIC_KEY constant
   - Export ISSUER_PRIVATE_KEY constant (NEVER commit to git in real app)
   - For phase 3, generate these on startup or load from env

5. Update [issuer/src/index.ts](../../issuer/src/index.ts):
   - Export Issuer class
   - Export setupIssuerAPI(app, issuer): void for Express app
   - Create and export default issuer instance

6. Create [issuer/tests/issuer.test.ts](../../issuer/tests/issuer.test.ts):
   - Test Issuer instantiation
   - Test issueCredential():
     - Creates credential with all required fields
     - Credential ID is unique each time
     - Timestamps are ISO-8601
     - Subject matches input
   - Test credential signature:
     - Signature is base64url encoded
     - Signature can be verified with issuer public key
     - Wrong public key fails verification
   - Test API endpoint:
     - POST with valid data returns 200 + credential
     - POST with invalid data returns 400
     - Returned credential is properly signed

**Architecture Note**:
- Issuer can run as standalone service or embedded in app backend
- For phase 3, assume standalone
- Phase 4 (App Backend) will integrate with issuer

**Constraints**:
- No blockchain or distributed trust
- Single issuer for v1
- Credentials stored in wallet only (issuer doesn't persist)
- All signing is Ed25519

**When Done**:
- Update "Completion Notes?" section below
- Verify credentials can be signed and verified independently
- Ensure API is callable from other services
```

---

## Completion Notes?

After implementation, please fill out:

- [x] Issuer can issue VerifiableCredentials
- [x] Credentials contain all required fields per schema
- [x] Credentials are validly signed with Ed25519
- [x] Credentials can be verified using issuer's public key
- [x] API endpoint works and enforces schema validation
- [x] Multiple credentials are unique (IDs and timestamps differ)
- [x] Issuer's public key is retrievable
- [x] All tests pass

**Known Issues or Decisions Made**:
- Stable canonical signing payload implemented with recursive key sorting to ensure deterministic signatures.
- Issuer timestamp generation is monotonic per issuer instance so back-to-back credentials have unique issuance/proof timestamps.
- Runtime key material can be supplied through `ISSUER_PRIVATE_KEY`, `ISSUER_PUBLIC_KEY`, and `ISSUER_DID`, otherwise generated at startup for development.

**Files Created**:
- [x] issuer/src/issuer.ts
- [x] issuer/src/crypto.ts
- [x] issuer/src/api.ts
- [x] issuer/src/config.ts
- [x] issuer/src/index.ts (updated)
- [x] issuer/tests/issuer.test.ts

**Dependencies Added**:
- [x] Express or similar HTTP framework
- [x] tweetnacl.js (or equivalent)
- [x] Jest (or equivalent test framework)

**Next Phase Readiness**:
- [x] Can Phase 4 (App Backend) start? (confirm issuer API works)
- [x] Is issuer public key easily retrievable by other services?
