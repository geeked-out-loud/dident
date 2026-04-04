import nacl from "tweetnacl";
import { encodeBase58btc, deriveDidFromPublicKey } from "../../shared/src";

const issuerKeyPair = nacl.sign.keyPair();

// WARNING: these values are generated at runtime for development only.
// Do not use this key material in production environments.
export const ISSUER_PUBLIC_KEY = encodeBase58btc(Buffer.from(issuerKeyPair.publicKey));
export const ISSUER_PRIVATE_KEY = encodeBase58btc(Buffer.from(issuerKeyPair.secretKey));
export const ISSUER_DID = deriveDidFromPublicKey(ISSUER_PUBLIC_KEY);
