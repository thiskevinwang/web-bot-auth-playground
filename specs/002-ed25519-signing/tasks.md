# Tasks: Ed25519 Signing

**Feature**: Ed25519 Signing Migration  
**Branch**: `002-ed25519-signing`  
**Input**: Design documents from `/specs/002-ed25519-signing/`  
**Prerequisites**: plan.md, research.md, data-model.md, contracts/, quickstart.md

## Overview

This task list implements the migration from HMAC-SHA256 to Ed25519 asymmetric signing. The implementation updates 3 core files and documentation, maintaining zero dependencies and RFC9421 compliance.

**Tech Stack**: TypeScript 5.3+ / Bun 1.1+ (zero dependencies)  
**Project Type**: Single (monolithic TypeScript project)  
**Files Modified**: 3 source files, 2 documentation files

## Format: `[ID] [P?] Description`
- **[P]**: Can run in parallel (different files, no dependencies)
- All file paths are relative to repository root

---

## Phase 3.1: Setup & Key Generation

### ✅ T001: Create key generation utility script [COMPLETED]
**File**: `scripts/generate-keys.ts` (new file)

**Description**: Create a standalone script to generate Ed25519 key pairs for development and testing.

**Changes**:
- Create `scripts/` directory if not exists
- New file `scripts/generate-keys.ts`
- Use `crypto.generateKeyPairSync('ed25519')` to generate key pair
- Export keys in PEM format (PKCS#8 private, SPKI public)
- Print both keys to console with clear labels
- Add usage instructions in output

**Implementation**:
```typescript
import { generateKeyPairSync } from 'crypto';

const { publicKey, privateKey } = generateKeyPairSync('ed25519', {
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' }
});

console.log('=== ED25519 KEY PAIR GENERATED ===\n');
console.log('PRIVATE KEY (Client - keep secret):');
console.log(privateKey);
console.log('\nPUBLIC KEY (Server):');
console.log(publicKey);
console.log('\nAdd to .env file:');
console.log(`ED25519_PRIVATE_KEY="${privateKey.replace(/\n/g, '\\n')}"`);
console.log(`ED25519_PUBLIC_KEY="${publicKey.replace(/\n/g, '\\n')}"`);
```

**Acceptance Criteria**:
- Script generates valid Ed25519 key pair
- Keys exported in PEM format
- Clear instructions for .env configuration
- Runnable via: `bun run scripts/generate-keys.ts`

**Validation**: Generate keys and verify PEM format with headers/footers

---

### ✅ T002: Update environment configuration template [COMPLETED]
**File**: `.env.example`

**Description**: Replace HMAC_SECRET with Ed25519 key variables in the environment template.

**Changes**:
- Remove: `HMAC_SECRET=...`
- Add: `ED25519_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----"`
- Add: `ED25519_PUBLIC_KEY="-----BEGIN PUBLIC KEY-----\n...\n-----END PUBLIC KEY-----"`
- Add comments explaining how to generate keys

**Implementation**:
```bash
# Ed25519 Keys for HTTP Message Signatures
# Generate with: bun run scripts/generate-keys.ts

# Client: Private key for signing requests (PKCS#8 PEM format)
ED25519_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nMC4CAQAwBQYDK2VwBCIEI...(your key here)...\n-----END PRIVATE KEY-----"

# Server: Public key for verifying signatures (SPKI PEM format)  
ED25519_PUBLIC_KEY="-----BEGIN PUBLIC KEY-----\nMCowBQYDK2VwAyEA...(your key here)...\n-----END PUBLIC KEY-----"
```

**Acceptance Criteria**:
- .env.example contains Ed25519 key placeholders
- Comments explain key generation process
- Clear format for multi-line PEM strings

**Validation**: Copy to .env and verify format is parseable

---

## Phase 3.2: Core Implementation

### ✅ T003: Update signRequest() for Ed25519 signing [COMPLETED]
**File**: `src/lib/signature.ts`

**Description**: Replace HMAC-SHA256 signing with Ed25519 signature generation in the `signRequest()` function.

**Changes**:
- Import: Add `import { sign, KeyObject } from 'crypto';`
- Function signature: `signRequest(signatureBase: string, privateKey: KeyObject): string`
- Remove: `createHmac('sha256', secret)` logic
- Add: `sign(null, Buffer.from(signatureBase), privateKey)`
- Return: Base64-encoded signature (64 bytes → 88 chars)

**Implementation**:
```typescript
/**
 * Generate Ed25519 signature from signature base
 * Returns base64-encoded signature (64 bytes)
 */
export function signRequest(signatureBase: string, privateKey: KeyObject): string {
  const signatureBuffer = sign(null, Buffer.from(signatureBase), privateKey);
  return signatureBuffer.toString('base64');
}
```

**Acceptance Criteria**:
- Function accepts KeyObject instead of Buffer
- Uses Ed25519 algorithm (crypto.sign with null hash)
- Returns base64 string (88 characters for Ed25519)
- No HMAC code remains

**Validation**: Quickstart Scenario 3 (Client signs GET request)

**Dependencies**: None (can run first)

---

### ✅ T004: Update verifySignature() for Ed25519 verification [COMPLETED]
**File**: `src/lib/signature.ts`

**Description**: Replace HMAC-SHA256 verification with Ed25519 signature verification in the `verifySignature()` function.

**Changes**:
- Import: Add `import { verify, KeyObject } from 'crypto';`
- Function signature: `verifySignature(signatureBase: string, receivedSignature: string, publicKey: KeyObject): boolean`
- Remove: HMAC-based signature comparison logic
- Add: `verify(null, Buffer.from(signatureBase), publicKey, signatureBuffer)`
- Return: Boolean result from crypto.verify()

**Implementation**:
```typescript
/**
 * Verify Ed25519 signature matches expected signature
 * Returns true if valid, false otherwise
 */
export function verifySignature(
  signatureBase: string,
  receivedSignature: string,
  publicKey: KeyObject
): boolean {
  const signatureBuffer = Buffer.from(receivedSignature, 'base64');
  return verify(
    null, 
    Buffer.from(signatureBase), 
    publicKey, 
    signatureBuffer
  );
}
```

**Acceptance Criteria**:
- Function accepts KeyObject instead of Buffer
- Uses Ed25519 algorithm (crypto.verify with null hash)
- Returns boolean (no throw on invalid signature)
- No HMAC code remains

**Validation**: Quickstart Scenario 3 (Server verifies signature)

**Dependencies**: None (different function than T003)

---

### ✅ T005: [P] Update client.ts for Ed25519 private key loading [COMPLETED]
**File**: `src/client.ts`

**Description**: Update client to load Ed25519 private key from environment and use it for signing requests.

**Changes**:
- Import: Add `import { createPrivateKey, KeyObject } from 'crypto';`
- Replace: `const HMAC_SECRET = Bun.env.HMAC_SECRET;` → `const ED25519_PRIVATE_KEY = Bun.env.ED25519_PRIVATE_KEY;`
- Update error message: Reference ED25519_PRIVATE_KEY and key generation script
- Add key loading: `const privateKey = createPrivateKey(ED25519_PRIVATE_KEY);`
- Add validation: Check `privateKey.asymmetricKeyType === 'ed25519'`
- Update `signRequest()` call: Pass `privateKey` instead of `secret`
- Update algorithm in SignatureInput: `algorithm: "ed25519"` (was "hmac-sha256")

**Implementation**:
```typescript
const ED25519_PRIVATE_KEY = Bun.env.ED25519_PRIVATE_KEY;

if (!ED25519_PRIVATE_KEY) {
  console.error("ERROR: ED25519_PRIVATE_KEY environment variable not set");
  console.error("Generate with: bun run scripts/generate-keys.ts");
  console.error("Set in .env file or export ED25519_PRIVATE_KEY=<your-key>");
  process.exit(1);
}

let privateKey: KeyObject;
try {
  privateKey = createPrivateKey(ED25519_PRIVATE_KEY);
  if (privateKey.asymmetricKeyType !== 'ed25519') {
    throw new Error('Key must be Ed25519 type');
  }
} catch (error) {
  console.error("ERROR: Invalid Ed25519 private key format");
  console.error(error instanceof Error ? error.message : "Unknown error");
  process.exit(1);
}

// In signRequest call:
const signatureInput: SignatureInput = {
  keyid: "client-key-001",
  algorithm: "ed25519",  // Changed from "hmac-sha256"
  created: Math.floor(Date.now() / 1000),
  coveredComponents
};

const signature = signRequest(signatureBase, privateKey);  // Pass privateKey
```

**Acceptance Criteria**:
- Loads ED25519_PRIVATE_KEY from environment
- Creates KeyObject with createPrivateKey()
- Validates key is Ed25519 type at startup
- Exits with clear error if key missing/invalid
- Uses "ed25519" algorithm identifier
- Passes privateKey to signRequest()

**Validation**: Quickstart Scenario 3 (Client signs GET request)

**Dependencies**: T003 must complete (signRequest signature changed)

---

### ✅ T006: [P] Update server.ts for Ed25519 public key loading [COMPLETED]
**File**: `src/server.ts`

**Description**: Update server to load Ed25519 public key from environment and use it for signature verification.

**Changes**:
- Import: Add `import { createPublicKey, KeyObject } from 'crypto';`
- Replace: `const HMAC_SECRET = Bun.env.HMAC_SECRET;` → `const ED25519_PUBLIC_KEY = Bun.env.ED25519_PUBLIC_KEY;`
- Update error message: Reference ED25519_PUBLIC_KEY and key generation script
- Add key loading: `const publicKey = createPublicKey(ED25519_PUBLIC_KEY);`
- Add validation: Check `publicKey.asymmetricKeyType === 'ed25519'`
- Update algorithm check: Require `signatureInput.algorithm === "ed25519"`
- Update `verifySignature()` call: Pass `publicKey` instead of `secret`

**Implementation**:
```typescript
const ED25519_PUBLIC_KEY = Bun.env.ED25519_PUBLIC_KEY;

if (!ED25519_PUBLIC_KEY) {
  console.error("ERROR: ED25519_PUBLIC_KEY environment variable not set");
  console.error("Generate with: bun run scripts/generate-keys.ts");
  console.error("Copy public key from generation output");
  process.exit(1);
}

let publicKey: KeyObject;
try {
  publicKey = createPublicKey(ED25519_PUBLIC_KEY);
  if (publicKey.asymmetricKeyType !== 'ed25519') {
    throw new Error('Key must be Ed25519 type');
  }
} catch (error) {
  console.error("ERROR: Invalid Ed25519 public key format");
  console.error(error instanceof Error ? error.message : "Unknown error");
  process.exit(1);
}

// In verifyRequestSignature():
if (signatureInput.algorithm !== "ed25519") {
  return { valid: false, error: "Unsupported algorithm (only ed25519 supported)" };
}

const isValid = verifySignature(signatureBase, receivedSignature, publicKey);
```

**Acceptance Criteria**:
- Loads ED25519_PUBLIC_KEY from environment
- Creates KeyObject with createPublicKey()
- Validates key is Ed25519 type at startup
- Exits with clear error if key missing/invalid
- Rejects non-"ed25519" algorithm
- Passes publicKey to verifySignature()

**Validation**: Quickstart Scenario 3 (Server verifies signature)

**Dependencies**: T004 must complete (verifySignature signature changed)

---

## Phase 3.3: Documentation

### ✅ T007: Update README.md with Ed25519 instructions [COMPLETED]
**File**: `README.md`

**Description**: Update README to reflect Ed25519 signing instead of HMAC-SHA256, including key generation instructions.

**Changes**:
- Update title/description: "Ed25519" instead of "HMAC-SHA256"
- Replace "Generate HMAC Secret" section with "Generate Ed25519 Key Pair"
- Update Quick Start steps:
  1. Generate keys with: `bun run scripts/generate-keys.ts`
  2. Copy keys to .env (both private and public)
  3. Start server (loads public key)
  4. Run client (loads private key)
- Update examples to show Ed25519 algorithm
- Update technical details: 88-char signatures (not 44-char)
- Add security note about private key protection

**Key Sections to Update**:

```markdown
## Quick Start

### 1. Generate Ed25519 Key Pair

```bash
# Generate Ed25519 key pair for signing
bun run scripts/generate-keys.ts
```

This will output:
- **Private Key**: For client signing (keep secret!)
- **Public Key**: For server verification (safe to share)

### 2. Configure Environment

```bash
# Copy example environment file
cp .env.example .env

# Edit .env and add both keys from generation output:
# ED25519_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----"
# ED25519_PUBLIC_KEY="-----BEGIN PUBLIC KEY-----\n...\n-----END PUBLIC KEY-----"
```

### 3. Start Server

```bash
# Server loads Ed25519 public key for verification
bun run server
```

### 4. Send Signed Requests

```bash
# Client loads Ed25519 private key for signing
bun run client --method GET --url http://localhost:3000/api/echo --verbose
```
```

**Acceptance Criteria**:
- README reflects Ed25519 (not HMAC-SHA256)
- Key generation instructions clear
- Quick start works end-to-end
- Security notes about private key protection

**Validation**: Follow README steps to verify completeness

**Dependencies**: All T001-T006 should be complete

---

### ✅ T008: [P] Update package.json metadata [COMPLETED]
**File**: `package.json`

**Description**: Update package description and add generate-keys script.

**Changes**:
- Update description: "Ed25519" instead of "HMAC-SHA256"
- Add script: `"generate-keys": "bun run scripts/generate-keys.ts"`
- Update keywords if present: Add "ed25519", "asymmetric"

**Implementation**:
```json
{
  "name": "rfc9421-http-signatures",
  "version": "2.0.0",
  "description": "RFC9421 HTTP Message Signatures implementation with Bun - zero dependencies, Ed25519 signing and verification",
  "scripts": {
    "server": "bun run src/server.ts",
    "client": "bun run src/client.ts",
    "generate-keys": "bun run scripts/generate-keys.ts",
    "test": "bun test"
  },
  "keywords": [
    "rfc9421",
    "http-signatures",
    "ed25519",
    "asymmetric",
    "authentication",
    "bun"
  ]
}
```

**Acceptance Criteria**:
- Description mentions Ed25519
- generate-keys script added
- Version bumped to 2.0.0 (breaking change)

**Validation**: Run `bun run generate-keys` to verify script works

**Dependencies**: T001 must complete (script must exist)

---

## Phase 3.4: Validation & Polish

### ✅ T009: Manual smoke testing via quickstart scenarios [COMPLETED]
**File**: N/A (testing only)

**Description**: Execute all 6 quickstart scenarios to validate the Ed25519 implementation.

**Scenarios to Execute**:
1. ✅ Scenario 1: Generate Ed25519 key pair
2. ✅ Scenario 2: Start server with Ed25519 public key
3. ✅ Scenario 3: Client signs GET request with Ed25519
4. ✅ Scenario 4: Client signs POST request with body
5. ✅ Scenario 5: Server rejects invalid signature
6. ✅ Scenario 6: Startup errors for missing/invalid keys

**Reference**: `/specs/002-ed25519-signing/quickstart.md`

**Acceptance Criteria**:
- All 6 scenarios pass
- Server starts without errors
- Client signs requests successfully
- Invalid signatures rejected with 401
- Clear error messages for misconfigurations

**Validation**: Check each scenario's "Expected Result" section

**Dependencies**: All T001-T008 must complete

---

### ✅ T010: [P] Clean up and commit [COMPLETED]
**File**: N/A (git operations)

**Description**: Final cleanup and commit all changes to the feature branch.

**Changes**:
- Remove old HMAC_SECRET references (if any remain)
- Verify no console.log debugging statements
- Verify .env.example is accurate
- Run `git status` to confirm all files tracked
- Commit with message: "feat: Migrate to Ed25519 asymmetric signing"

**Git Commands**:
```bash
# Review changes
git status
git diff

# Stage all changes
git add .

# Commit
git commit -m "feat: Migrate to Ed25519 asymmetric signing

- Replace HMAC-SHA256 with Ed25519 in signature.ts
- Update client.ts to load Ed25519 private key
- Update server.ts to load Ed25519 public key
- Add key generation script
- Update documentation (README, .env.example)
- Maintain RFC9421 compliance
- Zero new dependencies

Closes: 002-ed25519-signing"

# Push to remote
git push origin 002-ed25519-signing
```

**Acceptance Criteria**:
- All files committed
- Commit message clear and descriptive
- Branch pushed to remote

**Validation**: `git log` shows commit, `git push` succeeds

**Dependencies**: T009 must pass (all tests green)

---

## Dependencies Graph

```
T001 (generate-keys.ts)
  ↓
T002 (update .env.example)

T003 (signRequest) ─────┐
                        ├─→ T005 (client.ts) ─┐
T004 (verifySignature) ─┤                     ├─→ T007 (README.md) ─┐
                        └─→ T006 (server.ts) ─┘                     ├─→ T009 (smoke tests) ─→ T010 (commit)
                                                                     │
T001 (generate-keys.ts) ───────────────────────→ T008 (package.json)┘
```

**Critical Path**: T003 → T005 → T009 → T010

**Parallel Opportunities**:
- T001 + T002 (setup tasks)
- T003 + T004 (signature.ts functions)
- T005 + T006 (client + server after signature.ts done)
- T007 + T008 (documentation)

---

## Parallel Execution Examples

### Group 1: Setup (can run together)
```bash
# T001: Create key generation script
# T002: Update .env.example
```

### Group 2: Signature Library (can run together)
```bash
# T003: Update signRequest() in src/lib/signature.ts
# T004: Update verifySignature() in src/lib/signature.ts
```
**Note**: Same file, but different functions - can be done in single edit

### Group 3: Client/Server (can run together AFTER T003-T004)
```bash
# T005: Update client.ts (requires T003 complete)
# T006: Update server.ts (requires T004 complete)
```

### Group 4: Documentation (can run together AFTER T001-T006)
```bash
# T007: Update README.md
# T008: Update package.json
```

---

## Validation Checklist

**Before declaring complete, verify**:

- [x] All tasks T001-T010 completed
- [x] No HMAC_SECRET references remain
- [x] All environment variables updated (ED25519_PRIVATE_KEY, ED25519_PUBLIC_KEY)
- [x] Algorithm identifier is "ed25519" everywhere
- [x] Signature length is 88 characters (64 bytes)
- [x] Keys loaded at startup with proper validation
- [x] Server rejects non-ed25519 signatures
- [x] Health endpoint still works without signature
- [x] All quickstart scenarios pass
- [x] README accurately reflects new workflow
- [x] Zero new dependencies added
- [x] Code committed and pushed to branch

---

## Notes

**Speed-First Principle**: 
- Focus on core functionality (T003-T006) first
- Documentation (T007-T008) can wait until code works
- Manual testing (T009) validates before commit

**Zero Dependencies**:
- All crypto operations use Node.js built-in `crypto` module
- No npm packages added to package.json
- Bun runtime provides full Node.js crypto compatibility

**Breaking Changes**:
- HMAC clients cannot talk to Ed25519 servers
- All-at-once migration required (update client + server together)
- Version bumped to 2.0.0 to reflect breaking change

**Estimated Time**: 2-3 hours total (per constitution Ship Fast principle)

---

*Tasks ready for execution. Follow dependency order or use parallel groups to accelerate.*
