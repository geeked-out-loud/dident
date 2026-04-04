/**
 * Crypto algorithm identifiers
 */
export const ALGORITHM = "Ed25519" as const;

/**
 * Proof type for verifiable credentials
 */
export const PROOF_TYPE = "Ed25519Signature2020" as const;

/**
 * Credential type identifiers
 */
export const CREDENTIAL_TYPES = [
  "VerifiableCredential",
  "ForumAccessCredential",
] as const;

/**
 * Challenge TTL in milliseconds (5 minutes)
 */
export const CHALLENGE_TTL_MS = 5 * 60 * 1000;

/**
 * Session TTL in milliseconds (24 hours)
 */
export const SESSION_TTL_MS = 24 * 60 * 60 * 1000;

/**
 * DID method identifier
 */
export const DID_METHOD = "did:dident" as const;

/**
 * Error codes
 */
export const ERROR_CODES = {
  INVALID_DID: "INVALID_DID",
  INVALID_SIGNATURE: "INVALID_SIGNATURE",
  EXPIRED_CHALLENGE: "EXPIRED_CHALLENGE",
  REPLAY_DETECTED: "REPLAY_DETECTED",
  INVALID_CREDENTIAL: "INVALID_CREDENTIAL",
  EXPIRED_CREDENTIAL: "EXPIRED_CREDENTIAL",
  INVALID_TIMESTAMP: "INVALID_TIMESTAMP",
} as const;
