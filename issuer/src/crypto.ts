import nacl from "tweetnacl";
import {
  decodeBase58btc,
  type CredentialProof,
  type VerifiableCredential,
} from "@dident/shared";

export type CredentialSigningPayload = Omit<VerifiableCredential, "proof"> & {
  proof: Omit<CredentialProof, "jws">;
};

function toBase64Url(bytes: Uint8Array): string {
  return Buffer.from(bytes)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function fromBase64Url(encoded: string): Buffer {
  const normalized = encoded.replace(/-/g, "+").replace(/_/g, "/");
  const padLength = (4 - (normalized.length % 4)) % 4;
  return Buffer.from(normalized + "=".repeat(padLength), "base64");
}

function sortKeysDeep(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sortKeysDeep);
  }

  if (value && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>).sort((a, b) =>
      a[0].localeCompare(b[0])
    );

    const sorted: Record<string, unknown> = {};
    for (const [key, childValue] of entries) {
      sorted[key] = sortKeysDeep(childValue);
    }
    return sorted;
  }

  return value;
}

function canonicalizePayload(payload: object): string {
  return JSON.stringify(sortKeysDeep(payload));
}

export function signCredential(
  credentialPayload: object,
  privateKey: string
): string {
  const privateKeyBytes = decodeBase58btc(privateKey);
  const message = canonicalizePayload(credentialPayload);
  const messageBytes = new TextEncoder().encode(message);

  const signature = nacl.sign.detached(
    messageBytes,
    new Uint8Array(privateKeyBytes)
  );

  return toBase64Url(signature);
}

export function getCredentialSigningPayload(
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

export function verifyCredentialSignature(
  credential: VerifiableCredential,
  issuerPublicKey: string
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
