import { AddressInfo } from "net";
import { type AuthChallenge } from "../../../shared/src/index";
import { wallet } from "../../../wallet/src/index";
import { clearIdentity } from "../../../wallet/src/identity";
import { createBackendApp, createBackendServices } from "../src/api";

describe("App Backend E2E", () => {
  beforeEach(() => {
    clearIdentity();
  });

  it("runs full challenge -> sign -> verify -> session -> /me flow", async () => {
    const services = createBackendServices();
    const app = createBackendApp(services);
    const server = app.listen(0);

    try {
      const address = server.address() as AddressInfo;
      const baseUrl = `http://127.0.0.1:${address.port}`;

      const identity = await wallet.createIdentity();

      const challengeResponse = await fetch(`${baseUrl}/auth/challenge`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ did: identity.did }),
      });

      expect(challengeResponse.status).toBe(200);
      const challenge = (await challengeResponse.json()) as AuthChallenge;

      const signaturePackage = await wallet.signChallenge(challenge);

      const verifyResponse = await fetch(`${baseUrl}/auth/verify`, {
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

      const replayResponse = await fetch(`${baseUrl}/auth/verify`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ signaturePackage, challenge }),
      });

      expect(replayResponse.status).toBe(401);

      const sessionCheckResponse = await fetch(`${baseUrl}/auth/session`, {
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

      const meResponse = await fetch(`${baseUrl}/me`, {
        method: "GET",
        headers: {
          authorization: `Bearer ${verifyBody.sessionToken}`,
        },
      });

      expect(meResponse.status).toBe(200);
      const meBody = (await meResponse.json()) as { did: string };
      expect(meBody.did).toBe(identity.did);
    } finally {
      await new Promise<void>((resolve, reject) => {
        server.close((error?: Error) => {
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
