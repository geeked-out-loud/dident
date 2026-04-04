import nacl from "tweetnacl";
import * as bip39 from "bip39";
import baseX from "base-x";

const BASE58_ALPHABET =
  "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const bs58 = baseX(BASE58_ALPHABET);

function encodeBase58btc(buffer: Buffer): string {
  return bs58.encode(buffer);
}

function decodeBase58btc(encoded: string): Buffer {
  return Buffer.from(bs58.decode(encoded));
}

/**
 * Generate a random Ed25519 key pair
 * Returns both keys as base58btc encoded strings
 */
export function generateKeyPair(): { publicKey: string; privateKey: string } {
  const keyPair = nacl.sign.keyPair();
  return {
    publicKey: encodeBase58btc(Buffer.from(keyPair.publicKey)),
    // nacl secretKey is 64 bytes (seed + publicKey), we store full 64 bytes
    privateKey: encodeBase58btc(Buffer.from(keyPair.secretKey)),
  };
}

/**
 * Generate a random 12-word BIP39 mnemonic
 */
export function generateMnemonic(): string {
  return bip39.generateMnemonic(128); // 128 bits = 12 words
}

/**
 * Derive Ed25519 public key from a BIP39 mnemonic
 * Returns base58btc encoded public key
 */
export function derivePublicKeyFromMnemonic(mnemonic: string): string {
  if (!bip39.validateMnemonic(mnemonic)) {
    throw new Error("Invalid mnemonic phrase");
  }

  const seed = bip39.mnemonicToSeedSync(mnemonic);
  const seed32 = seed.slice(0, 32);
  const keyPair = nacl.sign.keyPair.fromSeed(new Uint8Array(seed32));

  return encodeBase58btc(Buffer.from(keyPair.publicKey));
}

/**
 * Derive full Ed25519 key pair from a BIP39 mnemonic
 * Returns both keys as base58btc encoded strings
 */
export function deriveKeyPairFromMnemonic(mnemonic: string): {
  publicKey: string;
  privateKey: string;
} {
  if (!bip39.validateMnemonic(mnemonic)) {
    throw new Error("Invalid mnemonic phrase");
  }

  const seed = bip39.mnemonicToSeedSync(mnemonic);
  const seed32 = seed.slice(0, 32);
  const keyPair = nacl.sign.keyPair.fromSeed(new Uint8Array(seed32));

  return {
    publicKey: encodeBase58btc(Buffer.from(keyPair.publicKey)),
    privateKey: encodeBase58btc(Buffer.from(keyPair.secretKey)),
  };
}

/**
 * Sign a message string using a base58btc-encoded private key
 * Returns base64url-encoded signature
 */
export function signMessage(message: string, privateKey: string): string {
  const privateKeyBytes = decodeBase58btc(privateKey);
  const messageBytes = new TextEncoder().encode(message);

  const signature = nacl.sign.detached(
    messageBytes,
    new Uint8Array(privateKeyBytes)
  );

  return Buffer.from(signature)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=/g, "");
}

/**
 * Verify a signature made with signMessage()
 * Returns true if signature is valid
 */
export function verifySignature(
  message: string,
  signature: string,
  publicKey: string
): boolean {
  try {
    const publicKeyBytes = decodeBase58btc(publicKey);
    const messageBytes = new TextEncoder().encode(message);

    const base64 = signature.replace(/-/g, "+").replace(/_/g, "/");
    const signatureBytes = Buffer.from(base64, "base64");

    return nacl.sign.detached.verify(
      messageBytes,
      new Uint8Array(signatureBytes),
      new Uint8Array(publicKeyBytes)
    );
  } catch {
    return false;
  }
}