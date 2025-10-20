/**
 * Ed25519 Key Pair Generator
 * Generates Ed25519 key pairs for HTTP Message Signatures
 */

import { computeJWKThumbprint } from "../src/lib/signature";
import { generateKeyPairSync, createPublicKey } from "crypto";

const { publicKey, privateKey } = generateKeyPairSync("ed25519", {
  publicKeyEncoding: { type: "spki", format: "pem" },
  privateKeyEncoding: {
    type: "pkcs8",
    format: "pem",
    // A password used to encrypt the private key. When set, you would need this password to decrypt and use the private key later.
    passphrase: "your-secure-passphrase",
    // The encryption algorithm to use for encrypting the private key with the passphrase (e.g., 'aes-256-cbc').
    cipher: "aes-256-cbc",
  },
});

// Compute JWK thumbprint for web-bot-auth keyid (T019)
const publicKeyObject = createPublicKey(publicKey);
const thumbprint = computeJWKThumbprint(publicKeyObject);

console.log("=== ED25519 KEY PAIR GENERATED ===\n");
console.log("PRIVATE KEY (Client - keep secret):");
console.log(privateKey);
console.log("\nPUBLIC KEY (Server):");
console.log(publicKey);
console.log("\n=== WEB-BOT-AUTH KEYID ===");
console.log(`JWK Thumbprint (keyid): ${thumbprint}`);
console.log("(This is automatically computed by the client)\n");
console.log("\n=== Add to .env file ===\n");
console.log("# Private key for client (signing)");
console.log(`ED25519_PRIVATE_KEY="${privateKey.replace(/\n/g, "\\n")}"`);
console.log("\n# Public key for server (verification)");
console.log(`ED25519_PUBLIC_KEY="${publicKey.replace(/\n/g, "\\n")}"`);
console.log(
  "\nIMPORTANT: Keep the private key secret! Never commit it to version control."
);
