# Test Suite Documentation

## Overview

The test suite validates the RFC9421 HTTP Message Signatures implementation using Bun's built-in test runner. All tests run without external dependencies.

## Running Tests

```bash
# Run all tests
bun test

# Run tests in watch mode
bun test --watch

# Run specific test file
bun test src/lib/signature.test.ts

# Run with coverage (if needed)
bun test --coverage
```

## Test Structure

### Test File: `src/lib/signature.test.ts`

**Total**: 29 tests across 8 test suites

#### 1. parseSignatureInput (4 tests)
- ✅ Valid Signature-Input header parsing
- ✅ Parsing with content-digest component
- ✅ Error handling for malformed headers
- ✅ Error handling for missing parameters

#### 2. parseSignature (3 tests)
- ✅ Valid Signature header parsing
- ✅ Error handling for malformed headers
- ✅ Special character handling in base64

#### 3. buildSignatureBase (5 tests)
- ✅ GET request without headers
- ✅ POST request with content-digest
- ✅ Error handling for missing headers
- ✅ HTTP method normalization (uppercase)
- ✅ Canonical formatting per RFC9421

#### 4. signRequest (3 tests)
- ✅ Consistent HMAC-SHA256 signature generation
- ✅ Different signatures for different inputs
- ✅ Different signatures for different secrets
- ✅ Base64 output validation

#### 5. verifySignature (4 tests)
- ✅ Valid signature verification
- ✅ Invalid signature rejection
- ✅ Wrong secret detection
- ✅ Modified content detection

#### 6. computeContentDigest (5 tests)
- ✅ SHA-256 digest computation
- ✅ Consistent digests for same content
- ✅ Different digests for different content
- ✅ Empty body handling
- ✅ Unicode character support

#### 7. formatSignatureHeaders (3 tests)
- ✅ Signature-Input and Signature header formatting
- ✅ Content-digest component inclusion
- ✅ Custom keyid handling

#### 8. End-to-End Workflows (3 tests)
- ✅ Complete GET request signing and verification
- ✅ Complete POST request with body
- ✅ Tampered body detection

## Test Coverage

### Functions Tested
- [x] `parseSignatureInput()` - 4 tests
- [x] `parseSignature()` - 3 tests
- [x] `buildSignatureBase()` - 5 tests
- [x] `signRequest()` - 3 tests
- [x] `verifySignature()` - 4 tests
- [x] `computeContentDigest()` - 5 tests
- [x] `formatSignatureHeaders()` - 3 tests

### Security Scenarios
- [x] Invalid signature rejection
- [x] Wrong shared secret detection
- [x] Content tampering detection
- [x] Malformed header handling
- [x] Missing required headers

### Edge Cases
- [x] Empty request bodies
- [x] Unicode characters in JSON
- [x] Case-insensitive HTTP methods
- [x] Base64 special characters
- [x] Different timestamp values

## Example Test Output

```
bun test v1.2.21

src/lib/signature.test.ts:
✓ parseSignatureInput > should parse valid Signature-Input header [1.46ms]
✓ parseSignatureInput > should parse Signature-Input with content-digest [0.05ms]
✓ parseSignatureInput > should throw error for malformed header [0.14ms]
...
✓ end-to-end signature workflow > should reject request with tampered body [0.05ms]

 29 pass
 0 fail
 40 expect() calls
Ran 29 tests across 1 file. [22.00ms]
```

## Test Philosophy

Per the project constitution (Principle III: Ship Fast):
- **Unit tests for core library only**: Focus on cryptographic correctness
- **Bun built-in test framework**: Zero external test dependencies
- **Fast execution**: Entire suite runs in ~22ms
- **No mocking**: Tests use real crypto operations
- **Manual integration testing**: Server/client tested via quickstart.md scenarios

## Adding New Tests

When adding new functionality:

1. Add tests to `src/lib/signature.test.ts`
2. Follow the existing structure (describe/test blocks)
3. Test both happy path and error cases
4. Include edge cases (empty values, unicode, etc.)
5. Run `bun test` to verify all tests pass

Example:
```typescript
import { describe, test, expect } from "bun:test";
import { myNewFunction } from "./signature";

describe("myNewFunction", () => {
  test("should handle valid input", () => {
    const result = myNewFunction("input");
    expect(result).toBe("expected");
  });

  test("should throw error for invalid input", () => {
    expect(() => myNewFunction("")).toThrow("Error message");
  });
});
```

## Continuous Integration

To integrate with CI/CD pipelines:

```yaml
# Example GitHub Actions workflow
name: Test
on: [push, pull_request]
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: oven-sh/setup-bun@v1
      - run: bun install
      - run: bun test
```

## Performance Benchmarks

Test suite performance (from latest run):
- **Total runtime**: ~22ms
- **Average test time**: ~0.76ms per test
- **Setup overhead**: ~1.5ms (first test)
- **Cryptographic operations**: <1ms per operation

The test suite is optimized for fast feedback during development.

## Known Limitations

1. **No server/client integration tests**: These are tested manually via quickstart.md
2. **No network tests**: HTTP requests tested in manual scenarios
3. **No performance tests**: Basic performance measured in manual testing
4. **No fuzzing**: Input validation tested with specific edge cases only

These limitations are intentional per the constitution's "Ship Fast" principle.
