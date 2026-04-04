import { randomBytes } from "crypto";
import {
  DidString,
  AuthChallenge,
  AuthSignaturePackage,
  VerifiableCredential,
} from "./contracts";
import {
  deriveDidFromPublicKey,
  encodeBase58btc,
  getCurrentTimestamp,
  getTimestampPlusMsFromNow,
} from "./utils";
import { CHALLENGE_TTL_MS, CREDENTIAL_TYPES, ALGORITHM } from "./constants";

/**
 * Generate a sample public key for testing
 * This is a mock Ed25519 public key (32 bytes, base58btc encoded)
 */
export function generateSamplePublicKey(): string {
  // Mock 32-byte Ed25519 public key
  const mockKey = Buffer.from(
    "8c8ae5c25fa14c6cb3f0c4c4c4c4c4c4c4c4c4c4c4c4c4c4c4c4c4c4c4c4c4",
    "hex"
  );
  return encodeBase58btc(mockKey);
}

/**
 * Generate a sample DID from a sample public key
 */
export function generateSampleDid(): DidString {
  const publicKey = generateSamplePublicKey();
  return deriveDidFromPublicKey(publicKey);
}

/**
 * Generate a sample auth challenge
 */
export function generateSampleChallenge(): AuthChallenge {
  const did = generateSampleDid();
  const issuedAt = getCurrentTimestamp();
  const expiresAt = getTimestampPlusMsFromNow(CHALLENGE_TTL_MS);

  return {
    challengeId: `challenge-${Date.now()}`,
    nonce: randomBytes(32).toString("hex"),
    did,
    domain: "localhost",
    issuedAt,
    expiresAt,
  };
}

/**
 * Generate a sample signature package
 */
export function generateSampleSignaturePackage(): AuthSignaturePackage {
  const challenge = generateSampleChallenge();
  const publicKey = generateSamplePublicKey();

  return {
    did: challenge.did,
    challengeId: challenge.challengeId,
    nonce: challenge.nonce,
    publicKey,
    algorithm: ALGORITHM,
    signature: randomBytes(64).toString("base64url"),
  };
}

/**
 * Generate a sample verifiable credential
 */
export function generateSampleCredential(): VerifiableCredential {
  const did = generateSampleDid();
  const issuerDid = generateSampleDid();
  const now = getCurrentTimestamp();

  return {
    id: `urn:uuid:${Date.now()}`,
    type: [...CREDENTIAL_TYPES] as [
      "VerifiableCredential",
      "ForumAccessCredential"
    ],
    issuer: issuerDid,
    issuanceDate: now,
    expirationDate: getTimestampPlusMsFromNow(365 * 24 * 60 * 60 * 1000), // 1 year
    credentialSubject: {
      id: did,
      username: "testuser",
      roles: ["user", "member"],
    },
    proof: {
      type: "Ed25519Signature2020",
      created: now,
      verificationMethod: `${issuerDid}#key-1`,
      proofPurpose: "assertionMethod",
      jws: randomBytes(64).toString("base64url"),
    },
  };
}
