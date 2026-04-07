# Build & Test Guide

## Quick Start

```bash
# Install dependencies
npm install

# Build all packages (TypeScript project references)
npm run build

# Run all tests
npm run test

# Start issuer + backend demo services
npm run dev

# Clean all build outputs
npm run clean
```

---

## What Does a Good State Look Like?

### ✅ All Packages Build Successfully
```
> dident@1.0.0 build
> tsc -b
```

**Expected:** No errors, and package outputs are updated through project references.

---

### ✅ All Tests Pass
```
 PASS  shared/tests/index.test.ts
 PASS  wallet/tests/wallet.test.ts
 PASS  issuer/tests/issuer.test.ts
 PASS  app/backend/tests/auth.test.ts
 PASS  app/backend/tests/e2e.test.ts
 PASS  app/backend/tests/env-validation.test.ts
```

**Expected:** All suites pass with no failures.

---

### ✅ No TypeScript Errors
```bash
npm run build    # Should have ZERO errors
```

**Red Flags:** Any `error TS****:` messages mean something is broken.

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

# Start only backend
npm run dev -w @dident/app-backend

# Start only issuer
npm run dev -w @dident/issuer
```

---

## Troubleshooting

### "Cannot find module '@dident/shared'"
- Run `npm install` in root
- Verify package references build completed (`npm run build`)
- Restart your IDE/editor

### "File not under rootDir"
- This usually means `tsconfig.json` has conflicting `include`/`exclude` patterns
- Verify package `rootDir` is package-local and project references are correct
- Verify imports come from package entrypoints, not deep source paths where avoidable

### Build succeeds but tests fail
- Make sure you're using the same Node version everywhere
- Try `npm run clean && npm install && npm run build && npm run test`

### "dist/ folder still has old files"
- Run `npm run clean` to remove all build artifacts
- Then `npm run build` to rebuild fresh

### "node app/backend/dist/index.js" fails with ESM module resolution
- Use dev mode entrypoint instead: `npm run dev` (or package-level dev scripts)
- The current workflow is TypeScript-first runtime via `tsx`

---

## What Each Team Member Should Do

| Phase | Member | Commands | Expected Output |
|-------|--------|----------|-----------------|
| 1 (Shared) | M | `npm run build && npm test` | ✅ Shared tests pass |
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
