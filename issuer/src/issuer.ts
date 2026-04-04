import crypto from "crypto";

import type {
  DidString,
  VerifiableCredential,
  CredentialSubject,
} from "../../shared/src";

import { validateDidFormat } from "../../shared/src";
import { signCredential } from "./crypto";

export class Issuer {
  public issuerDid: DidString;
  public issuerPublicKey: string;
  public issuerPrivateKey: string;

  constructor(
    issuerDid: DidString,
    issuerPrivateKey: string,
    issuerPublicKey: string
  ) {
    if (!validateDidFormat(issuerDid)) {
      throw new Error("Invalid issuer DID format");
    }

    this.issuerDid = issuerDid;
    this.issuerPrivateKey = issuerPrivateKey;
    this.issuerPublicKey = issuerPublicKey;
  }

  public issueCredential(
    subjectDid: DidString,
    username: string,
    roles: string[]
  ): VerifiableCredential {
    // ✅ Validation
    if (!validateDidFormat(subjectDid)) {
      throw new Error("Invalid subject DID format");
    }

    if (!username || username.trim().length === 0) {
      throw new Error("Username must be a non-empty string");
    }

    if (!Array.isArray(roles) || roles.some((role) => typeof role !== "string")) {
      throw new Error("Roles must be an array of strings");
    }

    // ✅ Subject
    const credentialSubject: CredentialSubject = {
      id: subjectDid,
      username,
      roles,
    };

    // ✅ Metadata
    const issuanceDate = new Date().toISOString();
    const credentialId = `urn:uuid:${crypto.randomUUID()}`; // 🔥 replaced uuid
    const verificationMethod = `${this.issuerDid}#key-1`;

    // ✅ Unsigned credential (WITHOUT jws)
    const unsignedCredential = {
      id: credentialId,
      type: ["VerifiableCredential", "ForumAccessCredential"],
      issuer: this.issuerDid,
      issuanceDate,
      credentialSubject,
      proof: {
        type: "Ed25519Signature2020" as const,
        created: new Date().toISOString(),
        verificationMethod,
        proofPurpose: "assertionMethod" as const,
        jws: "", // will be filled after signing
      },
    };

    // ✅ Sign credential
    const jws = signCredential(
      unsignedCredential as VerifiableCredential,
      this.issuerPrivateKey
    );

    // ✅ Final signed credential
    const signedCredential: VerifiableCredential = {
      ...unsignedCredential,
      proof: {
        ...unsignedCredential.proof,
        jws,
      },
    };

    return signedCredential;
  }
}