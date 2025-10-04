# RFC9421 HTTP Message Signatures

A minimal implementation of [RFC9421 HTTP Message Signatures](https://www.rfc-editor.org/rfc/rfc9421.html) using Bun runtime with Ed25519 asymmetric signing.

## Overview

This project demonstrates HTTP message signing and verification using Ed25519. It includes:

- **HTTP Server** (`src/server.ts`): Verifies incoming signed requests
- **CLI Client** (`src/client.ts`): Signs and sends HTTP requests
- **Signature Library** (`src/lib/signature.ts`): Core RFC9421 implementation

## Constitution Principles

This project adheres to strict governance principles:

1. **Radical Simplicity**: Zero external dependencies, flat structure, single-purpose files
2. **Modern Stack**: Bun 1.1+, TypeScript 5.3+, ESNext features
3. **Ship Fast**: Manual testing, prototypes over abstractions, speed-first development

## Prerequisites

- [Bun](https://bun.sh) v1.1 or later

Install Bun:
```bash
curl -fsSL https://bun.sh/install | bash
```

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

**IMPORTANT**: Keep the private key secret! Never commit it to version control.

### 3. Start Server

```bash
# Server loads Ed25519 public key for verification
bun run server
```

Server will listen on `http://localhost:3000` with endpoints:
- `GET /health` - Health check (no signature required)
- `POST /api/verify` - Echo request with signature verification
- `GET /api/echo` - Echo request with signature verification

### 4. Send Signed Requests

In a new terminal:

```bash
# Health check (no signature required)
curl http://localhost:3000/health

# Client loads Ed25519 private key for signing
bun run client --method POST --url http://localhost:3000/api/verify --body '{"message":"Hello, RFC9421!"}'

# Send signed GET request
bun run client --method GET --url http://localhost:3000/api/echo

# Verbose mode (show detailed request/response info)
bun run client --method GET --url http://localhost:3000/api/echo --verbose
```

## Client Usage

The client CLI supports the following flags:

```bash
bun run client [options]

Options:
  --method <GET|POST>    HTTP method (required)
  --url <URL>            Target URL (required)
  --body <JSON>          Request body for POST (optional)
  --verbose              Show detailed request/response info (optional)
```

### Examples

**Simple GET request:**
```bash
bun run client --method GET --url http://localhost:3000/api/echo
```

**POST with JSON body:**
```bash
bun run client --method POST \
  --url http://localhost:3000/api/verify \
  --body '{"user":"alice","action":"login"}'
```

**Verbose output:**
```bash
bun run client --method GET \
  --url http://localhost:3000/api/echo \
  --verbose
```

## How It Works

### Signature Generation (Client)

1. Parse request (method, URL, body)
2. Compute `content-digest` header (if body present)
3. Build signature base from covered components (`@method`, `@path`, `@authority`, `content-digest`)
4. Generate Ed25519 signature using private key
5. Add `Signature` and `Signature-Input` headers
6. Send HTTP request

### Signature Verification (Server)

1. Extract `Signature` and `Signature-Input` headers
2. Parse signature metadata (keyid, algorithm, created timestamp)
3. Rebuild signature base from request components
4. Verify Ed25519 signature using public key
5. Check timestamp freshness (within 60 seconds)
6. Verify `content-digest` if present
7. Process request or reject with 401 Unauthorized

## Technical Details

**Algorithm**: Ed25519 (asymmetric signing)
- **Signature size**: 64 bytes (88 characters base64-encoded)
- **Key size**: 32 bytes private, 32 bytes public
- **Performance**: ~0.08ms signing, ~0.25ms verification
- **Security**: Stronger than HMAC-SHA256, no shared secrets

**RFC9421 Compliance**:
- Signature base construction per Section 2.5
- Derived component identifiers (`@method`, `@path`, `@authority`)
- Content-Digest header per RFC9530
- Timestamp-based signature freshness

## Testing

### Unit Tests

Run the automated test suite using Bun's built-in test runner:

```bash
bun test
```

The test suite includes **47 tests** across 2 files:

**Unit Tests** (`src/lib/signature.test.ts` - 29 tests):
- **Parser tests**: Signature-Input and Signature header parsing
- **Signature base generation**: Canonical format, component handling, edge cases
- **Cryptographic operations**: Ed25519 signing and verification
- **Content digest**: SHA-256 hashing with unicode support
- **Header formatting**: Output format validation
- **End-to-end workflows**: Complete request signing and verification cycles

**Integration Tests** (`src/lib/signature.integration.test.ts` - 18 tests):
- **HTTP endpoints**: GET /health, GET /api/echo, POST /api/verify
- **Security validation**: Invalid keys, tampered bodies, modified requests
- **Edge cases**: Concurrent requests, large payloads, sequential requests
- **Error handling**: Missing signatures, malformed headers

All tests use zero external dependencies (Bun's built-in test framework only).

### Manual Testing

See [specs/002-ed25519-signing/quickstart.md](specs/002-ed25519-signing/quickstart.md) for detailed manual testing scenarios including:

- Ed25519 key pair generation
- Valid signed requests (GET/POST)
- Invalid signature rejection
- Missing header detection
- Wrong key detection
- Content-digest verification
- Timestamp validation

## Project Structure

```
.
├── src/
│   ├── lib/
│   │   └── signature.ts      # RFC9421 signing/verification library
│   ├── server.ts              # HTTP server with signature verification
│   └── client.ts              # CLI client for signing requests
├── specs/
│   └── 001-build-a-simple/    # Feature specification and planning
├── .env.example               # Environment variable template
├── package.json               # Bun project configuration
├── tsconfig.json              # TypeScript configuration
└── README.md                  # This file
```

## Performance

- Signature generation: <10ms
- Signature verification: <50ms

## Security Considerations

- **Shared Secret**: Keep `HMAC_SECRET` secure and never commit it to version control
- **Timestamp Window**: Signatures expire after 60 seconds to prevent replay attacks
- **Content Integrity**: `content-digest` ensures request body hasn't been tampered with
- **Algorithm**: HMAC-SHA256 provides cryptographic integrity without key distribution complexity

## RFC9421 Compliance

This implementation covers:

- ✅ HMAC-SHA256 signature algorithm
- ✅ Derived component identifiers (`@method`, `@path`, `@authority`)
- ✅ HTTP field identifiers (`content-digest`)
- ✅ Signature metadata (`keyid`, `algorithm`, `created`)
- ✅ Signature base generation and canonicalization
- ✅ Signature verification with timestamp validation
- ⚠️ Minimal implementation (does not include RSA/Ed25519, `@query-param`, `@request-target`, etc.)

## License

MIT
