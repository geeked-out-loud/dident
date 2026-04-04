import {
  AuthChallenge,
  AuthSignaturePackage,
  canonicalizeChallengePayload,
} from "@dident/shared";
import { signMessage } from "./crypto";
import { getIdentity } from "./identity";

/**
 * WalletBridge interface — handles signing challenges for authentication
 */
export interface WalletBridge {
  requestSignature(challenge: AuthChallenge): Promise<AuthSignaturePackage>;
}

/**
 * Implementation of WalletBridge
 * Takes the current identity's private key, canonicalizes the challenge, signs it
 */
export const walletBridge: WalletBridge = {
  async requestSignature(
    challenge: AuthChallenge
  ): Promise<AuthSignaturePackage> {
    const identity = getIdentity();

    // Canonicalize the challenge payload for deterministic signing
    const canonical = canonicalizeChallengePayload(challenge);

    // Sign the canonical string
    const signature = signMessage(canonical, identity.privateKey);

    return {
      did: identity.did,
      challengeId: challenge.challengeId,
      nonce: challenge.nonce,
      publicKey: identity.publicKey,
      algorithm: "Ed25519",
      signature,
    };
  },
};