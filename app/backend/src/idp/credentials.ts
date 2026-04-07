import nacl from "tweetnacl";
import {
  decodeBase58btc,
  isTimestampExpired,
  type CredentialProof,
  type DidString,
  type VerifiableCredential,
} from "@dident/shared";
import { ISSUER_PUBLIC_KEY } from "../config/index";

type CredentialSigningPayload = Omit<VerifiableCredential, "proof"> & {
  proof: Omit<CredentialProof, "jws">;
};

export class CredentialVerifier {
  constructor(private readonly issuerPublicKey: string = ISSUER_PUBLIC_KEY) {}

  public verifyCredentialSignature(
    credential: VerifiableCredential,
    issuerPublicKey: string = this.issuerPublicKey
  ): boolean {
    try {
      const payload = getCredentialSigningPayload(credential);
      const canonical = canonicalizePayload(payload);

      const signatureBytes = fromBase64Url(credential.proof.jws);
      const messageBytes = new TextEncoder().encode(canonical);
      const publicKeyBytes = decodeBase58btc(issuerPublicKey);

      return nacl.sign.detached.verify(
        messageBytes,
        new Uint8Array(signatureBytes),
        new Uint8Array(publicKeyBytes)
      );
    } catch {
      return false;
    }
  }

  public verifyCredentialNotExpired(credential: VerifiableCredential): boolean {
    if (!credential.expirationDate) {
      return true;
    }

    return !isTimestampExpired(credential.expirationDate);
  }

  public verifyCredentialSubjectMatchesUser(
    credential: VerifiableCredential,
    userDid: DidString
  ): boolean {
    return credential.credentialSubject.id === userDid;
  }
}

function getCredentialSigningPayload(
  credential: VerifiableCredential
): CredentialSigningPayload {
  return {
    id: credential.id,
    type: [...credential.type],
    issuer: credential.issuer,
    issuanceDate: credential.issuanceDate,
    ...(credential.expirationDate
      ? { expirationDate: credential.expirationDate }
      : {}),
    credentialSubject: {
      id: credential.credentialSubject.id,
      username: credential.credentialSubject.username,
      roles: [...credential.credentialSubject.roles],
    },
    proof: {
      type: credential.proof.type,
      created: credential.proof.created,
      verificationMethod: credential.proof.verificationMethod,
      proofPurpose: credential.proof.proofPurpose,
    },
  };
}

function canonicalizePayload(payload: object): string {
  return JSON.stringify(sortKeysDeep(payload));
}

function sortKeysDeep(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sortKeysDeep);
  }

  if (value && typeof value === "object") {
    const sortedEntries = Object.entries(value as Record<string, unknown>).sort((a, b) =>
      a[0].localeCompare(b[0])
    );

    const sortedObject: Record<string, unknown> = {};
    for (const [key, child] of sortedEntries) {
      sortedObject[key] = sortKeysDeep(child);
    }

    return sortedObject;
  }

  return value;
}

function fromBase64Url(encoded: string): Buffer {
  return Buffer.from(encoded, "base64url");
}
