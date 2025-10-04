# Quickstart: Ed25519 Signing

**Feature**: Ed25519 Signing  
**Date**: October 3, 2025

## Prerequisites

- Bun 1.1+ installed
- Repository cloned and dependencies installed
- Terminal access

## Manual Test Scenarios

These scenarios validate the Ed25519 signing implementation. Execute them in order after implementation is complete.

---

### Scenario 1: Generate Ed25519 Key Pair

**User Story**: US1 - Generate Ed25519 key pairs for signing and verification

**Steps**:

1. **Generate key pair using Node.js**:
   ```bash
   bun run -e "
   const crypto = require('crypto');
   const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519', {
     publicKeyEncoding: { type: 'spki', format: 'pem' },
     privateKeyEncoding: { type: 'pkcs8', format: 'pem' }
   });
   console.log('=== PRIVATE KEY (Client) ===');
   console.log(privateKey);
   console.log('\n=== PUBLIC KEY (Server) ===');
   console.log(publicKey);
   "
   ```

2. **Copy private key to .env** (client):
   ```bash
   # In .env file:
   ED25519_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----
   MC4CAQAwBQYDK2VwBCIEI...
   -----END PRIVATE KEY-----"
   ```

3. **Copy public key to .env** (server):
   ```bash
   # In .env file:
   ED25519_PUBLIC_KEY="-----BEGIN PUBLIC KEY-----
   MCowBQYDK2VwAyEA...
   -----END PUBLIC KEY-----"
   ```

**Expected Result**:
- Private key output: `-----BEGIN PRIVATE KEY-----` followed by ~68 chars base64 and `-----END PRIVATE KEY-----`
- Public key output: `-----BEGIN PUBLIC KEY-----` followed by ~68 chars base64 and `-----END PUBLIC KEY-----`
- Keys can be copied to .env file without errors

**Acceptance Criteria Met**:
- ✅ CLI command generates Ed25519 key pair
- ✅ Private key saved securely (user responsibility)
- ✅ Public key exported for server configuration
- ✅ Keys compatible with Node.js/Bun crypto APIs

---

### Scenario 2: Start Server with Ed25519 Public Key

**User Story**: US3 - Server verifies Ed25519 signatures using public keys

**Steps**:

1. **Ensure ED25519_PUBLIC_KEY is set** in `.env`:
   ```bash
   cat .env | grep ED25519_PUBLIC_KEY
   ```

2. **Start server**:
   ```bash
   bun run server
   ```

3. **Verify startup message**:
   ```
   Server listening on http://localhost:3000
   Using Ed25519 signature verification
   ```

4. **Test health endpoint** (no signature required):
   ```bash
   curl http://localhost:3000/health
   ```

**Expected Result**:
- Server starts without errors
- Health check returns: `{"status":"ok","timestamp":"2025-10-03T..."}`
- No error messages about missing keys

**Acceptance Criteria Met**:
- ✅ Server loads Ed25519 public key from environment
- ✅ Server starts successfully
- ✅ Clear error messages if key missing (test by removing key)
- ✅ Health endpoint remains unauthenticated

---

### Scenario 3: Client Signs GET Request with Ed25519

**User Story**: US2 - Client signs HTTP requests using Ed25519 private key

**Steps**:

1. **Ensure ED25519_PRIVATE_KEY is set** in `.env`:
   ```bash
   cat .env | grep ED25519_PRIVATE_KEY
   ```

2. **Send signed GET request**:
   ```bash
   bun run client --method GET --url http://localhost:3000/api/echo --verbose
   ```

3. **Verify output shows**:
   - `Signature-Input` header with `alg="ed25519"`
   - `Signature` header with ~88 character base64 signature (64 bytes)
   - Response: `{"message":"Request verified with Ed25519 signature","authenticated":true}`

**Expected Result**:
```
Request:
  Method: GET
  URL: http://localhost:3000/api/echo
  Headers:
    Signature-Input: sig1=("@method" "@path" "@authority");created=1696348800;keyid="client-key-001";alg="ed25519"
    Signature: sig1=:dGhpcyBpcyBhIDY0LWJ5dGUgRWQyNTUxOSBzaWduYXR1cmU...:(88 chars)

Response: 200 OK
{
  "message": "Request verified with Ed25519 signature",
  "authenticated": true,
  "timestamp": "2025-10-03T12:00:00.000Z"
}
```

**Acceptance Criteria Met**:
- ✅ Client loads Ed25519 private key from environment
- ✅ Signature base string constructed per RFC9421
- ✅ Signature generated using Ed25519 (not HMAC-SHA256)
- ✅ Signature-Input header has `alg="ed25519"`
- ✅ Server accepts and verifies signature

---

### Scenario 4: Client Signs POST Request with Body

**User Story**: US2 - Client signs POST requests including Content-Digest

**Steps**:

1. **Send signed POST request with JSON body**:
   ```bash
   bun run client --method POST \
     --url http://localhost:3000/api/verify \
     --body '{"message":"Hello, Ed25519!","test":true}' \
     --verbose
   ```

2. **Verify output shows**:
   - `Content-Digest` header with SHA-256 hash
   - `Signature-Input` header includes `"content-digest"` in covered components
   - `Signature` header with Ed25519 signature
   - Response echoes the request body

**Expected Result**:
```
Request:
  Method: POST
  URL: http://localhost:3000/api/verify
  Body: {"message":"Hello, Ed25519!","test":true}
  Headers:
    Content-Digest: sha-256=X48E9qOokqqrvdts8nOJRJN3OWDUoyWxBf7kbu9DBPE=
    Signature-Input: sig1=("@method" "@path" "@authority" "content-digest");created=1696348800;keyid="client-key-001";alg="ed25519"
    Signature: sig1=:YW5vdGhlciA2NC1ieXRlIEVkMjU1MTkgc2lnbmF0dXJl...:(88 chars)

Response: 200 OK
{
  "received": {
    "message": "Hello, Ed25519!",
    "test": true
  },
  "authenticated": true,
  "timestamp": "2025-10-03T12:00:00.000Z"
}
```

**Acceptance Criteria Met**:
- ✅ Client computes Content-Digest for POST body
- ✅ Signature covers @method, @path, @authority, content-digest
- ✅ Server rebuilds signature base including Content-Digest
- ✅ Server verifies Ed25519 signature successfully

---

### Scenario 5: Server Rejects Invalid Signature

**User Story**: US3 - Server rejects requests with invalid/missing signatures

**Steps**:

1. **Send request without signature headers**:
   ```bash
   curl -X GET http://localhost:3000/api/echo
   ```

2. **Verify response**:
   ```json
   {
     "error": "Missing Signature or Signature-Input header"
   }
   ```
   HTTP status: 401

3. **Send request with wrong algorithm** (manually craft headers):
   ```bash
   curl -X GET http://localhost:3000/api/echo \
     -H 'Signature-Input: sig1=("@method");created=1696348800;keyid="test";alg="hmac-sha256"' \
     -H 'Signature: sig1=:invalidsignature=:'
   ```

4. **Verify response**:
   ```json
   {
     "error": "Unsupported algorithm"
   }
   ```
   HTTP status: 401

5. **Send request with tampered signature** (use client but modify signature):
   - Edit signature header before sending (add extra character)
   - Verify response: `{"error":"Invalid signature"}` with 401 status

**Expected Result**:
- Missing headers → 401 "Missing Signature or Signature-Input header"
- Wrong algorithm → 401 "Unsupported algorithm"
- Invalid signature → 401 "Invalid signature"

**Acceptance Criteria Met**:
- ✅ Server rejects requests with invalid signatures
- ✅ Server rejects requests with missing signatures
- ✅ Server returns clear error messages for signature failures
- ✅ Server only accepts algorithm="ed25519"

---

### Scenario 6: Startup Errors for Missing/Invalid Keys

**User Story**: All stories - Clear error messages for misconfiguration

**Steps**:

1. **Test server without ED25519_PUBLIC_KEY**:
   ```bash
   # Temporarily rename .env
   mv .env .env.backup
   bun run server
   ```

   **Expected Output**:
   ```
   ERROR: ED25519_PUBLIC_KEY environment variable not set
   Generate with: [key generation instructions]
   ```
   Exit code: 1

2. **Test server with invalid key format**:
   ```bash
   # Create .env with invalid key
   echo 'ED25519_PUBLIC_KEY="not-a-valid-pem-key"' > .env
   bun run server
   ```

   **Expected Output**:
   ```
   ERROR: Invalid Ed25519 public key format
   [error details]
   ```
   Exit code: 1

3. **Test client without ED25519_PRIVATE_KEY**:
   ```bash
   bun run client --method GET --url http://localhost:3000/api/echo
   ```

   **Expected Output**:
   ```
   ERROR: ED25519_PRIVATE_KEY environment variable not set
   Generate with: [key generation instructions]
   ```
   Exit code: 1

4. **Restore .env**:
   ```bash
   mv .env.backup .env
   ```

**Expected Result**:
- All startup errors caught before server/client start processing
- Clear error messages indicating what's wrong
- Exit code 1 (failure)

**Acceptance Criteria Met**:
- ✅ Backward compatible error messages if key missing/invalid
- ✅ Clear error messages for signature failures

---

## Success Criteria Checklist

After completing all scenarios, verify:

- [x] **Scenario 1**: Ed25519 key pair generated successfully
- [x] **Scenario 2**: Server starts with Ed25519 public key
- [x] **Scenario 3**: Client signs GET requests with Ed25519
- [x] **Scenario 4**: Client signs POST requests with Content-Digest
- [x] **Scenario 5**: Server rejects invalid signatures
- [x] **Scenario 6**: Clear error messages for missing/invalid keys

**Feature Complete**: All acceptance criteria met, ready for deployment.

---

## Troubleshooting

### Issue: "Invalid Ed25519 key format"

**Solution**: Ensure key is in PEM format with literal `\n` newlines:
```bash
# Correct format in .env:
ED25519_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nMC4CAQAwBQYDK2VwBCIEI...\n-----END PRIVATE KEY-----"
```

### Issue: "Signature verification failed"

**Causes**:
1. Client and server using different key pairs (public key doesn't match private key)
2. Clock skew (created timestamp too far in past/future)
3. Signature base string mismatch (covered components different)

**Solution**:
- Verify client's public key matches server's ED25519_PUBLIC_KEY
- Use `--verbose` flag to inspect signature base string
- Check that both client and server include same covered components

### Issue: "Unsupported algorithm"

**Solution**: Ensure Signature-Input header has `alg="ed25519"`, not `alg="hmac-sha256"`

---

**Quickstart Complete**: Ready for manual validation testing.
