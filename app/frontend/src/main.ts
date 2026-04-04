import type { DidString } from "@dident/shared";

export interface WalletBridge {
  requestSignature(input: {
    challengeId: string;
    nonce: string;
    domain: string;
    issuedAt: string;
    did: DidString;
  }): Promise<{ signature: string; publicKey: string; algorithm: "Ed25519" }>;
}

export const walletBridgePlaceholder: WalletBridge = {
  async requestSignature() {
    throw new Error("Not implemented: wallet bridge");
  },
};
