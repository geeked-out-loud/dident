# @dident/wallet

DIDENT Wallet - Client-side identity creation, key management, and signing.

## Responsibilities

- Generate Ed25519 key pairs
- Create mnemonics for key backup/recovery
- Derive DIDs from public keys
- Sign authentication challenges
- Store verifiable credentials locally
- Never expose private keys to external modules

## Key Modules (Phase 2)

- **crypto.ts**: Ed25519 key generation, signing, verification
- **identity.ts**: Identity creation and storage
- **bridge.ts**: Public interface for app to request signatures
- **tests/**: Wallet unit and integration tests

## Building

```bash
npm run build -w @dident/wallet
```

## Testing

```bash
npm run test -w @dident/wallet
```

## Phase 2 Tasks

See [PHASE_2_Wallet.md](../project_context/PHASE_2_Wallet.md) for detailed implementation guide.

### Starter Prompt

Copy the "Starter Prompt for Coding Agent" from PHASE_2_Wallet.md and run it in your coding agent.

### What You Need to Implement

1. **crypto.ts** - Ed25519 signing primitives
2. **identity.ts** - DID and key management
3. **bridge.ts** - Public wallet API
4. **index.ts** - Export public interface
5. **tests/wallet.test.ts** - Unit tests

### Success Criteria

- Can create random Ed25519 key pairs
- Can generate mnemonics
- DIDs are deterministic from keys
- Can sign challenges and verify signatures
- Private keys never exposed
- All tests pass

## Dependencies

- `@dident/shared` (types and utils)
- `tweetnacl.js` (Ed25519)
- `bip39` (mnemonics)
