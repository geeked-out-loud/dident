import nacl from "tweetnacl";
import {
  decodeBase58btc,
  deriveDidFromPublicKey,
  encodeBase58btc,
  type DidString,
} from "@dident/shared";

// Stable demo fallback keypair so backend and issuer stay in sync across processes.
const DEMO_ISSUER_PRIVATE_KEY =
  "4N9EeiMG6MACEEpcoxNxiGMaetw9zgbFxGDqrwJba1xPkrVvBDgGx7FCBfEaK7JePdymjYQXF9VQafeLiuJFoaHG";

function derivePublicKeyFromPrivate(privateKey: string): string {
  const privateKeyBytes = decodeBase58btc(privateKey);
  if (privateKeyBytes.length !== 64) {
    throw new Error("ISSUER_PRIVATE_KEY must decode to 64 bytes for Ed25519");
  }
  const keyPair = nacl.sign.keyPair.fromSecretKey(new Uint8Array(privateKeyBytes));
  return encodeBase58btc(Buffer.from(keyPair.publicKey));
}

const configuredPrivateKey = process.env.ISSUER_PRIVATE_KEY;
const configuredPublicKey = process.env.ISSUER_PUBLIC_KEY;
const configuredDid = process.env.ISSUER_DID;

export const ISSUER_PRIVATE_KEY = configuredPrivateKey ?? DEMO_ISSUER_PRIVATE_KEY;
export const ISSUER_PUBLIC_KEY =
  configuredPublicKey ?? derivePublicKeyFromPrivate(ISSUER_PRIVATE_KEY);
export const ISSUER_DID =
  (configuredDid as DidString | undefined) ??
  deriveDidFromPublicKey(ISSUER_PUBLIC_KEY);
