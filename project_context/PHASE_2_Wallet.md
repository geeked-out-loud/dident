# Phase 2: Wallet Implementation

**Status**: Depends on Phase 1  
**Duration**: ~4-5 hours  
**Complexity**: Moderate, self-contained

---

## Overview

Phase 2 implements the wallet module responsible for identity creation, key management, and cryptographic signing.

---

## What Happens in This Phase

1. **Key Generation Engine**
   - Generate Ed25519 key pairs
   - Create mnemonics for backup/recovery
   - Derive DIDs from public keys

2. **Wallet State Management**
   - Store generated identities locally
   - Store issued credentials
   - Manage UI state for user interactions

3. **Signing System**
   - Sign authentication challenges
   - Sign credential presentations
   - Verify signatures locally (for testing)

4. **Wallet Bridge API**
   - Create public interface for app to request signatures
   - Ensure private keys never leave the wallet
   - Return only public key + signature + algorithm

5. **Testing & Validation**
   - Unit tests for key generation
   - Integration tests with shared contracts
   - Mock app backend interactions

---

## Tasks

1. Create [wallet/src/crypto.ts](../../wallet/src/crypto.ts):
   - `generateKeyPair(): { publicKey: string; privateKey: string }`
   - `generateMnemonic(): string`
   - `derivePublicKeyFromMnemonic(mnemonic: string): string`
   - `signMessage(message: string, privateKey: string): string`
   - `verifySignature(message: string, signature: string, publicKey: string): boolean`

2. Create [wallet/src/identity.ts](../../wallet/src/identity.ts):
   - `createIdentity(mnemonic?: string): Identity`
   - `Identity` interface: { did: DidString; publicKey: string; mnemonic: string; credentials: VerifiableCredential[] }
   - Store identity in memory (localStorage-like for browser)

3. Create [wallet/src/bridge.ts](../../wallet/src/bridge.ts):
   - `requestSignature(challenge: AuthChallenge): AuthSignaturePackage`
   - Implement WalletBridge interface from wallet/src/index.ts
   - Never expose private keys or mnemonic to caller

4. Create [wallet/src/index.ts](../../wallet/src/index.ts):
   - Export public Wallet class with methods:
     - `createIdentity(mnemonic?: string): Promise<Identity>`
     - `getIdentity(): Promise<Identity>`
     - `signChallenge(challenge: AuthChallenge): Promise<AuthSignaturePackage>`
     - `storeCredential(credential: VerifiableCredential): Promise<void>`
     - `getCredentials(): Promise<VerifiableCredential[]>`

5. Create [wallet/tests/wallet.test.ts](../../wallet/tests/wallet.test.ts):
   - Test identity creation
   - Test DID derivation consistency
   - Test signing and verification
   - Test credential storage

---

## Success Criteria

- [ ] Can create a random Ed25519 key pair
- [ ] Can generate a mnemonic phrase
- [ ] DID is deterministic from public key
- [ ] Can sign a challenge and produce a valid signature
- [ ] Can verify own signatures
- [ ] Wallet never exposes private key to external callers
- [ ] Can store and retrieve credentials
- [ ] All tests pass

---

## Starter Prompt for Coding Agent

```
You are implementing Phase 2 of the DIDENT SSI platform.

**Your Role**: Build the wallet module for identity and cryptographic operations.

**Prerequisites**:
- Phase 1 (Shared) is complete
- You can import from shared/src/index.ts
- shared/src/utils.ts provides deriveDidFromPublicKey() and canonicalizeChallengePayload()

**What You Must Do**:

1. Create [wallet/src/crypto.ts](../../wallet/src/crypto.ts):
   - Use a library like libsodium.js or tweetnacl.js for Ed25519
   - Implement generateKeyPair(): { publicKey: string; privateKey: string }
     - Both keys must be base58btc encoded
   - Implement generateMnemonic(): string
     - Use bip39 library
     - Return 12-word mnemonic
   - Implement derivePublicKeyFromMnemonic(mnemonic: string): string
     - Derive Ed25519 public key from BIP39 seed
   - Implement signMessage(message: string, privateKey: string): string
     - Input: message string, base58btc-encoded private key
     - Output: base64url-encoded signature
     - Must be deterministic for same inputs
   - Implement verifySignature(message: string, signature: string, publicKey: string): boolean
     - Verify signature made with signMessage()

2. Create [wallet/src/identity.ts](../../wallet/src/identity.ts):
   - Define Identity interface:
     {
       did: DidString;
       publicKey: string;  // base58btc
       privateKey: string; // base58btc, NEVER expose
       mnemonic: string;   // NEVER expose
       credentials: VerifiableCredential[];
     }
   - Implement createIdentity(mnemonic?: string): Identity
     - If no mnemonic provided, generate one
     - Derive keys from mnemonic
     - Derive DID from public key using shared utility
     - Return new Identity
   - Implement simple in-memory storage for identity
     - In real app would use encrypted localStorage/IndexedDB
     - For now, just keep in memory

3. Create [wallet/src/bridge.ts](../../wallet/src/bridge.ts):
   - Implement WalletBridge interface:
     requestSignature(challenge: AuthChallenge): Promise<AuthSignaturePackage>
   - Take current identity's private key
   - Canonicalize challenge using shared utility
   - Sign canonical challenge
   - Return AuthSignaturePackage with:
     - did: identity.did
     - challengeId: challenge.challengeId
     - nonce: challenge.nonce
     - publicKey: identity.publicKey
     - algorithm: "Ed25519"
     - signature: base64url-encoded signature

4. Update [wallet/src/index.ts](../../wallet/src/index.ts):
   - Export Wallet class with public methods:
     - async createIdentity(mnemonic?: string): Promise<Identity>
     - async getIdentity(): Promise<Identity>
     - async signChallenge(challenge: AuthChallenge): Promise<AuthSignaturePackage>
     - async storeCredential(credential: VerifiableCredential): Promise<void>
     - async getCredentials(): Promise<VerifiableCredential[]>
   - Private methods for key derivation and storage
   - Single instance stored in memory

5. Create [wallet/tests/wallet.test.ts](../../wallet/tests/wallet.test.ts):
   - Use Jest or similar
   - Test createIdentity():
     - Creates valid DID
     - Mnemonic is returned
     - Can create multiple identities with different mnemonics
   - Test DID consistency:
     - Same mnemonic → same DID
     - Same public key → same DID (use shared utility directly)
   - Test signing:
     - Sign a challenge, get AuthSignaturePackage
     - Signature is base64url encoded
     - Can verify signature with public key
   - Test credential storage:
     - Store credential, retrieve it
   - Test that private key is never exposed

**Dependencies**:
- tweetnacl.js or similar for Ed25519: https://github.com/dchest/tweetnacl-js
- bip39 for mnemonics: https://github.com/trezor/bip39
- base-x for base58btc: https://github.com/cryptocoinjs/base-x

**Constraints**:
- No actual blockchain or distributed storage
- Private keys stay in wallet only
- All cryptography is local
- Must work in browser (web-based wallet)

**When Done**:
- Update "Completion Notes?" section below
- Verify wallet can sign challenges correctly
- Verify signatures can be verified independently
```

---

## Completion Notes?

After implementation, please fill out:

- [ ] Ed25519 key generation works
- [ ] Mnemonics are generated and can be used to derive keys
- [ ] DIDs are derived deterministically from public keys
- [ ] Challenges can be signed and signatures verified
- [ ] Private keys are never exposed through public methods
- [ ] Credentials can be stored and retrieved
- [ ] All tests pass
- [ ] Wallet can be instantiated and used independently

**Known Issues or Decisions Made**:
(Please document any deviations or design decisions here)

**Files Created**:
- [ ] wallet/src/crypto.ts
- [ ] wallet/src/identity.ts
- [ ] wallet/src/bridge.ts
- [ ] wallet/src/index.ts (updated)
- [ ] wallet/tests/wallet.test.ts

**Dependencies Added**:
- [ ] tweetnacl.js (or equivalent)
- [ ] bip39
- [ ] base-x
- [ ] Jest (or equivalent test framework)

**Next Phase Readiness**:
- [ ] Can Phase 4 (App Backend) start? (confirm wallet can sign challenges)
