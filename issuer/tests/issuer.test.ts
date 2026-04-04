import request from "supertest";
import { generateSampleDid, generateSamplePublicKey } from "../../shared/src";
import { Issuer } from "../src/issuer";
import { createIssuerApi } from "../src/api";
import { verifyCredentialSignature } from "../src/crypto";
import { ISSUER_DID, ISSUER_PRIVATE_KEY, ISSUER_PUBLIC_KEY } from "../src/config";

const issuer = new Issuer(ISSUER_DID, ISSUER_PRIVATE_KEY, ISSUER_PUBLIC_KEY);
const app = createIssuerApi(issuer);
const subjectDid = generateSampleDid();

describe("Issuer Service", () => {
  test("creates a signed verifiable credential", () => {
    const credential = issuer.issueCredential(subjectDid, "alice", ["member"]);

    expect(credential.id).toContain("urn:uuid:");
    expect(credential.type).toEqual(["VerifiableCredential", "ForumAccessCredential"]);
    expect(credential.issuer).toBe(ISSUER_DID);
    expect(typeof credential.issuanceDate).toBe("string");
    expect(new Date(credential.issuanceDate).toString()).not.toBe("Invalid Date");
    expect(credential.credentialSubject).toEqual({
      id: subjectDid,
      username: "alice",
      roles: ["member"],
    });
    expect(credential.proof.type).toBe("Ed25519Signature2020");
    expect(credential.proof.verificationMethod).toBe(`${ISSUER_DID}#key-1`);
    expect(typeof credential.proof.jws).toBe("string");
    expect(credential.proof.jws.length).toBeGreaterThan(0);
  });

  test("issues unique credential IDs for distinct requests", () => {
    const first = issuer.issueCredential(subjectDid, "alice", ["member"]);
    const second = issuer.issueCredential(subjectDid, "bob", ["moderator"]);

    expect(first.id).not.toBe(second.id);
  });

  test("verifies a valid credential signature", () => {
    const credential = issuer.issueCredential(subjectDid, "alice", ["member"]);
    expect(verifyCredentialSignature(credential, ISSUER_PUBLIC_KEY)).toBe(true);
  });

  test("rejects invalid credential signatures with wrong public key", () => {
    const credential = issuer.issueCredential(subjectDid, "alice", ["member"]);
    const wrongPublicKey = generateSamplePublicKey();

    expect(verifyCredentialSignature(credential, wrongPublicKey)).toBe(false);
  });

  test("POST /credentials returns 200 and a signed credential", async () => {
    const response = await request(app)
      .post("/credentials")
      .send({
        subjectDid,
        username: "alice",
        roles: ["member"],
      })
      .expect(200);

    expect(response.body).toHaveProperty("id");
    expect(response.body).toHaveProperty("proof");
    expect(typeof response.body.proof.jws).toBe("string");
    expect(response.body.proof.jws.length).toBeGreaterThan(0);
  });

  test("POST /credentials returns 400 for invalid request body", async () => {
    await request(app)
      .post("/credentials")
      .send({ subjectDid, username: "", roles: ["member"] })
      .expect(400);
  });
});
