import type { DidString, VerifiableCredential } from "@dident/shared";
import { createIssuerApp, setupIssuerAPI } from "./api";
import { ISSUER_DID, ISSUER_PRIVATE_KEY, ISSUER_PUBLIC_KEY } from "./config";
import {
  getCredentialSigningPayload,
  signCredential,
  verifyCredentialSignature,
  type CredentialSigningPayload,
} from "./crypto";
import { Issuer } from "./issuer";

export interface IssuerBoundary {
  issueCredential(input: {
    subjectDid: string;
    username: string;
    roles: string[];
  }): Promise<VerifiableCredential>;
  getIssuerDid(): DidString;
  getIssuerPublicKey(): string;
}

export const issuer = new Issuer(ISSUER_DID, ISSUER_PUBLIC_KEY, ISSUER_PRIVATE_KEY);

export const issuerBoundary: IssuerBoundary = {
  async issueCredential(input) {
    return issuer.issueCredential(input.subjectDid as DidString, input.username, input.roles);
  },
  getIssuerDid() {
    return issuer.getDid();
  },
  getIssuerPublicKey() {
    return issuer.getPublicKey();
  },
};

export {
  Issuer,
  createIssuerApp,
  setupIssuerAPI,
  ISSUER_DID,
  ISSUER_PUBLIC_KEY,
  ISSUER_PRIVATE_KEY,
  signCredential,
  verifyCredentialSignature,
  getCredentialSigningPayload,
  type CredentialSigningPayload,
};

