import { createHmac, timingSafeEqual } from "crypto";
import nacl from "tweetnacl";
import {
  canonicalizeChallengePayload,
  decodeBase58btc,
  deriveDidFromPublicKey,
  validateDidFormat,
  type AuthChallenge,
  type AuthSignaturePackage,
  type DidString,
} from "@dident/shared";
import { SESSION_SECRET, SESSION_TTL_MS } from "../config/index";
import { ChallengeManager } from "./challenge";
import {
  InMemorySessionRepository,
  type SessionRepository,
} from "../platform/storage";

interface SessionPayload {
  did: DidString;
  iat: number;
  exp: number;
}

export class AuthService {
  constructor(
    private readonly challengeManager: ChallengeManager,
    private readonly sessionTtlMs: number = SESSION_TTL_MS,
    private readonly sessionSecret: string = SESSION_SECRET,
    private readonly sessionRepository: SessionRepository =
      new InMemorySessionRepository()
  ) {}

  public verifySignaturePackage(
    pkg: AuthSignaturePackage,
    challenge: AuthChallenge
  ): boolean {
    if (pkg.algorithm !== "Ed25519") {
      return false;
    }

    if (this.challengeManager.isChallengeUsed(challenge.challengeId)) {
      return false;
    }

    const storedChallenge = this.challengeManager.getChallengeById(challenge.challengeId);
    if (!storedChallenge) {
      return false;
    }

    if (
      storedChallenge.nonce !== challenge.nonce ||
      storedChallenge.did !== challenge.did ||
      storedChallenge.issuedAt !== challenge.issuedAt ||
      storedChallenge.expiresAt !== challenge.expiresAt ||
      storedChallenge.domain !== challenge.domain
    ) {
      return false;
    }

    if (
      pkg.challengeId !== challenge.challengeId ||
      pkg.nonce !== challenge.nonce ||
      pkg.did !== challenge.did
    ) {
      return false;
    }

    const derivedDid = deriveDidFromPublicKey(pkg.publicKey);
    if (derivedDid !== pkg.did) {
      return false;
    }

    const canonicalChallenge = canonicalizeChallengePayload(challenge);
    const verified = verifyDetachedSignature(
      canonicalChallenge,
      pkg.signature,
      pkg.publicKey
    );

    if (verified) {
      this.challengeManager.markChallengeUsed(challenge.challengeId);
    }

    return verified;
  }

  public issueSessionToken(did: DidString): string {
    const now = Date.now();
    const payload: SessionPayload = {
      did,
      iat: now,
      exp: now + this.sessionTtlMs,
    };

    const header = { alg: "HS256", typ: "JWT" };
    const headerPart = toBase64Url(JSON.stringify(header));
    const payloadPart = toBase64Url(JSON.stringify(payload));
    const data = `${headerPart}.${payloadPart}`;
    const signature = this.sign(data);
    const token = `${data}.${signature}`;

    this.sessionRepository.createSession({
      token,
      did,
      iat: payload.iat,
      exp: payload.exp,
    });

    return token;
  }

  public verifySessionToken(token: string): { did: DidString } | null {
    try {
      const parts = token.split(".");
      if (parts.length !== 3) {
        return null;
      }

      const [headerPart, payloadPart, signaturePart] = parts;
      const data = `${headerPart}.${payloadPart}`;
      const expected = this.sign(data);

      if (!safeEqual(signaturePart, expected)) {
        return null;
      }

      const payload = JSON.parse(fromBase64Url(payloadPart).toString("utf8")) as SessionPayload;
      if (!payload || typeof payload.did !== "string") {
        return null;
      }

      if (!validateDidFormat(payload.did)) {
        return null;
      }

      const now = Date.now();
      if (now >= payload.exp) {
        return null;
      }

      this.sessionRepository.deleteExpiredSessions(now);
      const persistedSession = this.sessionRepository.getSession(token);
      if (!persistedSession) {
        return null;
      }

      if (persistedSession.did !== payload.did || now >= persistedSession.exp) {
        return null;
      }

      return { did: payload.did };
    } catch {
      return null;
    }
  }

  private sign(data: string): string {
    return createHmac("sha256", this.sessionSecret).update(data).digest("base64url");
  }
}

function verifyDetachedSignature(
  message: string,
  signature: string,
  publicKey: string
): boolean {
  try {
    const messageBytes = new TextEncoder().encode(message);
    const signatureBytes = fromBase64Url(signature);
    const publicKeyBytes = decodeBase58btc(publicKey);

    return nacl.sign.detached.verify(
      messageBytes,
      new Uint8Array(signatureBytes),
      new Uint8Array(publicKeyBytes)
    );
  } catch {
    return false;
  }
}

function toBase64Url(value: string): string {
  return Buffer.from(value, "utf8").toString("base64url");
}

function fromBase64Url(value: string): Buffer {
  return Buffer.from(value, "base64url");
}

function safeEqual(a: string, b: string): boolean {
  const aBuffer = Buffer.from(a);
  const bBuffer = Buffer.from(b);

  if (aBuffer.length !== bBuffer.length) {
    return false;
  }

  return timingSafeEqual(aBuffer, bBuffer);
}
