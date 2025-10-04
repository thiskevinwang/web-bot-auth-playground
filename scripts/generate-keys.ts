/**
 * Ed25519 Key Pair Generator
 * Generates Ed25519 key pairs for HTTP Message Signatures
 */

import { generateKeyPairSync } from "crypto";

const { publicKey, privateKey } = generateKeyPairSync("ed25519", {
  publicKeyEncoding: { type: "spki", format: "pem" },
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
});

console.log("=== ED25519 KEY PAIR GENERATED ===\n");
console.log("PRIVATE KEY (Client - keep secret):");
console.log(privateKey);
console.log("\nPUBLIC KEY (Server):");
console.log(publicKey);
console.log("\n=== Add to .env file ===\n");
console.log("# Private key for client (signing)");
console.log(`ED25519_PRIVATE_KEY="${privateKey.replace(/\n/g, "\\n")}"`);
console.log("\n# Public key for server (verification)");
console.log(`ED25519_PUBLIC_KEY="${publicKey.replace(/\n/g, "\\n")}"`);
console.log(
  "\nIMPORTANT: Keep the private key secret! Never commit it to version control."
);
