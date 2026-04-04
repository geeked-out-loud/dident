import {
  DidString,
  VerifiableCredential,
  deriveDidFromPublicKey,
} from "@dident/shared";
import {
  generateMnemonic,
  deriveKeyPairFromMnemonic,
} from "./crypto";

/**
 * Identity interface — privateKey and mnemonic must NEVER be exposed externally
 */
export interface Identity {
  did: DidString;
  publicKey: string;   // base58btc
  privateKey: string;  // base58btc — NEVER expose outside wallet
  mnemonic: string;    // NEVER expose outside wallet
  credentials: VerifiableCredential[];
}

/**
 * Simple in-memory store for the current identity
 * In a real app this would be encrypted localStorage or IndexedDB
 */
let currentIdentity: Identity | null = null;

/**
 * Create a new identity, optionally from an existing mnemonic
 * If no mnemonic is provided, a fresh one is generated
 */
export function createIdentity(mnemonic?: string): Identity {
  const resolvedMnemonic = mnemonic ?? generateMnemonic();
  const { publicKey, privateKey } = deriveKeyPairFromMnemonic(resolvedMnemonic);
  const did = deriveDidFromPublicKey(publicKey);

  const identity: Identity = {
    did,
    publicKey,
    privateKey,
    mnemonic: resolvedMnemonic,
    credentials: [],
  };

  currentIdentity = identity;
  return identity;
}

/**
 * Get the current in-memory identity
 * Throws if no identity has been created yet
 */
export function getIdentity(): Identity {
  if (!currentIdentity) {
    throw new Error("No identity found. Call createIdentity() first.");
  }
  return currentIdentity;
}

/**
 * Store a verifiable credential on the current identity
 */
export function storeCredential(credential: VerifiableCredential): void {
  const identity = getIdentity();
  identity.credentials.push(credential);
}

/**
 * Get all stored credentials for the current identity
 */
export function getCredentials(): VerifiableCredential[] {
  return getIdentity().credentials;
}

/**
 * Clear the in-memory identity (e.g. on logout)
 */
export function clearIdentity(): void {
  currentIdentity = null;
}