# @dident/issuer

DIDENT Issuer - Credential issuance and signing service.

## Responsibilities

- Manage issuer identity (DID + key pair)
- Create and sign verifiable credentials
- Expose HTTP API for credential issuance
- Validate credential schemas
- Act as trusted authority

## Key Modules (Phase 3)

- **issuer.ts**: Credential generation and signing
- **crypto.ts**: Signing and verification primitives
- **api.ts**: Express HTTP endpoints
- **config.ts**: Issuer configuration
- **tests/**: Issuer unit and API tests

## Building

```bash
npm run build -w @dident/issuer
npm run dev -w @dident/issuer  # Start HTTP server
```

## Testing

```bash
npm run test -w @dident/issuer
```

## Phase 3 Tasks

See [PHASE_3_Issuer.md](../project_context/PHASE_3_Issuer.md) for detailed implementation guide.

### Starter Prompt

Copy the "Starter Prompt for Coding Agent" from PHASE_3_Issuer.md and run it in your coding agent.

### What You Need to Implement

1. **issuer.ts** - `Issuer` class for credential creation
2. **crypto.ts** - Credential signing and verification
3. **api.ts** - `POST /credentials` HTTP endpoint
4. **config.ts** - Issuer DID and keys
5. **index.ts** - Export public interface
6. **tests/issuer.test.ts** - Unit and API tests

### Success Criteria

- Can create and sign VerifiableCredentials
- Credentials contain all required fields
- Credentials have valid Ed25519 signatures
- Signatures can be verified externally
- HTTP API endpoint works
- All tests pass

## Server

**Default port**: 3001

**Endpoints**:
- `POST /credentials` - Issue credential

## Dependencies

- `@dident/shared` (types and utils)
- `tweetnacl.js` (Ed25519)
- `express` (HTTP server)
- `uuid` (credential IDs)
