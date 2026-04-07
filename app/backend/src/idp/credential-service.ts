import { getCurrentTimestamp, type DidString, type VerifiableCredential } from "@dident/shared";
import { CredentialVerifier } from "./credentials";
import { IssuerClient } from "./issuer-client";
import type { CredentialRepository } from "../platform/storage";

export interface CredentialVerificationResult {
  verified: boolean;
  roles: string[];
  reason?: string;
}

export class CredentialService {
  constructor(
    private readonly credentialVerifier: CredentialVerifier,
    private readonly credentialRepository: CredentialRepository,
    private readonly issuerClient: IssuerClient
  ) {}

  public async issueCredentialForUser(
    userDid: DidString,
    username: string,
    roles: string[]
  ): Promise<VerifiableCredential> {
    const credential = await this.issuerClient.issueCredentialForUser(userDid, username, roles);
    this.persistCredential(credential);
    return credential;
  }

  public verifyCredentialForUser(
    credential: VerifiableCredential,
    userDid: DidString
  ): CredentialVerificationResult {
    if (this.isCredentialRevoked(credential.id)) {
      return {
        verified: false,
        roles: [],
        reason: "Credential has been revoked",
      };
    }

    const signatureOk = this.credentialVerifier.verifyCredentialSignature(credential);
    if (!signatureOk) {
      return {
        verified: false,
        roles: [],
        reason: "Invalid credential signature",
      };
    }

    const notExpired = this.credentialVerifier.verifyCredentialNotExpired(credential);
    if (!notExpired) {
      return {
        verified: false,
        roles: [],
        reason: "Credential expired",
      };
    }

    const subjectMatches = this.credentialVerifier.verifyCredentialSubjectMatchesUser(
      credential,
      userDid
    );
    if (!subjectMatches) {
      return {
        verified: false,
        roles: [],
        reason: "Credential subject does not match user",
      };
    }

    this.persistCredential(credential);

    return {
      verified: true,
      roles: credential.credentialSubject.roles,
    };
  }

  public revokeCredential(
    credentialId: string,
    reason?: string,
    revokedByDid?: DidString
  ): { revoked: boolean; reason?: string } {
    const existing = this.credentialRepository.getCredentialById(credentialId);
    if (!existing) {
      return {
        revoked: false,
        reason: "Credential not found",
      };
    }

    this.credentialRepository.revokeCredential(
      credentialId,
      getCurrentTimestamp(),
      reason,
      revokedByDid
    );

    return {
      revoked: true,
    };
  }

  private isCredentialRevoked(credentialId: string): boolean {
    return this.credentialRepository.getCredentialRevocation(credentialId) !== null;
  }

  private persistCredential(credential: VerifiableCredential): void {
    this.credentialRepository.saveCredential({
      id: credential.id,
      subjectDid: credential.credentialSubject.id,
      issuerDid: credential.issuer,
      roles: credential.credentialSubject.roles,
      issuanceDate: credential.issuanceDate,
      ...(credential.expirationDate ? { expirationDate: credential.expirationDate } : {}),
      rawCredentialJson: JSON.stringify(credential),
      storedAt: getCurrentTimestamp(),
    });
  }
}
