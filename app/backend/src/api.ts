import {
  validateDidFormat,
  type AuthChallenge,
  type AuthSignaturePackage,
  type DidString,
  type VerifiableCredential,
} from "@dident/shared";
import { existsSync } from "fs";
import path from "path";
import express, { type Express, type Request, type Response } from "express";
import { fileURLToPath } from "url";
import { AuthService } from "./auth";
import { ChallengeManager } from "./challenge";
import { CredentialVerifier } from "./credentials";
import { IssuerClient } from "./issuer-client";
import { authMiddleware, credentialMiddleware, type AuthenticatedRequest } from "./middleware";
import { UserService } from "./user";

export interface BackendServices {
  challengeManager: ChallengeManager;
  authService: AuthService;
  credentialVerifier: CredentialVerifier;
  userService: UserService;
  issuerClient: IssuerClient;
}

interface ChallengeRequestBody {
  did?: string;
}

interface VerifyRequestBody {
  signaturePackage?: AuthSignaturePackage;
  challenge?: AuthChallenge;
}

interface SessionRequestBody {
  token?: string;
}

interface VerifyCredentialRequestBody {
  credential?: VerifiableCredential;
  userDid?: string;
}

interface IssueCredentialRequestBody {
  userDid?: string;
  username?: string;
  roles?: string[];
}

const currentDir = path.dirname(fileURLToPath(import.meta.url));

function resolveFrontendStaticDir(): string | null {
  const candidateDirs = [
    path.resolve(currentDir, "../../frontend/src"),
    path.resolve(currentDir, "../../frontend/dist"),
  ];

  for (const candidateDir of candidateDirs) {
    if (existsSync(path.join(candidateDir, "index.html"))) {
      return candidateDir;
    }
  }

  return null;
}

export function createBackendServices(): BackendServices {
  const challengeManager = new ChallengeManager();
  const authService = new AuthService(challengeManager);
  const credentialVerifier = new CredentialVerifier();
  const userService = new UserService();
  const issuerClient = new IssuerClient();

  return {
    challengeManager,
    authService,
    credentialVerifier,
    userService,
    issuerClient,
  };
}

export function registerBackendRoutes(app: Express, services: BackendServices): void {
  app.post("/auth/challenge", (req: Request, res: Response) => {
    const body = req.body as ChallengeRequestBody;
    if (!body?.did || !validateDidFormat(body.did)) {
      res.status(400).json({ error: "Invalid DID in request body" });
      return;
    }

    try {
      const challenge = services.challengeManager.createChallenge(body.did as DidString);
      res.status(200).json(challenge);
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : "Failed to create challenge",
      });
    }
  });

  app.post("/auth/verify", (req: Request, res: Response) => {
    const body = req.body as VerifyRequestBody;
    if (!body?.signaturePackage || !body?.challenge) {
      res
        .status(400)
        .json({ error: "Expected { signaturePackage, challenge } in request body" });
      return;
    }

    const isVerified = services.authService.verifySignaturePackage(
      body.signaturePackage,
      body.challenge
    );

    if (!isVerified) {
      res.status(401).json({ authenticated: false, error: "Authentication failed" });
      return;
    }

    const did = body.signaturePackage.did as DidString;
    const sessionToken = services.authService.issueSessionToken(did);
    const user = services.userService.getOrCreateUser(did, `user-${did.slice(-8)}`);

    res.status(200).json({ authenticated: true, sessionToken, user });
  });

  app.post("/auth/session", (req: Request, res: Response) => {
    const body = req.body as SessionRequestBody;
    if (!body?.token || typeof body.token !== "string") {
      res.status(400).json({ valid: false, error: "Expected { token } in request body" });
      return;
    }

    const session = services.authService.verifySessionToken(body.token);
    if (!session) {
      res.status(200).json({ valid: false });
      return;
    }

    const user = services.userService.getUserByDid(session.did);
    res.status(200).json({ valid: true, ...(user ? { user } : {}) });
  });

  app.post("/credentials/verify", (req: Request, res: Response) => {
    const body = req.body as VerifyCredentialRequestBody;
    if (!body?.credential || !body?.userDid || !validateDidFormat(body.userDid)) {
      res
        .status(400)
        .json({ error: "Expected { credential, userDid } with valid DID in request body" });
      return;
    }

    const userDid = body.userDid as DidString;
    const signatureOk = services.credentialVerifier.verifyCredentialSignature(body.credential);
    const notExpired = services.credentialVerifier.verifyCredentialNotExpired(body.credential);
    const subjectMatches = services.credentialVerifier.verifyCredentialSubjectMatchesUser(
      body.credential,
      userDid
    );

    const verified = signatureOk && notExpired && subjectMatches;
    if (verified) {
      services.userService.updateUserRoles(userDid, body.credential.credentialSubject.roles);
      res.status(200).json({
        verified: true,
        roles: body.credential.credentialSubject.roles,
      });
      return;
    }

    res.status(200).json({ verified: false, roles: [] });
  });

  app.post("/credentials/issue", async (req: Request, res: Response) => {
    const body = req.body as IssueCredentialRequestBody;
    if (
      !body?.userDid ||
      !validateDidFormat(body.userDid) ||
      !body.username ||
      !Array.isArray(body.roles)
    ) {
      res.status(400).json({
        error: "Expected { userDid, username, roles[] } with valid DID",
      });
      return;
    }

    try {
      const credential = await services.issuerClient.issueCredentialForUser(
        body.userDid as DidString,
        body.username,
        body.roles
      );
      res.status(200).json(credential);
    } catch (error) {
      res.status(502).json({
        error: error instanceof Error ? error.message : "Issuer request failed",
      });
    }
  });

  app.get(
    "/me",
    authMiddleware(services.authService, services.userService),
    (req: Request, res: Response) => {
      const typedReq = req as AuthenticatedRequest;
      if (!typedReq.user) {
        res.status(401).json({ error: "Authentication required" });
        return;
      }

      res.status(200).json(typedReq.user);
    }
  );

  app.get(
    "/forum/admin/ping",
    authMiddleware(services.authService, services.userService),
    credentialMiddleware(["admin"]),
    (_req: Request, res: Response) => {
      res.status(200).json({ ok: true, message: "Admin access granted" });
    }
  );
}

export function createBackendApp(services: BackendServices): Express {
  const app = express();
  app.use(express.json());

  const frontendStaticDir = resolveFrontendStaticDir();
  if (frontendStaticDir) {
    app.use(express.static(frontendStaticDir));
  }

  registerBackendRoutes(app, services);
  return app;
}
