import { randomBytes, randomUUID } from "crypto";
import {
  getCurrentTimestamp,
  getTimestampPlusMsFromNow,
  isTimestampExpired,
  validateDidFormat,
  type AuthChallenge,
  type DidString,
} from "@dident/shared";
import { CHALLENGE_TTL_MS } from "../config/index";

export class ChallengeManager {
  private readonly challenges = new Map<string, AuthChallenge>();
  private readonly usedChallenges = new Set<string>();

  constructor(
    private readonly ttlMs: number = CHALLENGE_TTL_MS,
    private readonly domain: string = "localhost"
  ) {}

  public createChallenge(did: DidString): AuthChallenge {
    if (!validateDidFormat(did)) {
      throw new Error("Invalid DID format");
    }

    this.cleanupExpiredChallenges();

    const challenge: AuthChallenge = {
      challengeId: randomUUID(),
      nonce: randomBytes(32).toString("hex"),
      did,
      domain: this.domain,
      issuedAt: getCurrentTimestamp(),
      expiresAt: getTimestampPlusMsFromNow(this.ttlMs),
    };

    this.challenges.set(challenge.challengeId, challenge);
    return challenge;
  }

  public getChallengeById(challengeId: string): AuthChallenge | null {
    const challenge = this.challenges.get(challengeId) ?? null;
    if (!challenge) {
      return null;
    }

    if (!this.verifyChallengeNotExpired(challenge)) {
      this.challenges.delete(challengeId);
      return null;
    }

    return challenge;
  }

  public verifyChallengeNotExpired(challenge: AuthChallenge): boolean {
    return !isTimestampExpired(challenge.expiresAt);
  }

  public markChallengeUsed(challengeId: string): void {
    this.usedChallenges.add(challengeId);
    this.challenges.delete(challengeId);
  }

  public isChallengeUsed(challengeId: string): boolean {
    return this.usedChallenges.has(challengeId);
  }

  private cleanupExpiredChallenges(): void {
    for (const [challengeId, challenge] of this.challenges.entries()) {
      if (isTimestampExpired(challenge.expiresAt)) {
        this.challenges.delete(challengeId);
      }
    }
  }
}
