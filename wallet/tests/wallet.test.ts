import { wallet } from "../src/index";
import { verifySignature } from "../src/crypto";
import { clearIdentity } from "../src/identity";
import {
  deriveDidFromPublicKey,
  generateSampleChallenge,
  generateSampleCredential,
  canonicalizeChallengePayload,
} from "@dident/shared";

// Reset identity between tests
beforeEach(() => {
  clearIdentity();
});

// ─── createIdentity() ────────────────────────────────────────────────────────

describe("createIdentity()", () => {
  it("creates an identity with a valid DID", async () => {
    const identity = await wallet.createIdentity();
    expect(identity.did).toMatch(/^did:dident:/);
  });

  it("returns a 12-word mnemonic", async () => {
    const identity = await wallet.createIdentity();
    const words = identity.mnemonic.trim().split(" ");
    expect(words.length).toBe(12);
  });

  it("creates different identities for different mnemonics", async () => {
    const identity1 = await wallet.createIdentity();
    clearIdentity();
    const identity2 = await wallet.createIdentity();
    expect(identity1.did).not.toBe(identity2.did);
    expect(identity1.mnemonic).not.toBe(identity2.mnemonic);
  });
});

// ─── DID consistency ─────────────────────────────────────────────────────────

describe("DID consistency", () => {
  it("same mnemonic produces the same DID", async () => {
    const identity1 = await wallet.createIdentity();
    const savedMnemonic = identity1.mnemonic;
    clearIdentity();
    const identity2 = await wallet.createIdentity(savedMnemonic);
    expect(identity1.did).toBe(identity2.did);
  });

  it("same public key produces same DID via shared utility", async () => {
    const identity = await wallet.createIdentity();
    const derivedDid = deriveDidFromPublicKey(identity.publicKey);
    expect(identity.did).toBe(derivedDid);
  });
});

// ─── Signing ─────────────────────────────────────────────────────────────────

describe("signChallenge()", () => {
  it("returns a valid AuthSignaturePackage", async () => {
    const identity = await wallet.createIdentity();
    const challenge = generateSampleChallenge();
    const pkg = await wallet.signChallenge(challenge);

    expect(pkg.did).toBe(identity.did);
    expect(pkg.challengeId).toBe(challenge.challengeId);
    expect(pkg.nonce).toBe(challenge.nonce);
    expect(pkg.publicKey).toBe(identity.publicKey);
    expect(pkg.algorithm).toBe("Ed25519");
  });

  it("signature is base64url encoded (no +, /, or = characters)", async () => {
    await wallet.createIdentity();
    const challenge = generateSampleChallenge();
    const pkg = await wallet.signChallenge(challenge);

    expect(pkg.signature).not.toMatch(/[+/=]/);
    expect(pkg.signature.length).toBeGreaterThan(0);
  });

  it("signature can be verified with the public key", async () => {
    const identity = await wallet.createIdentity();
    const challenge = generateSampleChallenge();
    const pkg = await wallet.signChallenge(challenge);

    const canonical = canonicalizeChallengePayload(challenge);
    const isValid = verifySignature(canonical, pkg.signature, identity.publicKey);
    expect(isValid).toBe(true);
  });

  it("signature is deterministic for same inputs", async () => {
    await wallet.createIdentity();
    const challenge = generateSampleChallenge();
    const pkg1 = await wallet.signChallenge(challenge);
    const pkg2 = await wallet.signChallenge(challenge);
    expect(pkg1.signature).toBe(pkg2.signature);
  });
});

// ─── Credential storage ───────────────────────────────────────────────────────

describe("credential storage", () => {
  it("stores and retrieves credentials", async () => {
    await wallet.createIdentity();
    const credential = generateSampleCredential();

    await wallet.storeCredential(credential);
    const credentials = await wallet.getCredentials();

    expect(credentials.length).toBe(1);
    expect(credentials[0]).toEqual(credential);
  });

  it("stores multiple credentials", async () => {
    await wallet.createIdentity();
    await wallet.storeCredential(generateSampleCredential());
    await wallet.storeCredential(generateSampleCredential());

    const credentials = await wallet.getCredentials();
    expect(credentials.length).toBe(2);
  });
});

// ─── Private key protection ───────────────────────────────────────────────────

describe("private key protection", () => {
  it("private key is not exposed in signChallenge response", async () => {
    const identity = await wallet.createIdentity();
    const challenge = generateSampleChallenge();
    const pkg = await wallet.signChallenge(challenge);

    const pkgString = JSON.stringify(pkg);
    expect(pkgString).not.toContain(identity.privateKey);
    expect(pkgString).not.toContain(identity.mnemonic);
  });

  it("getCredentials does not expose private key or mnemonic", async () => {
    const identity = await wallet.createIdentity();
    await wallet.storeCredential(generateSampleCredential());

    const credentials = await wallet.getCredentials();
    const credString = JSON.stringify(credentials);

    expect(credString).not.toContain(identity.privateKey);
    expect(credString).not.toContain(identity.mnemonic);
  });
});