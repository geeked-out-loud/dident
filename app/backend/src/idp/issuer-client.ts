import { type DidString, type VerifiableCredential } from "@dident/shared";
import { ISSUER_PUBLIC_KEY, ISSUER_URL } from "../config/index";

export class IssuerClient {
  private cachedIssuerPublicKey: string = ISSUER_PUBLIC_KEY;

  constructor(private readonly issuerUrl: string = ISSUER_URL) {}

  public async issueCredentialForUser(
    userDid: DidString,
    username: string,
    roles: string[]
  ): Promise<VerifiableCredential> {
    const response = await fetch(`${this.issuerUrl}/credentials`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify({
        subjectDid: userDid,
        username,
        roles,
      }),
    });

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`Issuer request failed: ${response.status} ${body}`);
    }

    return (await response.json()) as VerifiableCredential;
  }

  public getIssuerPublicKey(): string {
    return this.cachedIssuerPublicKey;
  }
}
