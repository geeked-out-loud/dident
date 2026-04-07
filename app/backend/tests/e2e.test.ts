import { AddressInfo } from "net";
import { type AuthChallenge } from "../../../shared/src/index";
import { createIssuerApp, issuer } from "../../../issuer/src/index";
import { wallet } from "../../../wallet/src/index";
import { clearIdentity } from "../../../wallet/src/identity";
import { createBackendApp, createBackendServices } from "../src/idp/api";
import { IssuerClient } from "../src/idp/issuer-client";

describe("App Backend E2E", () => {
  beforeEach(() => {
    clearIdentity();
  });

  it("runs full challenge -> sign -> verify -> session -> /me flow", async () => {
    const issuerApp = createIssuerApp(issuer);
    const issuerServer = issuerApp.listen(0);
    let backendServer: ReturnType<typeof issuerApp.listen> | null = null;

    try {
      const issuerAddress = issuerServer.address() as AddressInfo;
      const issuerBaseUrl = `http://127.0.0.1:${issuerAddress.port}`;
      const services = createBackendServices({
        dbPath: ":memory:",
        issuerClient: new IssuerClient(issuerBaseUrl),
      });
      const app = createBackendApp(services);
      backendServer = app.listen(0);

      const address = backendServer.address() as AddressInfo;
      const baseUrl = `http://127.0.0.1:${address.port}`;

      const identity = await wallet.createIdentity();

      const challengeResponse = await fetch(`${baseUrl}/idp/auth/challenge`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ did: identity.did }),
      });

      expect(challengeResponse.status).toBe(200);
      const challenge = (await challengeResponse.json()) as AuthChallenge;

      const signaturePackage = await wallet.signChallenge(challenge);

      const verifyResponse = await fetch(`${baseUrl}/idp/auth/verify`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ signaturePackage, challenge }),
      });

      expect(verifyResponse.status).toBe(200);
      const verifyBody = (await verifyResponse.json()) as {
        authenticated: boolean;
        sessionToken: string;
        user: { did: string };
      };

      expect(verifyBody.authenticated).toBe(true);
      expect(verifyBody.sessionToken).toBeTruthy();
      expect(verifyBody.user.did).toBe(identity.did);

      const replayResponse = await fetch(`${baseUrl}/idp/auth/verify`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ signaturePackage, challenge }),
      });

      expect(replayResponse.status).toBe(401);

      const sessionCheckResponse = await fetch(`${baseUrl}/idp/auth/session`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token: verifyBody.sessionToken }),
      });

      expect(sessionCheckResponse.status).toBe(200);
      const sessionCheckBody = (await sessionCheckResponse.json()) as {
        valid: boolean;
        user?: { did: string };
      };
      expect(sessionCheckBody.valid).toBe(true);
      expect(sessionCheckBody.user?.did).toBe(identity.did);

      const meResponse = await fetch(`${baseUrl}/idp/me`, {
        method: "GET",
        headers: {
          authorization: `Bearer ${verifyBody.sessionToken}`,
        },
      });

      expect(meResponse.status).toBe(200);
      const meBody = (await meResponse.json()) as { did: string };
      expect(meBody.did).toBe(identity.did);

      const issueResponse = await fetch(`${baseUrl}/idp/credentials/issue`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          userDid: identity.did,
          username: "e2e-user",
          roles: ["member", "writer"],
        }),
      });

      expect(issueResponse.status).toBe(200);
      const issuedCredential = (await issueResponse.json()) as {
        id: string;
      };
      expect(issuedCredential.id).toBeTruthy();

      const verifyCredentialResponse = await fetch(`${baseUrl}/idp/credentials/verify`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          credential: issuedCredential,
          userDid: identity.did,
        }),
      });

      expect(verifyCredentialResponse.status).toBe(200);
      const verifyCredentialBody = (await verifyCredentialResponse.json()) as {
        verified: boolean;
        roles: string[];
      };
      expect(verifyCredentialBody.verified).toBe(true);
      expect(verifyCredentialBody.roles).toEqual(["member", "writer"]);

      const revokeResponse = await fetch(`${baseUrl}/idp/credentials/revoke`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${verifyBody.sessionToken}`,
        },
        body: JSON.stringify({
          credentialId: issuedCredential.id,
          reason: "e2e-revocation-check",
        }),
      });

      expect(revokeResponse.status).toBe(200);
      const revokeBody = (await revokeResponse.json()) as { revoked: boolean };
      expect(revokeBody.revoked).toBe(true);

      const verifyRevokedResponse = await fetch(`${baseUrl}/idp/credentials/verify`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          credential: issuedCredential,
          userDid: identity.did,
        }),
      });

      expect(verifyRevokedResponse.status).toBe(200);
      const verifyRevokedBody = (await verifyRevokedResponse.json()) as {
        verified: boolean;
        roles: string[];
        reason?: string;
      };
      expect(verifyRevokedBody.verified).toBe(false);
      expect(verifyRevokedBody.roles).toEqual([]);
      expect(verifyRevokedBody.reason).toContain("revoked");
    } finally {
      if (backendServer) {
        await new Promise<void>((resolve, reject) => {
          backendServer?.close((error?: Error) => {
            if (error) {
              reject(error);
              return;
            }
            resolve();
          });
        });
      }

      await new Promise<void>((resolve, reject) => {
        issuerServer.close((error?: Error) => {
          if (error) {
            reject(error);
            return;
          }
          resolve();
        });
      });
    }
  });
});
