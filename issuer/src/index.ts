import type { VerifiableCredential } from "@dident/shared";

export interface IssuerBoundary {
  issueCredential(input: {
    subjectDid: string;
    username: string;
    roles: string[];
  }): Promise<VerifiableCredential>;
}

export const issuerBoundaryPlaceholder: IssuerBoundary = {
  async issueCredential(input: {
    subjectDid: string;
    username: string;
    roles: string[];
  }) {
    throw new Error("Not implemented: issuer credential issuance");
  },
};
