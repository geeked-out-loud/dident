export type DidString = `did:dident:${string}`;

export interface WalletBoundary {
  createIdentity(): Promise<{ did: DidString; publicKey: string }>;
  signChallenge(input: {
    challengeId: string;
    nonce: string;
    domain: string;
    issuedAt: string;
    did: DidString;
  }): Promise<{ signature: string; publicKey: string; algorithm: "Ed25519" }>;
}

export const walletBoundaryPlaceholder: WalletBoundary = {
  async createIdentity() {
    throw new Error("Not implemented: wallet identity creation");
  },
  async signChallenge() {
    throw new Error("Not implemented: wallet challenge signing");
  },
};
