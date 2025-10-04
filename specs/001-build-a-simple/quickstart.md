# Quickstart: RFC9421 HTTP Message Signatures App

**Feature**: RFC9421 HTTP Message Signatures App  
**Date**: 2025-10-03  
**Purpose**: Manual test scenarios for signature creation and verification

## Prerequisites

1. **Install Bun** (if not already installed):
   ```bash
   curl -fsSL https://bun.sh/install | bash
   ```

2. **Generate Shared Secret**:
   ```bash
   # Generate a random 32-byte hex key
   openssl rand -hex 32
   ```

3. **Set Environment Variable**:
   ```bash
   # Create .env file
   echo "HMAC_SECRET=<your-generated-key>" > .env
   ```

## Scenario 1: Start the Server

**Objective**: Verify server starts and listens on port 3000

**Steps**:
1. Open terminal in project root
2. Run: `bun run src/server.ts`
3. Observe output: "Server listening on http://localhost:3000"
4. In another terminal, test health endpoint: `curl http://localhost:3000/health`

**Expected Result**:
- Server starts without errors
- Health endpoint returns: `{"status":"ok","timestamp":"..."}`

**Success Criteria**: ✅ Server running and health check passes

---

## Scenario 2: Send Signed POST Request

**Objective**: Verify client can sign and send POST request, server verifies signature

**Steps**:
1. Ensure server is running (Scenario 1)
2. Run client script:
   ```bash
   bun run src/client.ts --method POST --url http://localhost:3000/api/verify --body '{"message":"Hello, RFC9421!"}'
   ```
3. Observe client output showing signature headers
4. Observe server logs showing verification success

**Expected Result**:
- Client output:
  ```
  Sending signed request to http://localhost:3000/api/verify
  Signature-Input: sig1=("@method" "@path" "@authority" "content-digest");created=...;keyid="shared-key";alg="hmac-sha256"
  Signature: sig1=:...base64...:
  
  Response: 200 OK
  {"status":"success","message":"Signature verified","verified_at":"..."}
  ```
- Server output:
  ```
  [INFO] POST /api/verify - Signature verification: SUCCESS
  ```

**Success Criteria**: ✅ Client signs request, server verifies and returns 200 OK

---

## Scenario 3: Send Signed GET Request

**Objective**: Verify signature works for requests without body

**Steps**:
1. Ensure server is running
2. Run client script:
   ```bash
   bun run src/client.ts --method GET --url http://localhost:3000/api/echo
   ```
3. Observe response with echoed request info

**Expected Result**:
- Client output:
  ```
  Sending signed request to http://localhost:3000/api/echo
  Signature-Input: sig1=("@method" "@path" "@authority");created=...;keyid="shared-key";alg="hmac-sha256"
  Signature: sig1=:...base64...:
  
  Response: 200 OK
  {"status":"success","method":"GET","path":"/api/echo","verified_at":"..."}
  ```

**Success Criteria**: ✅ GET request signed and verified without content-digest

---

## Scenario 4: Invalid Signature Rejection

**Objective**: Verify server rejects requests with invalid signatures

**Steps**:
1. Ensure server is running
2. Send request with manually crafted invalid signature:
   ```bash
   curl -X POST http://localhost:3000/api/verify \
     -H "Signature-Input: sig1=(\"@method\" \"@path\" \"@authority\");created=$(date +%s);keyid=\"shared-key\";alg=\"hmac-sha256\"" \
     -H "Signature: sig1=:INVALIDSIGNATURE=:" \
     -H "Content-Type: application/json" \
     -d '{"message":"test"}'
   ```
3. Observe 401 Unauthorized response

**Expected Result**:
- Response: `401 Unauthorized`
- Body: `{"status":"error","message":"Invalid signature"}`
- Server logs: `[ERROR] POST /api/verify - Signature verification: FAILED`

**Success Criteria**: ✅ Server rejects invalid signature with 401

---

## Scenario 5: Missing Signature Headers

**Objective**: Verify server rejects requests without signature headers

**Steps**:
1. Ensure server is running
2. Send unsigned request:
   ```bash
   curl -X POST http://localhost:3000/api/verify \
     -H "Content-Type: application/json" \
     -d '{"message":"unsigned"}'
   ```
3. Observe 401 Unauthorized response

**Expected Result**:
- Response: `401 Unauthorized`
- Body: `{"status":"error","message":"Missing Signature or Signature-Input header"}`

**Success Criteria**: ✅ Server rejects unsigned request with 401

---

## Scenario 6: Wrong Shared Secret

**Objective**: Verify signature fails when client and server use different keys

**Steps**:
1. Stop server
2. Change server's `HMAC_SECRET` environment variable:
   ```bash
   export HMAC_SECRET="differentkey0123456789abcdef0123456789abcdef0123456789abcdef"
   ```
3. Restart server with new key
4. Run client with original key (from .env):
   ```bash
   bun run src/client.ts --method POST --url http://localhost:3000/api/verify --body '{"message":"test"}'
   ```
5. Observe 401 Unauthorized response

**Expected Result**:
- Response: `401 Unauthorized`
- Body: `{"status":"error","message":"Invalid signature"}`
- Server logs: Signature verification failed

**Success Criteria**: ✅ Mismatched keys cause signature verification failure

**Cleanup**: Restore original `HMAC_SECRET` and restart server

---

## Scenario 7: Content-Digest Verification

**Objective**: Verify server validates request body integrity via content-digest

**Steps**:
1. Ensure server is running
2. Send request with valid signature but modified body:
   ```bash
   # This requires manually crafting a request with signature for one body
   # but sending a different body - demonstrates digest mismatch
   # (Client script should prevent this, but manual curl can test it)
   ```
3. Observe 401 or 400 error

**Expected Result**:
- Server rejects request due to content-digest mismatch
- Error message indicates digest verification failure

**Success Criteria**: ✅ Server detects body tampering via digest check

**Note**: This scenario requires manual signature crafting or modified client script to demonstrate.

---

## Scenario 8: Timestamp Validation

**Objective**: Verify `created` timestamp is included in signature

**Steps**:
1. Run client with verbose logging:
   ```bash
   bun run src/client.ts --method POST --url http://localhost:3000/api/verify --body '{"message":"timestamp test"}' --verbose
   ```
2. Observe `created` timestamp in Signature-Input header
3. Verify timestamp is current Unix time (within a few seconds)

**Expected Result**:
- Signature-Input includes `created=<unix-timestamp>`
- Timestamp matches current time (±5 seconds)
- Server logs timestamp for debugging

**Success Criteria**: ✅ Timestamp is included and accurate

**Note**: Timestamp validation (expiration check) is not implemented in MVP.

---

## Edge Case Tests

### EC1: Empty Request Body (POST)
```bash
bun run src/client.ts --method POST --url http://localhost:3000/api/verify --body ''
```
**Expected**: Request succeeds with empty body digest

### EC2: Large Request Body
```bash
# Generate 1MB JSON payload
bun run src/client.ts --method POST --url http://localhost:3000/api/verify --body "$(python3 -c 'import json; print(json.dumps({"data": "x"*1000000}))')"
```
**Expected**: Request succeeds, digest covers full body

### EC3: Special Characters in Body
```bash
bun run src/client.ts --method POST --url http://localhost:3000/api/verify --body '{"message":"Test with émojis 🎉 and \"quotes\""}'
```
**Expected**: Request succeeds, UTF-8 handled correctly

### EC4: Query Parameters in URL
```bash
bun run src/client.ts --method GET --url "http://localhost:3000/api/echo?foo=bar&baz=qux"
```
**Expected**: Query parameters included in @path component, signature valid

---

## Performance Validation

### PV1: Signature Generation Speed
```bash
# Run 100 signing operations
time for i in {1..100}; do
  bun run src/client.ts --method GET --url http://localhost:3000/api/echo > /dev/null
done
```
**Target**: <10ms average per signature generation

### PV2: Signature Verification Speed
```bash
# Monitor server response times under load
# (Requires load testing tool like `ab` or `wrk`)
ab -n 1000 -c 10 -T application/json http://localhost:3000/health
```
**Target**: <50ms per verification (p95)

**Note**: These are guidelines, not hard requirements for MVP.

---

## Troubleshooting

### Issue: "Missing HMAC_SECRET environment variable"
**Solution**: Create `.env` file with `HMAC_SECRET=<your-key>`

### Issue: "Connection refused" when running client
**Solution**: Ensure server is running on port 3000

### Issue: "Invalid signature" for all requests
**Solution**: Verify client and server use same `HMAC_SECRET` value

### Issue: Server crashes on startup
**Solution**: Check Bun version (`bun --version`), should be 1.1+

---

## Summary Checklist

Run these scenarios in order to validate the implementation:

- [ ] Scenario 1: Server starts successfully
- [ ] Scenario 2: Signed POST request works
- [ ] Scenario 3: Signed GET request works
- [ ] Scenario 4: Invalid signature rejected
- [ ] Scenario 5: Missing signature rejected
- [ ] Scenario 6: Wrong key detected
- [ ] Scenario 7: Content-digest verified
- [ ] Scenario 8: Timestamp included

**All scenarios passing = Implementation complete! ✅**
