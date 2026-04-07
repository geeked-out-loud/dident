import type { AuthChallenge, AuthSignaturePackage, DidString } from "@dident/shared";
import type { Server } from "express";
import { createBackendApp, createBackendServices } from "./idp/api";
import { APP_BACKEND_PORT } from "./config/index";
import { validateBackendEnvironment } from "./config/env-validation";

export interface AppBackendBoundary {
  createChallenge(did: string): Promise<AuthChallenge>;
  verifyAuthentication(input: AuthSignaturePackage): Promise<{ authenticated: boolean }>;
}

validateBackendEnvironment();

export const backendServices = createBackendServices();
const app = createBackendApp(backendServices);

export const appBackendBoundary: AppBackendBoundary = {
  async createChallenge(did: string): Promise<AuthChallenge> {
    return backendServices.challengeManager.createChallenge(did as DidString);
  },
  async verifyAuthentication(
    input: AuthSignaturePackage
  ): Promise<{ authenticated: boolean }> {
    const challenge = backendServices.challengeManager.getChallengeById(input.challengeId);
    if (!challenge) {
      return { authenticated: false };
    }

    const authenticated = backendServices.authService.verifySignaturePackage(
      input,
      challenge
    );

    return { authenticated };
  },
};

export function startBackendServer(port: number = APP_BACKEND_PORT): Server {
  return app.listen(port, () => {
    console.log(`DIDENT app-backend listening on port ${port}`);
  });
}

const isDirectRun =
  process.argv[1]?.endsWith("app/backend/src/index.ts") ||
  process.argv[1]?.endsWith("app/backend/dist/index.js");

if (isDirectRun) {
  startBackendServer();
}

export { createBackendApp, createBackendServices };
