import { AddressInfo } from "net";
import nacl from "tweetnacl";
import {
  deriveDidFromPublicKey,
  encodeBase58btc,
  generateSampleDid,
  type VerifiableCredential,
  validateTimestamp,
} from "../../shared/src/index";
import { createIssuerApp } from "../src/api";
import { verifyCredentialSignature } from "../src/crypto";
import { Issuer } from "../src/issuer";

function createTestIssuer(): Issuer {
  const keyPair = nacl.sign.keyPair();
  const publicKey = encodeBase58btc(Buffer.from(keyPair.publicKey));
  const privateKey = encodeBase58btc(Buffer.from(keyPair.secretKey));
  const did = deriveDidFromPublicKey(publicKey);

  return new Issuer(did, publicKey, privateKey);
}

describe("Issuer", () => {
  it("issues a credential with required schema fields", () => {
    const issuer = createTestIssuer();
    const subjectDid = generateSampleDid();

    const credential = issuer.issueCredential(subjectDid, "alice", ["member"]);

    expect(credential.id).toBeTruthy();
    expect(credential.type).toEqual(["VerifiableCredential", "ForumAccessCredential"]);
    expect(credential.issuer).toBe(issuer.getDid());
    expect(validateTimestamp(credential.issuanceDate)).toBe(true);
    expect(credential.credentialSubject.id).toBe(subjectDid);
    expect(credential.credentialSubject.username).toBe("alice");
    expect(credential.credentialSubject.roles).toEqual(["member"]);
    expect(credential.proof.type).toBe("Ed25519Signature2020");
    expect(credential.proof.proofPurpose).toBe("assertionMethod");
    expect(credential.proof.verificationMethod).toBe(`${issuer.getDid()}#key-1`);
    expect(credential.proof.jws).toBeTruthy();
  });

  it("issues unique IDs and timestamps for multiple credentials", () => {
    const issuer = createTestIssuer();
    const subjectDid = generateSampleDid();

    const first = issuer.issueCredential(subjectDid, "alice", ["member"]);
    const second = issuer.issueCredential(subjectDid, "alice", ["member"]);

    expect(first.id).not.toBe(second.id);
    expect(first.issuanceDate).not.toBe(second.issuanceDate);
    expect(first.proof.created).not.toBe(second.proof.created);
  });

  it("produces credentials with verifiable signatures", () => {
    const issuer = createTestIssuer();
    const subjectDid = generateSampleDid();

    const credential = issuer.issueCredential(subjectDid, "alice", ["member"]);
    const isValid = verifyCredentialSignature(credential, issuer.getPublicKey());

    expect(isValid).toBe(true);
  });

  it("fails signature verification with wrong public key", () => {
    const issuer = createTestIssuer();
    const subjectDid = generateSampleDid();
    const credential = issuer.issueCredential(subjectDid, "alice", ["member"]);

    const wrongKeyPair = nacl.sign.keyPair();
    const wrongPublicKey = encodeBase58btc(Buffer.from(wrongKeyPair.publicKey));

    expect(verifyCredentialSignature(credential, wrongPublicKey)).toBe(false);
  });

  it("exposes issuer public key for external verifiers", () => {
    const issuer = createTestIssuer();

    expect(issuer.getPublicKey()).toBeTruthy();
    expect(typeof issuer.getPublicKey()).toBe("string");
  });

  it("rejects invalid input during issuance", () => {
    const issuer = createTestIssuer();

    expect(() =>
      issuer.issueCredential("not-a-did" as never, "alice", ["member"])
    ).toThrow("Invalid subjectDid format");
    expect(() => issuer.issueCredential(generateSampleDid(), "", ["member"])).toThrow(
      "Username must be a non-empty string"
    );
    expect(() => issuer.issueCredential(generateSampleDid(), "alice", [])).toThrow(
      "Roles must be a non-empty string array"
    );
  });
});

describe("Issuer API", () => {
  it("POST /credentials returns a signed credential for valid input", async () => {
    const issuer = createTestIssuer();
    const app = createIssuerApp(issuer);
    const server = app.listen(0);

    try {
      const address = server.address() as AddressInfo;
      const response = await fetch(`http://127.0.0.1:${address.port}/credentials`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          subjectDid: generateSampleDid(),
          username: "alice",
          roles: ["member", "writer"],
        }),
      });

      expect(response.status).toBe(200);
      const credential = (await response.json()) as VerifiableCredential;
      expect(credential.credentialSubject.username).toBe("alice");
      expect(credential.credentialSubject.roles).toEqual(["member", "writer"]);
      expect(credential.proof.type).toBe("Ed25519Signature2020");
      expect(verifyCredentialSignature(credential, issuer.getPublicKey())).toBe(true);
    } finally {
      await new Promise<void>((resolve, reject) => {
        server.close((error?: Error) => {
          if (error) reject(error);
          else resolve();
        });
      });
    }
  });

  it("POST /credentials rejects invalid input with 400", async () => {
    const issuer = createTestIssuer();
    const app = createIssuerApp(issuer);
    const server = app.listen(0);

    try {
      const address = server.address() as AddressInfo;
      const response = await fetch(`http://127.0.0.1:${address.port}/credentials`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          subjectDid: "not-a-did",
          username: "",
          roles: [],
        }),
      });

      expect(response.status).toBe(400);
      const body = (await response.json()) as { error?: string };
      expect(typeof body.error).toBe("string");
    } finally {
      await new Promise<void>((resolve, reject) => {
        server.close((error?: Error) => {
          if (error) reject(error);
          else resolve();
        });
      });
    }
  });
});
