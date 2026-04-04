import {
  AuthChallenge,
  AuthSignaturePackage,
  DidString,
  VerifiableCredential,
} from "@dident/shared";
import {
  Identity,
  createIdentity as _createIdentity,
  getIdentity as _getIdentity,
  storeCredential as _storeCredential,
  getCredentials as _getCredentials,
} from "./identity";
import { walletBridge } from "./bridge";

/**
 * Wallet class — single public interface for all wallet operations
 * A single instance is kept in memory
 */
export class Wallet {
  /**
   * Create a new identity, optionally restoring from a mnemonic
   */
  async createIdentity(mnemonic?: string): Promise<Identity> {
    return _createIdentity(mnemonic);
  }

  /**
   * Get the current identity
   * Throws if no identity has been created
   */
  async getIdentity(): Promise<Identity> {
    return _getIdentity();
  }

  /**
   * Sign an authentication challenge
   * Returns a signed AuthSignaturePackage ready to send to the server
   */
  async signChallenge(
    challenge: AuthChallenge
  ): Promise<AuthSignaturePackage> {
    return walletBridge.requestSignature(challenge);
  }

  /**
   * Store a verifiable credential in the wallet
   */
  async storeCredential(credential: VerifiableCredential): Promise<void> {
    _storeCredential(credential);
  }

  /**
   * Get all stored verifiable credentials
   */
  async getCredentials(): Promise<VerifiableCredential[]> {
    return _getCredentials();
  }
}

// Single in-memory wallet instance
export const wallet = new Wallet();

// Re-export types for consumers
export type { Identity };
export type { WalletBridge } from "./bridge";