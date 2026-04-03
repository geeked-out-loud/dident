# Data Pipeline

## Identity Creation Flow

Input:
- User triggers identity creation

Output:
- DID (derived from public key)
- Public/Private key pair
- Mnemonic (backup)

Contract:
- Algorithm: Ed25519 keypair
- DID format: `did:dident:<base58btc(publicKey)>`
- Wallet must never expose private key or mnemonic to external modules

Storage:
- Private key → client only
- Public key → shared when required

---

## Authentication Flow

1. App backend creates challenge
2. Wallet signs canonical challenge message
3. App backend verifies signature and challenge integrity

Challenge contract:
- Request (`app -> app-backend`): `{ did }`
- Response (`app-backend -> app`):
	- `challengeId` (string)
	- `nonce` (string, cryptographically random)
	- `did` (string)
	- `domain` (string)
	- `issuedAt` (ISO-8601)
	- `expiresAt` (ISO-8601)

Signature package contract (`wallet -> app`):
- `did` (string)
- `challengeId` (string)
- `nonce` (string)
- `publicKey` (base58btc)
- `algorithm` = `Ed25519`
- `signature` (base64url)

Verification rules:
- Challenge not expired
- `challengeId` unused (anti-replay)
- DID re-derived from `publicKey` matches `did`
- Signature valid against canonical challenge payload

Output:
- Authentication success/failure

---

## Credential Issuance Flow

1. Issuer creates credential
2. Signs credential
3. Sends to wallet

Credential contract:
- `id`: string
- `type`: [`VerifiableCredential`, `ForumAccessCredential`]
- `issuer`: issuer DID
- `issuanceDate`: ISO-8601
- `credentialSubject`:
	- `id`: holder DID
	- `username`: string
	- `roles`: string[]
- `proof`:
	- `type`: `Ed25519Signature2020`
	- `created`: ISO-8601
	- `verificationMethod`: issuer key id
	- `proofPurpose`: `assertionMethod`
	- `jws`: signature value

Output:
- Credential stored in wallet

---

## Credential Verification Flow

1. App requests credential
2. Wallet shares selected fields
3. App verifies signature

Verification checks:
- Issuer DID is trusted (single configured issuer in v1)
- Credential proof signature verifies against issuer public key
- Credential subject DID matches authenticated DID when required by route
- Optional expiration check if `expirationDate` is present

Output:
- Trust decision (valid/invalid)

---

## Constraints

- No streaming or real-time pipeline
- All flows are request-response
- No external data dependencies
- Wallet, issuer, and app communicate only via documented contracts

---

## Limitations

- No credential revocation
- No expiration enforcement initially
- No privacy-preserving proofs (ZK)