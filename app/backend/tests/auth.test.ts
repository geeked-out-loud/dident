import nacl from "tweetnacl";
import {
  deriveDidFromPublicKey,
  encodeBase58btc,
  generateSampleDid,
  type AuthSignaturePackage,
  type DidString,
} from "../../../shared/src/index";
import { wallet } from "../../../wallet/src/index";
import { clearIdentity } from "../../../wallet/src/identity";
import { AuthService } from "../src/idp/auth";
import { ChallengeManager } from "../src/idp/challenge";
import { CredentialVerifier } from "../src/idp/credentials";
import { Issuer } from "../../../issuer/src/issuer";

describe("ChallengeManager", () => {
  it("creates a challenge with nonce and timestamps", () => {
    const manager = new ChallengeManager();
    const challenge = manager.createChallenge(generateSampleDid());

    expect(challenge.challengeId).toBeTruthy();
    expect(challenge.nonce).toHaveLength(64);
    expect(challenge.did).toMatch(/^did:dident:/);
    expect(challenge.issuedAt).toBeTruthy();
    expect(challenge.expiresAt).toBeTruthy();
    expect(manager.verifyChallengeNotExpired(challenge)).toBe(true);
  });

  it("treats past challenge as expired", () => {
    const manager = new ChallengeManager();
    const did = generateSampleDid();
    const challenge = manager.createChallenge(did);
    const expiredChallenge = {
      ...challenge,
      expiresAt: new Date(Date.now() - 1000).toISOString(),
    };

    expect(manager.verifyChallengeNotExpired(expiredChallenge)).toBe(false);
  });
});

describe("AuthService", () => {
  beforeEach(() => {
    clearIdentity();
  });

  it("verifies valid wallet signature and blocks replay", async () => {
    const manager = new ChallengeManager();
    const authService = new AuthService(manager, 24 * 60 * 60 * 1000, "test-secret");

    const identity = await wallet.createIdentity();
    const challenge = manager.createChallenge(identity.did);
    const pkg = await wallet.signChallenge(challenge);

    expect(authService.verifySignaturePackage(pkg, challenge)).toBe(true);
    expect(authService.verifySignaturePackage(pkg, challenge)).toBe(false);
  });

  it("rejects DID/public key mismatch", async () => {
    const manager = new ChallengeManager();
    const authService = new AuthService(manager, 24 * 60 * 60 * 1000, "test-secret");

    const identity = await wallet.createIdentity();
    const challenge = manager.createChallenge(identity.did);
    const pkg = await wallet.signChallenge(challenge);

    const tampered: AuthSignaturePackage = {
      ...pkg,
      did: generateSampleDid(),
    };

    expect(authService.verifySignaturePackage(tampered, challenge)).toBe(false);
  });

  it("issues and validates session tokens", async () => {
    const manager = new ChallengeManager();
    const authService = new AuthService(manager, 60_000, "test-secret");

    const identity = await wallet.createIdentity();
    const token = authService.issueSessionToken(identity.did);
    const decoded = authService.verifySessionToken(token);

    expect(decoded).toEqual({ did: identity.did });
  });

  it("rejects expired session tokens", async () => {
    const manager = new ChallengeManager();
    const authService = new AuthService(manager, -1, "test-secret");

    const identity = await wallet.createIdentity();
    const token = authService.issueSessionToken(identity.did);
    const decoded = authService.verifySessionToken(token);

    expect(decoded).toBeNull();
  });
});

describe("CredentialVerifier", () => {
  function createTestIssuer(): Issuer {
    const keyPair = nacl.sign.keyPair();
    const publicKey = encodeBase58btc(Buffer.from(keyPair.publicKey));
    const privateKey = encodeBase58btc(Buffer.from(keyPair.secretKey));
    const did = deriveDidFromPublicKey(publicKey);

    return new Issuer(did, publicKey, privateKey);
  }

  it("verifies credential signature and subject binding", () => {
    const issuer = createTestIssuer();
    const verifier = new CredentialVerifier(issuer.getPublicKey());

    const subjectDid = generateSampleDid();
    const credential = issuer.issueCredential(subjectDid, "alice", ["member"]);

    expect(verifier.verifyCredentialSignature(credential, issuer.getPublicKey())).toBe(true);
    expect(
      verifier.verifyCredentialSubjectMatchesUser(credential, subjectDid as DidString)
    ).toBe(true);
    expect(verifier.verifyCredentialNotExpired(credential)).toBe(true);
  });

  it("fails verification for tampered credential payload", () => {
    const issuer = createTestIssuer();
    const verifier = new CredentialVerifier(issuer.getPublicKey());

    const subjectDid = generateSampleDid();
    const credential = issuer.issueCredential(subjectDid, "alice", ["member"]);
    const tampered = {
      ...credential,
      credentialSubject: {
        ...credential.credentialSubject,
        roles: ["admin"],
      },
    };

    expect(verifier.verifyCredentialSignature(tampered, issuer.getPublicKey())).toBe(false);
  });
});
