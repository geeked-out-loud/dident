import type { VerifiableCredential } from "../../shared/src/contracts";

export interface IssuerBoundary {
  issueCredential(input: {
    subjectDid: string;
    username: string;
    roles: string[];
  }): Promise<VerifiableCredential>;
}

export const issuerBoundaryPlaceholder: IssuerBoundary = {
  async issueCredential() {
    throw new Error("Not implemented: issuer credential issuance");
  },
};
