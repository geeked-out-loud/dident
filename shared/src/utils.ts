import { DidString, AuthChallenge } from "./contracts";

/**
 * Base58btc alphabet (Bitcoin's base58 minus characters 0, O, I, l)
 */
const BASE58BTCAlphabet =
  "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

/**
 * Encode bytes to base58btc string
 */
export function encodeBase58btc(buffer: Buffer): string {
  if (buffer.length === 0) return "";

  let encoded = "";
  let num = 0n;

  // Convert buffer to big integer
  for (const byte of buffer) {
    num = num * 256n + BigInt(byte);
  }

  // Convert to base58btc
  if (num === 0n) {
    encoded = BASE58BTCAlphabet[0];
  } else {
    while (num > 0n) {
      const remainder = num % 58n;
      encoded = BASE58BTCAlphabet[Number(remainder)] + encoded;
      num = num / 58n;
    }
  }

  // Add leading characters for leading zero bytes
  for (const byte of buffer) {
    if (byte === 0) {
      encoded = BASE58BTCAlphabet[0] + encoded;
    } else {
      break;
    }
  }

  return encoded;
}

/**
 * Decode base58btc string to bytes
 */
export function decodeBase58btc(encoded: string): Buffer {
  if (encoded.length === 0) return Buffer.alloc(0);

  let num = 0n;

  for (const char of encoded) {
    const digit = BASE58BTCAlphabet.indexOf(char);
    if (digit === -1) {
      throw new Error(`Invalid base58btc character: ${char}`);
    }
    num = num * 58n + BigInt(digit);
  }

  // Convert big integer to buffer
  const bytes: number[] = [];
  while (num > 0n) {
    bytes.unshift(Number(num % 256n));
    num = num / 256n;
  }

  // Add leading zero bytes
  for (const char of encoded) {
    if (char === BASE58BTCAlphabet[0]) {
      bytes.unshift(0);
    } else {
      break;
    }
  }

  return Buffer.from(bytes);
}

/**
 * Derive DID from Ed25519 public key (base58btc encoded)
 * Input: base58btc-encoded public key
 * Output: did:dident:<base58btc(publicKey)>
 */
export function deriveDidFromPublicKey(publicKey: string): DidString {
  // Validate that it's a valid base58btc string
  try {
    decodeBase58btc(publicKey);
  } catch (e) {
    throw new Error(`Invalid public key format: must be base58btc encoded`);
  }

  const did = `did:dident:${publicKey}` as DidString;
  return did;
}

/**
 * Validate DID format
 * Must match: did:dident:${base58btc}
 */
export function validateDidFormat(did: string): boolean {
  if (!did.startsWith("did:dident:")) {
    return false;
  }

  const idPart = did.slice("did:dident:".length);
  if (idPart.length === 0) {
    return false;
  }

  // Check if it's valid base58btc
  try {
    decodeBase58btc(idPart);
    return true;
  } catch {
    return false;
  }
}

/**
 * Canonicalize challenge for signing
 * Produces deterministic JSON string (sorted keys, no whitespace)
 */
export function canonicalizeChallengePayload(challenge: AuthChallenge): string {
  const canonical = {
    challengeId: challenge.challengeId,
    did: challenge.did,
    domain: challenge.domain,
    issuedAt: challenge.issuedAt,
    nonce: challenge.nonce,
  };

  // Sort keys and stringify with no whitespace
  return JSON.stringify(canonical, Object.keys(canonical).sort());
}

/**
 * Validate ISO-8601 timestamp
 */
export function validateTimestamp(iso8601: string): boolean {
  const date = new Date(iso8601);
  return !isNaN(date.getTime());
}

/**
 * Check if timestamp has not expired
 */
export function isTimestampExpired(expiresAt: string): boolean {
  const now = new Date();
  const expiry = new Date(expiresAt);
  return now > expiry;
}

/**
 * Generate current ISO-8601 timestamp
 */
export function getCurrentTimestamp(): string {
  return new Date().toISOString();
}

/**
 * Add milliseconds to current time and return as ISO-8601
 */
export function getTimestampPlusMsFromNow(ms: number): string {
  const futureDate = new Date(Date.now() + ms);
  return futureDate.toISOString();
}
