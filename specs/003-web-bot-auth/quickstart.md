# Quickstart: Web-Bot-Auth Testing Guide

**Feature**: 003-web-bot-auth  
**Date**: 2025-10-03  
**Prerequisites**: Ed25519 keys generated (from feature 002)

## Overview

This guide provides manual testing scenarios for the web-bot-auth implementation. Follow these steps to verify that the client signs requests with web-bot-auth parameters and the server validates them correctly.

---

## Setup

### 1. Generate Keys (If Not Already Done)

```bash
# Generate Ed25519 key pair
bun run scripts/generate-keys.ts
```

Expected output:
```
Ed25519 Key Pair Generated!

Private Key (for client):
-----BEGIN PRIVATE KEY-----
MC4CAQAwBQYDK2VwBCIEIC...
-----END PRIVATE KEY-----

Public Key (for server):
-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEA...
-----END PUBLIC KEY-----

JWK Thumbprint (keyid): poqkLGiymh_W0uP6PZFw-dvez3QJT5SolqXBCW38r0U
```

**Save the JWK thumbprint** - this will be used as the `keyid` parameter.

### 2. Configure Environment

```bash
# Update .env file with both keys
cat > .env << 'EOF'
# Ed25519 Keys
ED25519_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nMC4CAQAwBQYDK2VwBCIEIC...\n-----END PRIVATE KEY-----"
ED25519_PUBLIC_KEY="-----BEGIN PUBLIC KEY-----\nMCowBQYDK2VwAyEA...\n-----END PUBLIC KEY-----"

# Web-Bot-Auth Configuration
ENABLE_WEB_BOT_AUTH_MODE=true
ENABLE_NONCE_VALIDATION=false
PUBLIC_KEY_CACHE_TTL_SECONDS=3600
CLOCK_SKEW_TOLERANCE_SECONDS=300
REQUIRE_TLS=false  # Set true in production

# Optional: Signature-Agent directory URL
# SIGNATURE_AGENT_URL=https://example.com/.well-known/web-bot-auth
EOF
```

### 3. Start the Server

```bash
# Terminal 1: Start server
bun run server

# Expected output:
# Server listening on http://localhost:3000
# Web-Bot-Auth mode: ENABLED
# Nonce validation: DISABLED
# Public key cache TTL: 3600 seconds
```

---

## Test Scenarios

### Scenario 1: Basic Web-Bot-Auth Signature

**Goal**: Verify client signs request with web-bot-auth tag and server accepts it

```bash
# Terminal 2: Send signed request
bun run client \
  --method POST \
  --url http://localhost:3000/api/verify \
  --body '{"message":"Hello Web-Bot-Auth!"}'
```

**Expected Client Output**:
```
Sending POST to http://localhost:3000/api/verify
Covered components: @method, @path, @authority, content-digest
Signature parameters:
  - keyid: poqkLGiymh_W0uP6PZFw-dvez3QJT5SolqXBCW38r0U
  - algorithm: ed25519
  - tag: web-bot-auth
  - created: 1735689600
  - expires: 1735776000
  - nonce: mYotfW3CUjI68sbGw6oKd7kyXqPjZEtU8xFPGWFrqOA=

Headers:
  Signature-Input: sig1=("@method" "@path" "@authority" "content-digest");created=1735689600;expires=1735776000;keyid="poqkLGiymh_W0uP6PZFw-dvez3QJT5SolqXBCW38r0U";alg="ed25519";tag="web-bot-auth";nonce="mYotfW3CUjI68sbGw6oKd7kyXqPjZEtU8xFPGWFrqOA="
  Signature: sig1=:+NA/cssf4Y2bQTMTkyvTGRCaVzp9quyUevdwwMtMOWhhOOZ2T1subBj0BtvdnrpDEuwSAbiTeElXDzHL3WWKCw==:
  Content-Digest: sha-256=:X48E9qOokqqrvdts8nOJRJN3OWDUoyWxBf7kbu9DBPE=:

Response: 200 OK
{
  "verified": true,
  "message": "Signature valid",
  "keyid": "poqkLGiymh_W0uP6PZFw-dvez3QJT5SolqXBCW38r0U",
  "tag": "web-bot-auth",
  "created": 1735689600,
  "expires": 1735776000
}
```

**Expected Server Output**:
```
POST /api/verify - Signature verification started
✓ Signature-Input header present
✓ Signature header present  
✓ Tag validation passed: web-bot-auth
✓ Timestamp validation passed
✓ Algorithm: ed25519
✓ Signature verification passed
→ 200 OK
```

**Success Criteria**:
- ✅ Client includes `tag="web-bot-auth"` in Signature-Input
- ✅ Client includes `expires` parameter
- ✅ Client includes `nonce` parameter
- ✅ Server validates tag equals "web-bot-auth"
- ✅ Server validates timestamps (created/expires)
- ✅ Server verifies signature successfully

---

### Scenario 2: Invalid Tag Rejection

**Goal**: Verify server rejects signatures with wrong tag

**Setup**: Temporarily modify client code to use wrong tag:

```typescript
// In src/client.ts, change:
const tag = "wrong-tag"; // Instead of "web-bot-auth"
```

```bash
# Send request with wrong tag
bun run client \
  --method POST \
  --url http://localhost:3000/api/verify \
  --body '{"message":"test"}'
```

**Expected Server Output**:
```
POST /api/verify - Signature verification started
✗ Tag validation failed: expected 'web-bot-auth', got 'wrong-tag'
→ 400 Bad Request
```

**Expected Response**:
```
Response: 400 Bad Request
{
  "error": "Invalid signature tag",
  "expected": "web-bot-auth",
  "received": "wrong-tag"
}
```

**Success Criteria**:
- ✅ Server rejects with 400 Bad Request
- ✅ Error message clearly states tag mismatch

**Cleanup**: Revert client code to use `tag="web-bot-auth"`

---

### Scenario 3: Expired Signature Rejection

**Goal**: Verify server rejects expired signatures

**Setup**: Temporarily modify client to create expired signature:

```typescript
// In src/client.ts, change:
const created = Math.floor(Date.now() / 1000) - 86400; // 24 hours ago
const expires = created + 3600; // Expires 23 hours ago
```

```bash
# Send request with expired signature
bun run client \
  --method POST \
  --url http://localhost:3000/api/verify \
  --body '{"message":"test"}'
```

**Expected Server Output**:
```
POST /api/verify - Signature verification started
✗ Timestamp validation failed: signature expired
  - created: 1735603200 (24h ago)
  - expires: 1735606800 (23h ago)
  - now: 1735689600
→ 403 Forbidden
```

**Expected Response**:
```
Response: 403 Forbidden
{
  "error": "Signature expired",
  "expires": 1735606800,
  "now": 1735689600
}
```

**Success Criteria**:
- ✅ Server rejects with 403 Forbidden
- ✅ Error message indicates expiration

**Cleanup**: Revert client code to use current timestamps

---

### Scenario 4: Nonce Validation (When Enabled)

**Goal**: Verify nonce tracking prevents replay attacks

**Setup**: Enable nonce validation on server:

```bash
# Update .env
ENABLE_NONCE_VALIDATION=true

# Restart server
bun run server
```

**Test 4a: First Request (Should Succeed)**

```bash
# Send request with nonce
bun run client \
  --method POST \
  --url http://localhost:3000/api/verify \
  --body '{"message":"test with nonce"}'
```

**Expected**: 200 OK, nonce recorded

**Test 4b: Replay Request (Should Fail)**

Manually replay the exact same request (copy headers from 4a):

```bash
# Use curl to replay exact request
curl -X POST http://localhost:3000/api/verify \
  -H "Signature-Input: sig1=(...same as 4a...)" \
  -H "Signature: sig1=:...same signature...:"\
  -H "Content-Digest: sha-256=:...same digest...:"\
  -d '{"message":"test with nonce"}'
```

**Expected Server Output**:
```
POST /api/verify - Signature verification started
✗ Nonce validation failed: nonce already used
  - nonce: mYotfW3CUjI68sbGw6oKd7kyXqPjZEtU8xFPGWFrqOA=
  - first used: 1735689600
→ 429 Too Many Requests
```

**Expected Response**:
```
Response: 429 Too Many Requests
{
  "error": "Nonce replay detected",
  "nonce": "mYotfW3CUjI68sbGw6oKd7kyXqPjZEtU8xFPGWFrqOA="
}
```

**Success Criteria**:
- ✅ First request succeeds (200 OK)
- ✅ Replay request fails (429 Too Many Requests)
- ✅ Server logs nonce replay detection

**Cleanup**: Disable nonce validation for remaining tests:

```bash
# Update .env
ENABLE_NONCE_VALIDATION=false

# Restart server
bun run server
```

---

### Scenario 5: Missing Signature Headers

**Goal**: Verify server rejects unsigned requests

```bash
# Use curl to send request without signature headers
curl -X POST http://localhost:3000/api/verify \
  -H "Content-Type: application/json" \
  -d '{"message":"unsigned request"}'
```

**Expected Server Output**:
```
POST /api/verify - Signature verification started
✗ Missing Signature-Input header
→ 403 Forbidden
```

**Expected Response**:
```
Response: 403 Forbidden
{
  "error": "Missing signature headers",
  "required": ["Signature-Input", "Signature"]
}
```

**Optional**: Server MAY include `Accept-Signature` header in response:

```
Accept-Signature: sig=("@method" "@path" "@authority" "content-digest");keyid;alg="ed25519";tag="web-bot-auth";created;expires;nonce
```

**Success Criteria**:
- ✅ Server rejects with 403 Forbidden
- ✅ Error clearly states missing headers

---

### Scenario 6: Signature-Agent Header (Optional)

**Goal**: Verify client includes Signature-Agent header when configured

**Setup**: Configure directory URL:

```bash
# Update .env
SIGNATURE_AGENT_URL=https://example.com/.well-known/web-bot-auth

# Restart client
```

```bash
# Send request
bun run client \
  --method POST \
  --url http://localhost:3000/api/verify \
  --body '{"message":"test with directory"}'
```

**Expected Client Output**:
```
Headers:
  Signature-Agent: "https://example.com/.well-known/web-bot-auth"
  Signature-Input: sig1=("@authority" "signature-agent" ...);...
  ...
```

**Expected Server Behavior**:
- Server parses `Signature-Agent` header
- If keyid not in cache: Fetch directory from URL
- Parse JWK and cache public key
- Verify signature with fetched key

**Success Criteria**:
- ✅ Client includes `Signature-Agent` header
- ✅ `signature-agent` included in covered components
- ✅ Server fetches directory (cache miss)
- ✅ Server caches public key
- ✅ Subsequent request uses cached key (no fetch)

---

### Scenario 7: Public Key Caching

**Goal**: Verify server caches public keys and reuses them

**Setup**: Enable verbose logging to see cache behavior

**Test 7a: First Request (Cache Miss)**

```bash
# Send first request
bun run client \
  --method POST \
  --url http://localhost:3000/api/verify \
  --body '{"message":"cache test 1"}'
```

**Expected Server Output**:
```
POST /api/verify - Signature verification started
Public key cache: MISS for keyid=poqkLGiymh_W0uP6PZFw...
Loading public key from environment variable
Cached public key for keyid=poqkLGiymh_W0uP6PZFw... (TTL: 3600s)
✓ Signature verification passed
→ 200 OK
```

**Test 7b: Second Request (Cache Hit)**

```bash
# Send second request immediately
bun run client \
  --method POST \
  --url http://localhost:3000/api/verify \
  --body '{"message":"cache test 2"}'
```

**Expected Server Output**:
```
POST /api/verify - Signature verification started
Public key cache: HIT for keyid=poqkLGiymh_W0uP6PZFw...
✓ Signature verification passed (using cached key)
→ 200 OK
```

**Success Criteria**:
- ✅ First request loads key (MISS)
- ✅ Second request reuses cached key (HIT)
- ✅ No redundant key loading

---

### Scenario 8: Clock Skew Tolerance

**Goal**: Verify server tolerates reasonable clock skew

**Setup**: Temporarily modify client to create timestamp slightly in future:

```typescript
// In src/client.ts, change:
const created = Math.floor(Date.now() / 1000) + 120; // 2 minutes in future
const expires = created + 86400;
```

```bash
# Send request with future timestamp (within tolerance)
bun run client \
  --method POST \
  --url http://localhost:3000/api/verify \
  --body '{"message":"clock skew test"}'
```

**Expected Result**: 200 OK (within 5-minute tolerance)

**Test Skew Exceeds Tolerance**:

```typescript
// In src/client.ts, change:
const created = Math.floor(Date.now() / 1000) + 400; // 6.7 minutes in future
const expires = created + 86400;
```

```bash
# Send request with excessive clock skew
bun run client \
  --method POST \
  --url http://localhost:3000/api/verify \
  --body '{"message":"excessive skew"}'
```

**Expected Server Output**:
```
POST /api/verify - Signature verification started
✗ Timestamp validation failed: created timestamp too far in future
  - created: 1735690000 (6.7 min from now)
  - now: 1735689600
  - tolerance: 300 seconds
→ 403 Forbidden
```

**Success Criteria**:
- ✅ Server accepts small skew (≤5 minutes)
- ✅ Server rejects large skew (>5 minutes)

**Cleanup**: Revert client to use current timestamps

---

## Verification Checklist

After running all scenarios, verify:

- [x] ✅ Client generates web-bot-auth compliant signatures
- [x] ✅ Server validates tag parameter
- [x] ✅ Server validates timestamps (created/expires)
- [x] ✅ Server handles expired signatures correctly
- [x] ✅ Server tracks nonces when enabled
- [x] ✅ Server rejects replay attacks (nonce validation on)
- [x] ✅ Server rejects unsigned requests
- [x] ✅ Server caches public keys
- [x] ✅ Server handles clock skew appropriately
- [x] ✅ Client includes Signature-Agent header (when configured)

---

## Performance Testing (Optional)

### Latency Check

```bash
# Measure signature generation overhead
time bun run client \
  --method POST \
  --url http://localhost:3000/api/verify \
  --body '{"message":"perf test"}'

# Expected: <100ms total (including network)
```

### Load Test (Simple)

```bash
# Send 100 requests rapidly
for i in {1..100}; do
  bun run client \
    --method POST \
    --url http://localhost:3000/api/verify \
    --body "{\"message\":\"test $i\"}" &
done
wait

# Check server performance:
# - All requests should succeed (200 OK)
# - No nonce collisions (all unique)
# - Server should remain responsive
```

---

## Troubleshooting

### Issue: "Invalid signature tag"

**Cause**: Client not using `tag="web-bot-auth"`  
**Fix**: Check client code includes tag parameter

### Issue: "Signature expired"

**Cause**: Timestamps out of range or clock skew  
**Fix**: Verify system clocks are synchronized (NTP)

### Issue: "Nonce replay detected"

**Cause**: Duplicate nonce or request replay  
**Fix**: Ensure client generates fresh nonce per request

### Issue: "Public key not found"

**Cause**: keyid mismatch or cache miss  
**Fix**: Verify JWK thumbprint matches public key

### Issue: "Directory fetch failed"

**Cause**: Network issue or invalid directory URL  
**Fix**: Check SIGNATURE_AGENT_URL and network connectivity

---

## Next Steps

Once all scenarios pass:

1. **Integration Tests**: Run automated test suite
   ```bash
   bun test tests/integration/web-bot-auth.test.ts
   ```

2. **Documentation**: Update main README with web-bot-auth usage

3. **Deployment**: Deploy to production with proper configuration:
   - `ENABLE_NONCE_VALIDATION=true`
   - `REQUIRE_TLS=true`
   - `SIGNATURE_AGENT_URL=<your-directory-url>`

4. **Monitoring**: Track metrics:
   - Signature verification failures
   - Nonce replay attempts
   - Public key cache hit rate
   - Directory fetch errors

---

## Summary

This quickstart guide covers:
- ✅ Basic web-bot-auth signature flow
- ✅ Tag validation
- ✅ Timestamp validation  
- ✅ Nonce-based replay prevention
- ✅ Public key caching
- ✅ Clock skew tolerance
- ✅ Error handling

All scenarios should complete in <15 minutes of manual testing.
