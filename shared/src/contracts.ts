
export type DidString = `did:dident:${string}`;


export interface Ed25519KeyPair {
  publicKey: string;
  privateKey: string;
}


export interface AuthChallenge {
  challengeId: string;
  nonce: string;
  did: DidString;
  domain: string;
  issuedAt: string;
  expiresAt: string;
}


export interface AuthSignaturePackage {
  did: DidString;
  challengeId: string;
  nonce: string;
  publicKey: string;
  algorithm: "Ed25519";
  signature: string;
}


export interface CredentialSubject {
  id: DidString;
  username: string;
  roles: string[];
}


export interface CredentialProof {
  type: "Ed25519Signature2020";
  created: string;
  verificationMethod: string;
  proofPurpose: "assertionMethod";
  jws: string;
}


export interface VerifiableCredential {
  id: string;
  type: ["VerifiableCredential", "ForumAccessCredential"] | string[];
  issuer: DidString;
  issuanceDate: string;
  expirationDate?: string;

  credentialSubject: CredentialSubject;

  proof: CredentialProof;
}