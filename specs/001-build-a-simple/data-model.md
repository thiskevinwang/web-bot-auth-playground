# Data Model: RFC9421 HTTP Message Signatures

**Feature**: RFC9421 HTTP Message Signatures App  
**Date**: 2025-10-03  
**Status**: Complete

## Core Entities

### 1. SignatureInput

Represents the metadata for an HTTP message signature (from `Signature-Input` header).

**Fields**:
- `keyid`: string - Identifier for the key used to sign (e.g., "shared-key")
- `algorithm`: string - Signature algorithm (e.g., "hmac-sha256")
- `created`: number - Unix timestamp when signature was created
- `coveredComponents`: string[] - List of components included in signature (e.g., ["@method", "@path", "@authority", "content-digest"])

**Validation Rules**:
- `keyid` MUST be non-empty string
- `algorithm` MUST be "hmac-sha256" (only supported algorithm in MVP)
- `created` MUST be positive integer (Unix timestamp in seconds)
- `coveredComponents` MUST be non-empty array
- `coveredComponents` MUST include at least `@method` and `@path`

**RFC9421 Format** (header value):
```
sig1=("@method" "@path" "@authority" "content-digest");created=1696348800;keyid="shared-key";alg="hmac-sha256"
```

**TypeScript Type**:
```typescript
interface SignatureInput {
  keyid: string;
  algorithm: string;
  created: number;
  coveredComponents: string[];
}
```

### 2. SignatureBase

Canonical string representation of covered components for signing.

**Fields**:
- `components`: Map<string, string> - Component name → component value
- `canonicalString`: string - Fully formatted signature base per RFC9421

**Format** (per RFC9421 Section 2.5):
```
"@method": POST
"@path": /api/verify
"@authority": localhost:3000
"content-digest": sha-256=X48E9qOokqqrvdts8nOJRJN3OWDUoyWxBf7kbu9DBPE=
"@signature-params": ("@method" "@path" "@authority" "content-digest");created=1696348800;keyid="shared-key";alg="hmac-sha256"
```

**Validation Rules**:
- Each component formatted as `"component-name": value\n`
- Derived components (@method, @path, @authority) use lowercase
- Header names normalized to lowercase
- Final line is `@signature-params` with metadata
- No trailing newline

**TypeScript Type**:
```typescript
interface SignatureBase {
  components: Map<string, string>;
  canonicalString: string;
}
```

### 3. HTTPRequest

Represents an HTTP request with signature headers.

**Fields**:
- `method`: string - HTTP method (GET, POST, etc.)
- `url`: string - Full URL including authority
- `headers`: Map<string, string> - HTTP headers (lowercase keys)
- `body`: string | null - Request body (null for GET)

**Derived Fields** (computed for signature):
- `@method`: HTTP method in uppercase
- `@path`: URL path with query string
- `@authority`: Host:port from URL
- `content-digest`: SHA-256 hash of body (if body present)

**Validation Rules**:
- `method` MUST be valid HTTP method
- `url` MUST be valid HTTP/HTTPS URL
- `headers` MUST include `signature` and `signature-input` for signed requests
- If `body` is non-null, `content-digest` header MUST be present

**TypeScript Type**:
```typescript
interface HTTPRequest {
  method: string;
  url: string;
  headers: Map<string, string>;
  body: string | null;
}
```

### 4. Signature

Represents a computed or received signature.

**Fields**:
- `bytes`: Uint8Array - Raw signature bytes
- `base64`: string - Base64-encoded signature (for HTTP header)
- `input`: SignatureInput - Associated signature metadata

**Validation Rules**:
- `bytes` length MUST be 32 bytes for HMAC-SHA256
- `base64` MUST be valid base64 string
- `input` MUST be valid SignatureInput

**RFC9421 Format** (header value):
```
sig1=:X48E9qOokqqrvdts8nOJRJN3OWDUoyWxBf7kbu9DBPE=:
```

**TypeScript Type**:
```typescript
interface Signature {
  bytes: Uint8Array;
  base64: string;
  input: SignatureInput;
}
```

### 5. SharedKey

Represents the HMAC shared secret.

**Fields**:
- `id`: string - Key identifier (e.g., "shared-key")
- `secret`: Buffer - Raw key bytes (32+ bytes recommended)

**Validation Rules**:
- `id` MUST be non-empty string
- `secret` MUST be at least 32 bytes for security
- `secret` MUST be kept confidential

**Storage**:
- Environment variable: `HMAC_SECRET` (hex-encoded string)
- Loaded at startup, cached in memory

**TypeScript Type**:
```typescript
interface SharedKey {
  id: string;
  secret: Buffer;
}
```

## Entity Relationships

```
HTTPRequest
  ├─> Signature (has one, via Signature header)
  └─> SignatureInput (has one, via Signature-Input header)

Signature
  ├─> SignatureInput (references)
  └─> SignatureBase (computed from HTTPRequest + SignatureInput)

SignatureBase
  ├─> HTTPRequest (derived from)
  └─> SignatureInput (includes metadata in @signature-params)

SharedKey
  └─> Used by Signature (for HMAC computation)
```

## State Transitions

### Client Signing Flow
```
1. HTTPRequest created (method, url, headers, body)
2. Content-Digest computed (if body present)
3. SignatureInput created (keyid, algorithm, created, coveredComponents)
4. SignatureBase constructed from HTTPRequest + SignatureInput
5. Signature computed (HMAC-SHA256 of SignatureBase using SharedKey)
6. Signature + SignatureInput added to HTTPRequest headers
7. HTTPRequest sent to server
```

### Server Verification Flow
```
1. HTTPRequest received
2. SignatureInput parsed from Signature-Input header
3. Signature parsed from Signature header
4. SignatureBase reconstructed from HTTPRequest + SignatureInput
5. Expected Signature computed (HMAC-SHA256 of SignatureBase using SharedKey)
6. Received Signature compared to Expected Signature
7. If match: Accept request (200)
   If mismatch: Reject request (401)
```

## Validation Summary

| Entity | Required Validations |
|--------|---------------------|
| SignatureInput | Non-empty keyid, algorithm="hmac-sha256", positive created, non-empty coveredComponents |
| SignatureBase | Proper formatting per RFC9421, includes all covered components, ends with @signature-params |
| HTTPRequest | Valid method, valid URL, required headers present, content-digest if body exists |
| Signature | 32-byte HMAC-SHA256, valid base64, valid SignatureInput |
| SharedKey | Non-empty id, 32+ byte secret |

## Notes

**Simplicity Principles**:
- No ORM or database - all entities are in-memory TypeScript interfaces
- No complex state management - entities created per request
- No caching - signatures verified on every request
- No persistence - SharedKey loaded from environment, never stored

**RFC9421 Compliance**:
- Signature-Input header format: `sig1=(...);created=...;keyid="...";alg="..."`
- Signature header format: `sig1=:base64bytes=:`
- SignatureBase format: Component per line, @signature-params last
- Component names: Lowercase, derived components prefixed with @
