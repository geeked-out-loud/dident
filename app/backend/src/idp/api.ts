import {
  validateDidFormat,
  type AuthChallenge,
  type AuthSignaturePackage,
  type DidString,
  type VerifiableCredential,
} from "@dident/shared";
import express, { type Express, type Request, type Response } from "express";
import { AuditService } from "../platform/audit";
import { AuthService } from "./auth";
import { ChallengeManager } from "./challenge";
import { CredentialService } from "./credential-service";
import {
  APP_BACKEND_DB_PATH,
  ISSUER_URL,
  AUTH_CHALLENGE_RATE_LIMIT_MAX,
  AUTH_RATE_LIMIT_WINDOW_MS,
  AUTH_VERIFY_RATE_LIMIT_MAX,
  CREDENTIAL_ISSUE_RATE_LIMIT_MAX,
  CREDENTIAL_VERIFY_RATE_LIMIT_MAX,
} from "../config/index";
import { CredentialVerifier } from "./credentials";
import { IssuerClient } from "./issuer-client";
import { authMiddleware, type AuthenticatedRequest } from "./middleware";
import { createRateLimitMiddleware, InMemoryRateLimiter } from "../platform/rate-limit";
import { SqlitePersistence } from "../platform/storage";
import { UserService } from "./user";

type RouteRegistrar = Pick<Express, "post" | "get">;

export interface BackendServices {
  challengeManager: ChallengeManager;
  authService: AuthService;
  credentialVerifier: CredentialVerifier;
  credentialService: CredentialService;
  auditService: AuditService;
  userService: UserService;
  issuerClient: IssuerClient;
}

export interface BackendServicesOptions {
  dbPath?: string;
  issuerClient?: IssuerClient;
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

interface RevokeCredentialRequestBody {
  credentialId?: string;
  reason?: string;
}

export function createBackendServices(
  options: BackendServicesOptions = {}
): BackendServices {
  const persistence = new SqlitePersistence(options.dbPath ?? APP_BACKEND_DB_PATH);
  const challengeManager = new ChallengeManager();
  const authService = new AuthService(challengeManager, undefined, undefined, persistence);
  const credentialVerifier = new CredentialVerifier();
  const issuerClient = options.issuerClient ?? new IssuerClient();
  const credentialService = new CredentialService(
    credentialVerifier,
    persistence,
    issuerClient
  );
  const auditService = new AuditService(persistence);
  const userService = new UserService(persistence);

  return {
    challengeManager,
    authService,
    credentialVerifier,
    credentialService,
    auditService,
    userService,
    issuerClient,
  };
}

export function registerBackendRoutes(
  app: RouteRegistrar,
  services: BackendServices,
  prefix = "/idp"
): void {
  const withPrefix = (route: string): string => `${prefix}${route}`;

  const challengeLimiter = createRateLimitMiddleware(
    new InMemoryRateLimiter({
      maxRequests: AUTH_CHALLENGE_RATE_LIMIT_MAX,
      windowMs: AUTH_RATE_LIMIT_WINDOW_MS,
    }),
    "auth-challenge"
  );

  const authVerifyLimiter = createRateLimitMiddleware(
    new InMemoryRateLimiter({
      maxRequests: AUTH_VERIFY_RATE_LIMIT_MAX,
      windowMs: AUTH_RATE_LIMIT_WINDOW_MS,
    }),
    "auth-verify"
  );

  const credentialIssueLimiter = createRateLimitMiddleware(
    new InMemoryRateLimiter({
      maxRequests: CREDENTIAL_ISSUE_RATE_LIMIT_MAX,
      windowMs: AUTH_RATE_LIMIT_WINDOW_MS,
    }),
    "credential-issue"
  );

  const credentialVerifyLimiter = createRateLimitMiddleware(
    new InMemoryRateLimiter({
      maxRequests: CREDENTIAL_VERIFY_RATE_LIMIT_MAX,
      windowMs: AUTH_RATE_LIMIT_WINDOW_MS,
    }),
    "credential-verify"
  );

  app.post(withPrefix("/auth/challenge"), challengeLimiter, (req: Request, res: Response) => {
    const body = req.body as ChallengeRequestBody;
    if (!body?.did || !validateDidFormat(body.did)) {
      services.auditService.log({
        eventType: "auth.challenge",
        route: "/auth/challenge",
        outcome: "failure",
        details: { reason: "invalid-did" },
      });
      res.status(400).json({ error: "Invalid DID in request body" });
      return;
    }

    try {
      const challenge = services.challengeManager.createChallenge(body.did as DidString);
      services.auditService.log({
        eventType: "auth.challenge",
        route: "/auth/challenge",
        outcome: "success",
        actorDid: body.did as DidString,
      });
      res.status(200).json(challenge);
    } catch (error) {
      services.auditService.log({
        eventType: "auth.challenge",
        route: "/auth/challenge",
        outcome: "failure",
        actorDid: body.did as DidString,
        details: { reason: "challenge-create-failed" },
      });
      res.status(400).json({
        error: error instanceof Error ? error.message : "Failed to create challenge",
      });
    }
  });

  app.post(withPrefix("/auth/verify"), authVerifyLimiter, (req: Request, res: Response) => {
    const body = req.body as VerifyRequestBody;
    if (!body?.signaturePackage || !body?.challenge) {
      services.auditService.log({
        eventType: "auth.verify",
        route: "/auth/verify",
        outcome: "failure",
        details: { reason: "invalid-body" },
      });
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
      services.auditService.log({
        eventType: "auth.verify",
        route: "/auth/verify",
        outcome: "failure",
        actorDid: body.signaturePackage.did as DidString,
        details: { reason: "signature-verification-failed" },
      });
      res.status(401).json({ authenticated: false, error: "Authentication failed" });
      return;
    }

    const did = body.signaturePackage.did as DidString;
    const user = services.userService.getOrCreateUser(did, `user-${did.slice(-8)}`);
    const sessionToken = services.authService.issueSessionToken(did);
    services.auditService.log({
      eventType: "auth.verify",
      route: "/auth/verify",
      outcome: "success",
      actorDid: did,
    });

    res.status(200).json({ authenticated: true, sessionToken, user });
  });

  app.post(withPrefix("/auth/session"), (req: Request, res: Response) => {
    const body = req.body as SessionRequestBody;
    if (!body?.token || typeof body.token !== "string") {
      res.status(400).json({ valid: false, error: "Expected { token } in request body" });
      return;
    }

    const session = services.authService.verifySessionToken(body.token);
    if (!session) {
      services.auditService.log({
        eventType: "auth.session",
        route: "/auth/session",
        outcome: "failure",
        details: { reason: "invalid-or-expired-token" },
      });
      res.status(200).json({ valid: false });
      return;
    }

    const user = services.userService.getUserByDid(session.did);
    services.auditService.log({
      eventType: "auth.session",
      route: "/auth/session",
      outcome: "success",
      actorDid: session.did,
    });
    res.status(200).json({ valid: true, ...(user ? { user } : {}) });
  });

  app.post(
    withPrefix("/credentials/verify"),
    credentialVerifyLimiter,
    (req: Request, res: Response) => {
    const body = req.body as VerifyCredentialRequestBody;
    if (!body?.credential || !body?.userDid || !validateDidFormat(body.userDid)) {
      services.auditService.log({
        eventType: "credential.verify",
        route: "/credentials/verify",
        outcome: "failure",
        details: { reason: "invalid-body" },
      });
      res
        .status(400)
        .json({ error: "Expected { credential, userDid } with valid DID in request body" });
      return;
    }

    const userDid = body.userDid as DidString;
    const verification = services.credentialService.verifyCredentialForUser(
      body.credential,
      userDid
    );

    if (verification.verified) {
      services.userService.updateUserRoles(userDid, body.credential.credentialSubject.roles);
      services.auditService.log({
        eventType: "credential.verify",
        route: "/credentials/verify",
        outcome: "success",
        actorDid: userDid,
      });
      res.status(200).json({
        verified: true,
        roles: verification.roles,
      });
      return;
    }

    services.auditService.log({
      eventType: "credential.verify",
      route: "/credentials/verify",
      outcome: "failure",
      actorDid: userDid,
      details: { reason: verification.reason ?? "verification-failed" },
    });

    res.status(200).json({
      verified: false,
      roles: [],
      ...(verification.reason ? { reason: verification.reason } : {}),
    });
    }
  );

  app.post(
    withPrefix("/credentials/issue"),
    credentialIssueLimiter,
    async (req: Request, res: Response) => {
    const body = req.body as IssueCredentialRequestBody;
    if (
      !body?.userDid ||
      !validateDidFormat(body.userDid) ||
      !body.username ||
      !Array.isArray(body.roles)
    ) {
      services.auditService.log({
        eventType: "credential.issue",
        route: "/credentials/issue",
        outcome: "failure",
        details: { reason: "invalid-body" },
      });
      res.status(400).json({
        error: "Expected { userDid, username, roles[] } with valid DID",
      });
      return;
    }

    try {
      const credential = await services.credentialService.issueCredentialForUser(
        body.userDid as DidString,
        body.username,
        body.roles
      );
      services.auditService.log({
        eventType: "credential.issue",
        route: "/credentials/issue",
        outcome: "success",
        actorDid: body.userDid as DidString,
      });
      res.status(200).json(credential);
    } catch (error) {
      services.auditService.log({
        eventType: "credential.issue",
        route: "/credentials/issue",
        outcome: "failure",
        actorDid: body.userDid as DidString,
        details: { reason: "issuer-request-failed" },
      });
      res.status(502).json({
        error: error instanceof Error ? error.message : "Issuer request failed",
      });
    }
    }
  );

  app.post(
    withPrefix("/credentials/revoke"),
    authMiddleware(services.authService, services.userService),
    (req: Request, res: Response) => {
      const body = req.body as RevokeCredentialRequestBody;
      if (!body?.credentialId || typeof body.credentialId !== "string") {
        res.status(400).json({ error: "Expected { credentialId, reason? }" });
        return;
      }

      const typedReq = req as AuthenticatedRequest;
      const result = services.credentialService.revokeCredential(
        body.credentialId,
        body.reason,
        typedReq.authDid
      );

      if (!result.revoked) {
        services.auditService.log({
          eventType: "credential.revoke",
          route: "/credentials/revoke",
          outcome: "failure",
          actorDid: typedReq.authDid,
          details: { credentialId: body.credentialId, reason: result.reason },
        });
        res.status(404).json({ revoked: false, reason: result.reason });
        return;
      }

      services.auditService.log({
        eventType: "credential.revoke",
        route: "/credentials/revoke",
        outcome: "success",
        actorDid: typedReq.authDid,
        details: { credentialId: body.credentialId },
      });

      res.status(200).json({ revoked: true });
    }
  );

  app.get(
    withPrefix("/me"),
    authMiddleware(services.authService, services.userService),
    (req: Request, res: Response) => {
      const typedReq = req as AuthenticatedRequest;
      if (!typedReq.user) {
        res.status(401).json({ error: "Authentication required" });
        return;
      }

      services.auditService.log({
        eventType: "profile.me",
        route: "/me",
        outcome: "success",
        actorDid: typedReq.authDid,
      });

      res.status(200).json(typedReq.user);
    }
  );

}

export function createBackendApp(services: BackendServices): Express {
  const app = express();
  app.use(express.json());

  registerBackendRoutes(app, services, "/idp");

  app.get("/ops/status", (_req: Request, res: Response) => {
    res.status(200).json({
      service: "dident-idp",
      status: "running",
      now: new Date().toISOString(),
      issuerUrl: ISSUER_URL,
      idpBasePath: "/idp",
    });
  });

  app.get("/ops/audits", (req: Request, res: Response) => {
    const limitRaw = req.query.limit;
    const limit =
      typeof limitRaw === "string" && limitRaw.trim().length > 0
        ? Number(limitRaw)
        : 50;

    res.status(200).json({
      items: services.auditService.listRecent(limit),
    });
  });

  app.get("/", (_req: Request, res: Response) => {
    res.status(200).type("html").send(`<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>DIDENT IdP Ops</title>
    <style>
      body { margin: 0; background: #0b0d11; color: #e7ecf2; font-family: Segoe UI, Arial, sans-serif; }
      .wrap { max-width: 980px; margin: 20px auto; padding: 0 14px; }
      .card { border: 1px solid #2d3440; background: #151a23; padding: 14px; margin-bottom: 12px; }
      h1 { font-size: 1.25rem; margin: 0 0 8px; }
      .muted { color: #9eacc0; }
      pre { margin: 0; max-height: 420px; overflow: auto; background: #0f131b; border: 1px solid #2a3241; padding: 10px; }
      button { border: 1px solid #3a4659; background: #0e141d; color: #e7ecf2; padding: 8px 10px; cursor: pointer; }
      code { font-family: Consolas, monospace; }
    </style>
  </head>
  <body>
    <div class="wrap">
      <div class="card">
        <h1>DIDENT Identity Provider</h1>
        <div class="muted">Runtime visibility for status and recent audit events.</div>
        <div style="margin-top:10px"><code>GET /idp/.well-known/dident-idp</code></div>
      </div>
      <div class="card">
        <div style="display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap">
          <strong>Status</strong>
          <button id="refresh">Refresh</button>
        </div>
        <pre id="status">loading...</pre>
      </div>
      <div class="card">
        <strong>Recent Audits</strong>
        <pre id="audits">loading...</pre>
      </div>
    </div>
    <script>
      async function load() {
        const statusRes = await fetch('/ops/status');
        const status = await statusRes.json();
        document.getElementById('status').textContent = JSON.stringify(status, null, 2);

        const auditsRes = await fetch('/ops/audits?limit=80');
        const audits = await auditsRes.json();
        document.getElementById('audits').textContent = JSON.stringify(audits, null, 2);
      }

      document.getElementById('refresh').addEventListener('click', load);
      load();
    </script>
  </body>
</html>`);
  });

  app.get("/idp/.well-known/dident-idp", (_req: Request, res: Response) => {
    res.status(200).json({
      issuer: "dident-idp",
      version: "1.0",
      basePath: "/idp",
      endpoints: {
        challenge: "POST /idp/auth/challenge",
        verifyAuth: "POST /idp/auth/verify",
        validateSession: "POST /idp/auth/session",
        issueCredential: "POST /idp/credentials/issue",
        verifyCredential: "POST /idp/credentials/verify",
        revokeCredential: "POST /idp/credentials/revoke",
        profile: "GET /idp/me",
      },
      notes: [
        "Consumer applications own business permissions and role semantics.",
        "IdP issues and verifies identity and credentials; consumers enforce authorization.",
      ],
    });
  });

  return app;
}
