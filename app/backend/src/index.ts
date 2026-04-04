import type { AuthChallenge, AuthSignaturePackage } from "@dident/shared";

export interface AppBackendBoundary {
  createChallenge(did: string): Promise<AuthChallenge>;
  verifyAuthentication(input: AuthSignaturePackage): Promise<{ authenticated: boolean }>;
}

export const appBackendBoundaryPlaceholder: AppBackendBoundary = {
  async createChallenge() {
    throw new Error("Not implemented: challenge creation");
  },
  async verifyAuthentication() {
    throw new Error("Not implemented: authentication verification");
  },
};
