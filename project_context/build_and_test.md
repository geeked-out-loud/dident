# Build & Test Guide

## Quick Start

```bash
# Install dependencies
npm install

# Build all packages
npm run build

# Run all tests
npm run test

# Clean all build outputs
npm run clean
```

---

## What Does a Good State Look Like?

### ✅ All Packages Build Successfully
```
> @dident/shared@1.0.0 build
> tsc

> @dident/wallet@1.0.0 build
> tsc

> @dident/issuer@1.0.0 build
> tsc

> @dident/app-backend@1.0.0 build
> tsc

> @dident/app-frontend@1.0.0 build
> tsc
```

**Expected:** No errors, just compilation output for each package.

---

### ✅ All Tests Pass
```
 PASS  shared/tests/index.test.ts
  Base58btc Encoding
    √ encodeBase58btc and decodeBase58btc are inverse operations
    √ encodeBase58btc handles zero bytes
  DID Derivation
    √ deriveDidFromPublicKey creates valid did:dident format
    √ deriveDidFromPublicKey is deterministic
    √ validateDidFormat accepts valid DIDs
    √ validateDidFormat rejects invalid DIDs
  Challenge Canonicalization
    √ canonicalizeChallengePayload produces deterministic output
    √ canonicalizeChallengePayload is valid JSON
    √ canonicalizeChallengePayload sorts keys
  Timestamp Validation
    √ validateTimestamp accepts valid ISO-8601 timestamps
    √ validateTimestamp rejects invalid timestamps
    √ isTimestampExpired correctly identifies expired timestamps
  Test Helpers
    √ generateSampleDid creates valid DIDs
    √ generateSampleChallenge creates valid challenges
    √ generateSampleSignaturePackage creates valid packages
    √ generateSampleCredential creates valid credentials

Test Suites: 1 passed, 1 total
Tests:       16 passed, 16 total
```

**Expected:** 16/16 tests pass. No failures.

---

### ✅ No TypeScript Errors
```bash
npm run build    # Should have ZERO errors
```

**Red Flags:** Any `error TS****:` messages mean something is broken.

---

### ✅ No Compilation Artifacts in Source Code
```
shared/src/          ← Only .ts files here (no .js, .d.ts)
wallet/src/          ← Only .ts files here
issuer/src/          ← Only .ts files here
app/backend/src/     ← Only .ts files here
app/frontend/src/    ← Only .ts files here
```

**Red Flag:** If you see `.js` or `.d.ts` files in `src/`, something is misconfigured. Run `npm run clean` and rebuild.

---

### ✅ Each Package Has Output in dist/
```
shared/dist/
├── contracts.d.ts, .d.ts.map, .js
├── utils.d.ts, .d.ts.map, .js
├── constants.d.ts, .d.ts.map, .js
├── test-helpers.d.ts, .d.ts.map, .js
└── index.d.ts, .d.ts.map, .js

wallet/dist/          ← Same structure
issuer/dist/          ← Same structure
app/backend/dist/     ← Same structure
app/frontend/dist/    ← Same structure
```

**Expected:** Each package only generates output in its own `dist/` folder.

---

## Per-Package Builds

Build and test a single package:

```bash
# Build only shared
npm run build -w @dident/shared

# Test only shared
npm run test -w @dident/shared

# Clean only issuer
npm run clean -w @dident/issuer
```

---

## Troubleshooting

### "Cannot find module '@dident/shared'"
- Run `npm install` in root
- Verify `tsconfig.json` has path mappings for `@dident/*`
- Restart your IDE/editor

### "File not under rootDir"
- This usually means `tsconfig.json` has conflicting `include`/`exclude` patterns
- Each package's `tsconfig.json` should NOT have `include` or `exclude`—let the root define them
- Verify per-package configs only have `"extends": "../tsconfig.json"` and `"outDir"`

### Build succeeds but tests fail
- Make sure you're using the same Node version everywhere
- Try `npm run clean && npm install && npm run build && npm run test`

### "dist/ folder still has old files"
- Run `npm run clean` to remove all build artifacts
- Then `npm run build` to rebuild fresh

---

## What Each Team Member Should Do

| Phase | Member | Commands | Expected Output |
|-------|--------|----------|-----------------|
| 1 (Shared) | M | `npm run build && npm test` | ✅ All 16 tests pass |
| 2 (Wallet) | G | `npm run build -w @dident/wallet && npm test -w @dident/wallet` | ✅ Wallet tests pass |
| 3 (Issuer) | J | `npm run build -w @dident/issuer && npm test -w @dident/issuer` | ✅ Issuer tests pass |
| 4 (Backend) | S | `npm run build -w @dident/app-backend && npm test -w @dident/app-backend` | ✅ Backend tests pass |

---

## Development Workflow

1. **Start work on your phase:**
   ```bash
   git checkout -b phase-X-implementation
   ```

2. **Write code in `src/`:**
   - Implement interfaces defined in the phase doc
   - Keep determinism in mind (same input → same output)
   - Use types from `@dident/shared`

3. **Write tests in `tests/`:**
   ```bash
   # Run your tests continuously
   npm run test -w @dident/{phase-package} --watch
   ```

4. **Before commit, verify clean state:**
   ```bash
   npm run build && npm run test
   ```

5. **Commit when all tests pass:**
   ```bash
   git add .
   git commit -m "Phase X: [feature description]"
   ```

---

## CI/CD Mindset

Every commit should leave the repo in a state where:
- ✅ All 5 packages compile
- ✅ All tests pass
- ✅ No TypeScript errors
- ✅ No artifacts in `src/` directories
- ✅ `.gitignore` prevents committing `node_modules/`, `dist/`, or build artifacts

This is how you prevent "works on my machine" problems.
