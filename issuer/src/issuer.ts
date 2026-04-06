import {
  CREDENTIAL_TYPES,
  PROOF_TYPE,
  validateDidFormat,
  type DidString,
  type VerifiableCredential,
} from "@dident/shared";
import { randomUUID } from "crypto";
import { signCredential, type CredentialSigningPayload } from "./crypto";

export class Issuer {
  private readonly issuerDid: DidString;
  private readonly issuerPublicKey: string;
  private readonly issuerPrivateKey: string;
  private lastIssuedAtMs = 0;

  constructor(issuerDid: DidString, issuerPublicKey: string, issuerPrivateKey: string) {
    this.issuerDid = issuerDid;
    this.issuerPublicKey = issuerPublicKey;
    this.issuerPrivateKey = issuerPrivateKey;
  }

  public getDid(): DidString {
    return this.issuerDid;
  }

  public getPublicKey(): string {
    return this.issuerPublicKey;
  }

  private getNextTimestampIso(): string {
    const now = Date.now();
    const nextMs = now > this.lastIssuedAtMs ? now : this.lastIssuedAtMs + 1;
    this.lastIssuedAtMs = nextMs;
    return new Date(nextMs).toISOString();
  }

  private validateIssueInput(
    subjectDid: DidString,
    username: string,
    roles: string[]
  ): void {
    if (!validateDidFormat(subjectDid)) {
      throw new Error("Invalid subjectDid format");
    }

    if (typeof username !== "string" || username.trim().length === 0) {
      throw new Error("Username must be a non-empty string");
    }

    if (!Array.isArray(roles) || roles.length === 0) {
      throw new Error("Roles must be a non-empty string array");
    }

    if (roles.some((role) => typeof role !== "string" || role.trim().length === 0)) {
      throw new Error("Each role must be a non-empty string");
    }
  }

  public issueCredential(
    subjectDid: DidString,
    username: string,
    roles: string[]
  ): VerifiableCredential {
    this.validateIssueInput(subjectDid, username, roles);

    const issuanceDate = this.getNextTimestampIso();
    const proofCreated = this.getNextTimestampIso();

    const payload: CredentialSigningPayload = {
      id: randomUUID(),
      type: [...CREDENTIAL_TYPES],
      issuer: this.issuerDid,
      issuanceDate,
      credentialSubject: {
        id: subjectDid,
        username: username.trim(),
        roles: [...roles],
      },
      proof: {
        type: PROOF_TYPE,
        created: proofCreated,
        verificationMethod: `${this.issuerDid}#key-1`,
        proofPurpose: "assertionMethod",
      },
    };

    const jws = signCredential(payload, this.issuerPrivateKey);

    return {
      ...payload,
      proof: {
        ...payload.proof,
        jws,
      },
    };
  }
}
