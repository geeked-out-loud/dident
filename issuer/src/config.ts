import nacl from "tweetnacl";
import {
  decodeBase58btc,
  deriveDidFromPublicKey,
  encodeBase58btc,
  type DidString,
} from "@dident/shared";

function generateIssuerKeyMaterial(): { publicKey: string; privateKey: string } {
  const keyPair = nacl.sign.keyPair();
  return {
    publicKey: encodeBase58btc(Buffer.from(keyPair.publicKey)),
    privateKey: encodeBase58btc(Buffer.from(keyPair.secretKey)),
  };
}

function derivePublicKeyFromPrivate(privateKey: string): string {
  const privateKeyBytes = decodeBase58btc(privateKey);
  if (privateKeyBytes.length !== 64) {
    throw new Error("ISSUER_PRIVATE_KEY must decode to 64 bytes for Ed25519");
  }
  const keyPair = nacl.sign.keyPair.fromSecretKey(new Uint8Array(privateKeyBytes));
  return encodeBase58btc(Buffer.from(keyPair.publicKey));
}

const generated = generateIssuerKeyMaterial();

const configuredPrivateKey = process.env.ISSUER_PRIVATE_KEY;
const configuredPublicKey = process.env.ISSUER_PUBLIC_KEY;
const configuredDid = process.env.ISSUER_DID;

export const ISSUER_PRIVATE_KEY = configuredPrivateKey ?? generated.privateKey;
export const ISSUER_PUBLIC_KEY =
  configuredPublicKey ?? derivePublicKeyFromPrivate(ISSUER_PRIVATE_KEY);
export const ISSUER_DID =
  (configuredDid as DidString | undefined) ??
  deriveDidFromPublicKey(ISSUER_PUBLIC_KEY);
