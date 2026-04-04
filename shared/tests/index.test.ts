import {
  encodeBase58btc,
  decodeBase58btc,
  deriveDidFromPublicKey,
  validateDidFormat,
  canonicalizeChallengePayload,
  validateTimestamp,
  isTimestampExpired,
  generateSampleDid,
  generateSampleChallenge,
  generateSampleSignaturePackage,
  generateSampleCredential,
  CHALLENGE_TTL_MS,
} from "../src/index";

describe("Base58btc Encoding", () => {
  test("encodeBase58btc and decodeBase58btc are inverse operations", () => {
    const original = Buffer.from("hello world");
    const encoded = encodeBase58btc(original);
    const decoded = decodeBase58btc(encoded);

    expect(decoded).toEqual(original);
  });

  test("encodeBase58btc handles zero bytes", () => {
    const zeros = Buffer.from([0, 0, 0, 1, 2, 3]);
    const encoded = encodeBase58btc(zeros);
    const decoded = decodeBase58btc(encoded);

    expect(decoded).toEqual(zeros);
  });
});

describe("DID Derivation", () => {
  test("deriveDidFromPublicKey creates valid did:dident format", () => {
    const publicKey = encodeBase58btc(Buffer.from("a".repeat(32)));
    const did = deriveDidFromPublicKey(publicKey);

    expect(did).toMatch(/^did:dident:.+$/);
    expect(did).toContain(publicKey);
  });

  test("deriveDidFromPublicKey is deterministic", () => {
    const publicKey = encodeBase58btc(Buffer.from("test".padEnd(32, "0")));
    const did1 = deriveDidFromPublicKey(publicKey);
    const did2 = deriveDidFromPublicKey(publicKey);

    expect(did1).toBe(did2);
  });

  test("validateDidFormat accepts valid DIDs", () => {
    const publicKey = encodeBase58btc(Buffer.from("test".padEnd(32, "0")));
    const did = deriveDidFromPublicKey(publicKey);

    expect(validateDidFormat(did)).toBe(true);
  });

  test("validateDidFormat rejects invalid DIDs", () => {
    expect(validateDidFormat("invalid")).toBe(false);
    expect(validateDidFormat("did:other:abc")).toBe(false);
    expect(validateDidFormat("did:dident:")).toBe(false);
    expect(validateDidFormat("did:dident:!!!invalid!!!")).toBe(false);
  });
});

describe("Challenge Canonicalization", () => {
  test("canonicalizeChallengePayload produces deterministic output", () => {
    const challenge = generateSampleChallenge();
    const canonical1 = canonicalizeChallengePayload(challenge);
    const canonical2 = canonicalizeChallengePayload(challenge);

    expect(canonical1).toBe(canonical2);
  });

  test("canonicalizeChallengePayload is valid JSON", () => {
    const challenge = generateSampleChallenge();
    const canonical = canonicalizeChallengePayload(challenge);

    expect(() => JSON.parse(canonical)).not.toThrow();
  });

  test("canonicalizeChallengePayload sorts keys", () => {
    const challenge = generateSampleChallenge();
    const canonical = canonicalizeChallengePayload(challenge);
    const parsed = JSON.parse(canonical);

    const keys = Object.keys(parsed);
    const sortedKeys = [...keys].sort();

    expect(keys).toEqual(sortedKeys);
  });
});

describe("Timestamp Validation", () => {
  test("validateTimestamp accepts valid ISO-8601 timestamps", () => {
    const now = new Date().toISOString();
    expect(validateTimestamp(now)).toBe(true);
  });

  test("validateTimestamp rejects invalid timestamps", () => {
    expect(validateTimestamp("not a timestamp")).toBe(false);
    expect(validateTimestamp("2020-13-01T00:00:00Z")).toBe(false);
  });

  test("isTimestampExpired correctly identifies expired timestamps", () => {
    const pastDate = new Date(Date.now() - 1000).toISOString();
    const futureDate = new Date(Date.now() + 1000).toISOString();

    expect(isTimestampExpired(pastDate)).toBe(true);
    expect(isTimestampExpired(futureDate)).toBe(false);
  });
});

describe("Test Helpers", () => {
  test("generateSampleDid creates valid DIDs", () => {
    const did = generateSampleDid();
    expect(validateDidFormat(did)).toBe(true);
  });

  test("generateSampleChallenge creates valid challenges", () => {
    const challenge = generateSampleChallenge();

    expect(challenge.challengeId).toBeTruthy();
    expect(challenge.nonce).toBeTruthy();
    expect(validateDidFormat(challenge.did)).toBe(true);
    expect(challenge.domain).toBeTruthy();
    expect(validateTimestamp(challenge.issuedAt)).toBe(true);
    expect(validateTimestamp(challenge.expiresAt)).toBe(true);
    expect(isTimestampExpired(challenge.expiresAt)).toBe(false);
  });

  test("generateSampleSignaturePackage creates valid packages", () => {
    const pkg = generateSampleSignaturePackage();

    expect(validateDidFormat(pkg.did)).toBe(true);
    expect(pkg.challengeId).toBeTruthy();
    expect(pkg.nonce).toBeTruthy();
    expect(pkg.publicKey).toBeTruthy();
    expect(pkg.algorithm).toBe("Ed25519");
    expect(pkg.signature).toBeTruthy();
  });

  test("generateSampleCredential creates valid credentials", () => {
    const cred = generateSampleCredential();

    expect(cred.id).toBeTruthy();
    expect(cred.type).toContain("VerifiableCredential");
    expect(validateDidFormat(cred.issuer)).toBe(true);
    expect(validateTimestamp(cred.issuanceDate)).toBe(true);
    expect(cred.credentialSubject.username).toBeTruthy();
    expect(cred.proof.type).toBe("Ed25519Signature2020");
    expect(cred.proof.proofPurpose).toBe("assertionMethod");
  });
});
