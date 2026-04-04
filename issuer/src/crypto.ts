import nacl from "tweetnacl";
import type { VerifiableCredential } from "../../shared/src";
import { decodeBase58btc } from "../../shared/src";

function base64UrlEncode(bytes: Uint8Array): string {
  return Buffer.from(bytes)
    .toString("base64")
    .replace(/=+$/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

function base64UrlDecode(value: string): Uint8Array {
  const padded = value.padEnd(value.length + ((4 - (value.length % 4)) % 4), "=");
  const base64 = padded.replace(/-/g, "+").replace(/_/g, "/");
  return new Uint8Array(Buffer.from(base64, "base64"));
}

function canonicalize(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }

  if (Array.isArray(value)) {
    return `[${value.map((entry) => canonicalize(entry)).join(",")}]`;
  }

  const entries = Object.entries(value as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b));
  return `{${entries
    .map(([key, entryValue]) => `${JSON.stringify(key)}:${canonicalize(entryValue)}`)
    .join(",")}}`;
}

function removeProofJws(credential: VerifiableCredential): VerifiableCredential {
  const { jws, ...proofWithoutJws } = credential.proof;

  return {
    ...credential,
    proof: proofWithoutJws as Omit<VerifiableCredential["proof"], "jws">,
  } as unknown as VerifiableCredential;
}

export function signCredential(payload: VerifiableCredential, privateKey: string): string {
  const unsignedCredential = removeProofJws(payload);
  const canonicalPayload = canonicalize(unsignedCredential);

  const secretKey = decodeBase58btc(privateKey);
  if (secretKey.length !== nacl.sign.secretKeyLength) {
    throw new Error("Invalid Ed25519 private key length");
  }

  const signature = nacl.sign.detached(Buffer.from(canonicalPayload, "utf8"), secretKey);
  return base64UrlEncode(signature);
}

export function verifyCredentialSignature(credential: VerifiableCredential, publicKey: string): boolean {
  const signature = credential.proof?.jws;
  if (!signature || typeof signature !== "string") {
    return false;
  }
  const unsignedCredential = removeProofJws(credential);
  const canonicalPayload = canonicalize(unsignedCredential);

  const publicKeyBytes = decodeBase58btc(publicKey);
  if (publicKeyBytes.length !== nacl.sign.publicKeyLength) {
    throw new Error("Invalid Ed25519 public key length");
  }

  return nacl.sign.detached.verify(
    Buffer.from(canonicalPayload, "utf8"),
    base64UrlDecode(signature),
    publicKeyBytes,
  );
}
