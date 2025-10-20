# RFC9421 HTTP Message Signatures + Web-Bot-Auth

A minimal implementation of [RFC9421 HTTP Message Signatures](https://www.rfc-editor.org/rfc/rfc9421.html) with [Web-Bot-Auth](https://datatracker.ietf.org/doc/draft-meunier-web-bot-auth-architecture/) support using Bun runtime with Ed25519 asymmetric signing.

## Overview

This project demonstrates HTTP message signing and verification using Ed25519 with web-bot-auth extensions. It includes:

- **HTTP Server** (`src/server.ts`): Verifies incoming signed requests with web-bot-auth validation
- **CLI Client** (`src/client.ts`): Signs and sends HTTP requests with web-bot-auth parameters
- **Signature Library** (`src/lib/signature.ts`): Core RFC9421 + web-bot-auth implementation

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
# Generate Ed25519 key pair for signing with web-bot-auth keyid
bun run scripts/generate-keys.ts
```

This will output:
- **Private Key**: For client signing (keep secret!)
- **Public Key**: For server verification (safe to share)
- **JWK Thumbprint (keyid)**: For web-bot-auth identification (automatically computed by client)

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

# Or for multi-bot mode (dynamic lookup), omit hardcoded key
ED25519_PUBLIC_KEY="" bun run src/server.ts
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

# Send signed POST with JSON body and Signature-Agent header for directory discovery
SIGNATURE_AGENT_URL=https://http-message-signatures-example.research.cloudflare.com/.well-known/http-message-signatures-directory bun run client --method POST --url http://localhost:3000/api/verify --body '{"test":"web-bot-auth"}'
```

## Client Usage

The client CLI supports the following flags:

```bash
bun run client [options]

Options:
  --method <GET|POST>    HTTP method (required)
  --url <URL>            Target URL (required)
  --body <JSON>          Request body for POST (optional)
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


## How It Works

### Web-Bot-Auth Features

This implementation includes the following web-bot-auth extensions:

**Client Features:**
- **JWK Thumbprint keyid**: Automatically computed from public key (RFC 7638)
- **Tag Parameter**: `tag="web-bot-auth"` identifies bot authentication
- **Nonce Generation**: Unique cryptographic nonce for each request (replay protection)
- **Expiration Timestamps**: Configurable signature lifetime (default: 24 hours)
- **Signature-Agent Header**: Optional directory URL for public key discovery

**Server Features:**
- **Tag Validation**: Verify `tag="web-bot-auth"` (400 Bad Request if invalid)
- **Timestamp Validation**: Check created/expires with ±5 min clock skew tolerance (403 Forbidden if expired)
- **Nonce Tracking**: Optional replay attack prevention (429 Too Many Requests on replay)
- **Public Key Caching**: In-memory cache with configurable TTL (default: 1 hour)
- **Directory Discovery**: Fetch public keys from Signature-Agent header URL (optional)

**Configuration:**

```bash
# Client configuration
ED25519_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----..."  # Required: Bot's private signing key
SIGNATURE_EXPIRES_AFTER_SECONDS=86400                 # Signature lifetime (default: 24 hours)
SIGNATURE_AGENT_URL=https://example.com/.well-known/bot-keys.json  # Optional: Directory URL for public key discovery

# Server configuration (Authentication Modes)
# Mode 1: Single-bot mode (backward compatible)
ED25519_PUBLIC_KEY="-----BEGIN PUBLIC KEY-----..."   # Optional: Hardcoded public key for single bot
# Mode 2: Multi-bot mode (dynamic lookup)
# Omit ED25519_PUBLIC_KEY - server fetches keys from Signature-Agent header

# Additional server configuration
ENABLE_NONCE_VALIDATION=true                          # Enable replay protection (default: false)
PUBLIC_KEY_CACHE_TTL_SECONDS=3600                     # Cache lifetime (default: 1 hour)
```

### Server Authentication Modes (T030-T032)

The server supports two authentication modes:

**Mode 1: Single-Bot Mode (Backward Compatible)**
- Set `ED25519_PUBLIC_KEY` environment variable
- Server verifies all requests against this one public key
- `Signature-Agent` header is optional (ignored if public key matches)
- Suitable for: Development, testing, single bot deployments

**Mode 2: Multi-Bot Mode (Dynamic Lookup)**
- Omit `ED25519_PUBLIC_KEY` environment variable
- Server requires `Signature-Agent` header on all requests
- Public keys fetched dynamically from directory URLs
- Keys cached in memory with configurable TTL
- Suitable for: Production, multiple bots, distributed bot authentication

**Migration Path**: Start with Mode 1 (hardcoded key), migrate to Mode 2 (dynamic lookup) when supporting multiple bots.

### Signature Generation (Client)

1. Parse request (method, URL, body)
2. Compute JWK thumbprint from private key (used as `keyid`)
3. Generate unique nonce for this request
4. Calculate expiration timestamp (created + configured lifetime)
5. Compute `content-digest` header (if body present)
6. Build signature base from covered components
7. Generate Ed25519 signature using private key
8. Add web-bot-auth parameters: `tag`, `nonce`, `expires`
9. Add `Signature` and `Signature-Input` headers
10. Optionally add `Signature-Agent` header (for directory discovery)
11. Send HTTP request

### Signature Verification (Server)

1. Extract `Signature` and `Signature-Input` headers
2. Parse signature metadata (keyid, algorithm, created, expires, tag, nonce)
3. Validate tag equals "web-bot-auth" (400 if invalid)
4. Validate timestamps (created not future, expires not past, ±5 min tolerance) (403 if invalid)
5. Check nonce uniqueness if validation enabled (429 if replay detected)
6. Lookup public key in cache by keyid
7. If cache miss and `Signature-Agent` header present, fetch from directory
8. Rebuild signature base from request components
9. Verify Ed25519 signature using public key (403 if invalid)
10. Process request or reject with appropriate status code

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

### Integration Tests

Run the web-bot-auth integration test suite:

```bash
# Run integration tests only
bun test:integration

# Or run all tests (unit + integration)
bun test
```

**Integration Tests** (`tests/integration/web-bot-auth.test.ts` - 6 tests, <5s runtime):
- **End-to-end signature flow**: Valid web-bot-auth request signing and verification
- **Invalid signature rejection**: Wrong key detection
- **Tag validation**: Correct tag="web-bot-auth" in signatures
- **Timestamp validation**: Created/expires timestamp correctness
- **Nonce uniqueness**: Unique nonce generation per request
- **Performance**: Suite completes in <5 seconds (Principle IV)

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

See [specs/003-web-bot-auth/quickstart.md](specs/003-web-bot-auth/quickstart.md) for detailed manual testing scenarios including:

- Web-bot-auth signature flow with tag, nonce, expires
- Tag validation (reject non-web-bot-auth tags)
- Timestamp validation (reject expired signatures)
- Nonce replay protection (when enabled)
- Public key caching
- Clock skew tolerance testing
- Directory discovery (optional)

## Project Structure

```
.
├── src/
│   ├── lib/
│   │   ├── signature.ts              # RFC9421 + web-bot-auth library
│   │   ├── signature.test.ts         # Unit tests
│   │   └── signature.integration.test.ts  # Integration tests
│   ├── server.ts                      # HTTP server with web-bot-auth verification
│   └── client.ts                      # CLI client with web-bot-auth signing
├── tests/
│   └── integration/
│       └── web-bot-auth.test.ts      # Web-bot-auth integration tests
├── scripts/
│   └── generate-keys.ts              # Ed25519 key generation + JWK thumbprint
├── specs/
│   ├── 001-build-a-simple/           # Initial feature specification
│   ├── 002-ed25519-signing/          # Ed25519 implementation
│   └── 003-web-bot-auth/             # Web-bot-auth implementation
├── .env.example                       # Environment variable template
├── package.json                       # Bun project configuration
├── tsconfig.json                      # TypeScript configuration
└── README.md                          # This file
```

## Performance

- Signature generation: <10ms
- Signature verification: <50ms

## Security Considerations

- **Shared Secret**: Keep `HMAC_SECRET` secure and never commit it to version control
- **Timestamp Window**: Signatures expire after 60 seconds to prevent replay attacks
- **Content Integrity**: `content-digest` ensures request body hasn't been tampered with
- **Algorithm**: HMAC-SHA256 provides cryptographic integrity without key distribution complexity

## RFC9421 & Web-Bot-Auth Compliance

This implementation covers:

**RFC9421 (HTTP Message Signatures):**
- ✅ Ed25519 signature algorithm
- ✅ Derived component identifiers (`@method`, `@path`, `@authority`)
- ✅ HTTP field identifiers (`content-digest`, `signature-agent`)
- ✅ Signature metadata (`keyid`, `algorithm`, `created`, `expires`, `tag`, `nonce`)
- ✅ Signature base generation and canonicalization
- ✅ Signature verification with timestamp validation

**Web-Bot-Auth (draft-meunier-web-bot-auth-architecture):**
- ✅ JWK Thumbprint keyid (RFC 7638)
- ✅ Tag parameter (`tag="web-bot-auth"`)
- ✅ Nonce parameter (cryptographic randomness, replay protection)
- ✅ Expires parameter (configurable signature lifetime)
- ✅ Signature-Agent header (optional directory discovery)
- ✅ Public key caching (in-memory, configurable TTL)
- ✅ Nonce tracking (optional, configurable)
- ✅ Timestamp validation (±5 min clock skew tolerance)
- ⚠️ Directory server not included (client can publish to external directories)

## License

MIT
