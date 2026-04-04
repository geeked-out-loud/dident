// Type definitions
export type { DidString, Ed25519KeyPair, AuthChallenge, AuthSignaturePackage, CredentialSubject, CredentialProof, VerifiableCredential } from "./contracts";

// Utils
export {
  encodeBase58btc,
  decodeBase58btc,
  deriveDidFromPublicKey,
  validateDidFormat,
  canonicalizeChallengePayload,
  validateTimestamp,
  isTimestampExpired,
  getCurrentTimestamp,
  getTimestampPlusMsFromNow,
} from "./utils";

// Constants
export {
  ALGORITHM,
  PROOF_TYPE,
  CREDENTIAL_TYPES,
  CHALLENGE_TTL_MS,
  SESSION_TTL_MS,
  DID_METHOD,
  ERROR_CODES,
} from "./constants";

// Test helpers
export {
  generateSamplePublicKey,
  generateSampleDid,
  generateSampleChallenge,
  generateSampleSignaturePackage,
  generateSampleCredential,
} from "./test-helpers";
