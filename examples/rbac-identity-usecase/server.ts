import { randomUUID } from "crypto";
import express, { type Request, type Response } from "express";
import path from "path";
import { fileURLToPath } from "url";
import type { AuthChallenge } from "../../shared/src/index";
import { clearIdentity } from "../../wallet/src/identity";
import { wallet } from "../../wallet/src/index";

type AppRole = "member" | "writer" | "admin";
type RequestStatus = "pending" | "approved" | "rejected";

interface AppSession {
  sessionId: string;
  did: string;
  username: string;
  idpToken: string;
  roles: AppRole[];
  createdAt: string;
  lastSyncedAt: string;
}

interface RoleRequest {
  id: string;
  did: string;
  username: string;
  requestedRole: Exclude<AppRole, "member">;
  status: RequestStatus;
  createdAt: string;
  updatedAt: string;
}

const APP_PORT = Number(process.env.DIDENT_DEMO_PORT ?? 3300);
const IDP_BASE_URL = process.env.DIDENT_IDP_URL ?? "http://127.0.0.1:3000";
const ADMIN_API_KEY = process.env.CONSUMER_ADMIN_KEY;
const SESSION_HEADER = "x-app-session";
const ADMIN_HEADER = "x-admin-key";

const REQUIRED_ROLES: Record<string, AppRole[]> = {
  profile: [],
  "member-lounge": ["member"],
  publish: ["writer"],
  moderate: ["admin"],
};

const sessions = new Map<string, AppSession>();
const sessionIdByUsername = new Map<string, string>();
const roleRequests = new Map<string, RoleRequest>();
const grantedRolesByDid = new Map<string, AppRole[]>();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json());
app.use(express.static(__dirname));

app.get("/api/health", (_req: Request, res: Response) => {
  res.status(200).json({
    service: "consumer-portal",
    now: new Date().toISOString(),
    idpBaseUrl: IDP_BASE_URL,
    activeSessions: sessions.size,
    pendingRoleRequests: Array.from(roleRequests.values()).filter(
      (request) => request.status === "pending"
    ).length,
  });
});

app.get("/api/security-model", (_req: Request, res: Response) => {
  res.status(200).json({
    rolePolicy: "User cannot self-assign privileged roles.",
    guardrails: [
      "Roles are fetched from IdP or issued by server-side admin approval only.",
      "Role grant endpoint requires server-held admin API key.",
      "Authorization checks read trusted session claims instead of client input.",
    ],
    adminConfigured: Boolean(ADMIN_API_KEY),
  });
});

app.post("/api/auth/login", async (req: Request, res: Response) => {
  try {
    const username = sanitizeUsername(req.body?.username);

    const existingSession = getActiveSessionByUsername(username);
    if (existingSession) {
      await syncSessionRoles(existingSession);
      res.status(200).json({
        sessionId: existingSession.sessionId,
        user: publicSessionView(existingSession),
        reused: true,
      });
      return;
    }

    clearIdentity();

    const identity = await wallet.createIdentity();
    const challenge = await requestChallenge(identity.did);
    const signaturePackage = await wallet.signChallenge(challenge);

    const verifyResponse = await fetch(`${IDP_BASE_URL}/idp/auth/verify`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ signaturePackage, challenge }),
    });

    const verifyBody = (await verifyResponse.json()) as {
      authenticated?: boolean;
      sessionToken?: string;
      user?: { did: string; username: string; roles: string[] };
      error?: string;
    };

    if (!verifyResponse.ok || !verifyBody.authenticated || !verifyBody.sessionToken) {
      res.status(502).json({ error: verifyBody.error ?? "IdP authentication failed" });
      return;
    }

    let roles = normalizeRoles(verifyBody.user?.roles ?? []);
    if (roles.length === 0) {
      roles = await issueAndVerifyCredential(identity.did, username, ["member"]);
    }

    grantedRolesByDid.set(identity.did, roles);

    const session: AppSession = {
      sessionId: randomUUID(),
      did: identity.did,
      username,
      idpToken: verifyBody.sessionToken,
      roles,
      createdAt: new Date().toISOString(),
      lastSyncedAt: new Date().toISOString(),
    };
    sessions.set(session.sessionId, session);
    sessionIdByUsername.set(session.username, session.sessionId);

    res.status(200).json({
      sessionId: session.sessionId,
      user: publicSessionView(session),
      reused: false,
    });
  } catch (error) {
    res.status(500).json({
      error: error instanceof Error ? error.message : "Login failed",
    });
  }
});

app.get("/api/auth/session", async (req: Request, res: Response) => {
  const session = getSession(req);
  if (!session) {
    res.status(401).json({ error: "Session not found" });
    return;
  }

  try {
    await syncSessionRoles(session);
    res.status(200).json({ user: publicSessionView(session) });
  } catch (error) {
    res.status(502).json({
      error: error instanceof Error ? error.message : "Failed to refresh session",
    });
  }
});

app.post("/api/auth/logout", (req: Request, res: Response) => {
  const sessionId = getSessionId(req);
  if (sessionId) {
    const session = sessions.get(sessionId);
    sessions.delete(sessionId);
    if (session && sessionIdByUsername.get(session.username) === sessionId) {
      sessionIdByUsername.delete(session.username);
    }
  }

  res.status(200).json({ loggedOut: true });
});

app.post("/api/roles/request", (req: Request, res: Response) => {
  const session = getSession(req);
  if (!session) {
    res.status(401).json({ error: "Login required" });
    return;
  }

  const requestedRole = String(req.body?.role ?? "").toLowerCase();
  if (requestedRole !== "writer" && requestedRole !== "admin") {
    res.status(400).json({ error: "Role request must be writer or admin" });
    return;
  }

  const existingPending = Array.from(roleRequests.values()).find(
    (item) =>
      item.did === session.did &&
      item.requestedRole === requestedRole &&
      item.status === "pending"
  );

  if (existingPending) {
    res.status(200).json({ request: existingPending });
    return;
  }

  const now = new Date().toISOString();
  const requestItem: RoleRequest = {
    id: randomUUID(),
    did: session.did,
    username: session.username,
    requestedRole,
    status: "pending",
    createdAt: now,
    updatedAt: now,
  };

  roleRequests.set(requestItem.id, requestItem);
  res.status(201).json({ request: requestItem });
});

app.get("/api/admin/requests", (req: Request, res: Response) => {
  if (!isAdminRequest(req)) {
    res.status(401).json({ error: "Invalid admin key" });
    return;
  }

  const items = Array.from(roleRequests.values()).sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt)
  );
  res.status(200).json({ items });
});

app.post("/api/admin/approve", async (req: Request, res: Response) => {
  if (!isAdminRequest(req)) {
    res.status(401).json({ error: "Invalid admin key" });
    return;
  }

  const requestId = String(req.body?.requestId ?? "").trim();
  const approve = Boolean(req.body?.approve);
  if (!requestId) {
    res.status(400).json({ error: "requestId is required" });
    return;
  }

  const requestItem = roleRequests.get(requestId);
  if (!requestItem) {
    res.status(404).json({ error: "Role request not found" });
    return;
  }

  if (requestItem.status !== "pending") {
    res.status(200).json({ request: requestItem });
    return;
  }

  if (!approve) {
    requestItem.status = "rejected";
    requestItem.updatedAt = new Date().toISOString();
    roleRequests.set(requestItem.id, requestItem);
    res.status(200).json({ request: requestItem });
    return;
  }

  try {
    const nextRoles = mergeRoles(grantedRolesByDid.get(requestItem.did) ?? ["member"], [
      requestItem.requestedRole,
    ]);

    const verifiedRoles = await issueAndVerifyCredential(
      requestItem.did,
      requestItem.username,
      nextRoles
    );

    grantedRolesByDid.set(requestItem.did, verifiedRoles);
    updateDidSessions(requestItem.did, verifiedRoles);

    requestItem.status = "approved";
    requestItem.updatedAt = new Date().toISOString();
    roleRequests.set(requestItem.id, requestItem);

    res.status(200).json({
      request: requestItem,
      roles: verifiedRoles,
    });
  } catch (error) {
    res.status(502).json({
      error: error instanceof Error ? error.message : "Failed to issue approved role",
    });
  }
});

app.get("/api/me", async (req: Request, res: Response) => {
  const session = getSession(req);
  if (!session) {
    res.status(401).json({ error: "Login required" });
    return;
  }

  try {
    await syncSessionRoles(session);
    res.status(200).json({ user: publicSessionView(session) });
  } catch (error) {
    res.status(502).json({
      error: error instanceof Error ? error.message : "Failed to query IdP profile",
    });
  }
});

app.get("/api/access/:resource", async (req: Request, res: Response) => {
  const session = getSession(req);
  if (!session) {
    res.status(401).json({ allowed: false, reason: "Login required" });
    return;
  }

  const resource = String(req.params.resource ?? "");
  const requiredRoles = REQUIRED_ROLES[resource];
  if (!requiredRoles) {
    res.status(404).json({ allowed: false, reason: `Unknown resource: ${resource}` });
    return;
  }

  try {
    await syncSessionRoles(session);
    const missingRoles = requiredRoles.filter((role) => !session.roles.includes(role));

    res.status(200).json({
      allowed: missingRoles.length === 0,
      resource,
      requiredRoles,
      currentRoles: session.roles,
      reason:
        missingRoles.length === 0
          ? "Access granted by consumer authorization policy"
          : `Missing role: ${missingRoles.join(", ")}`,
    });
  } catch (error) {
    res.status(502).json({
      allowed: false,
      reason: error instanceof Error ? error.message : "Authorization check failed",
    });
  }
});

app.get("*", (_req: Request, res: Response) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

app.listen(APP_PORT, () => {
  console.log(`Consumer portal running on http://127.0.0.1:${APP_PORT}`);
  console.log(`Using IdP at ${IDP_BASE_URL}`);
  if (!ADMIN_API_KEY) {
    console.log("Warning: CONSUMER_ADMIN_KEY is not set. Admin approval endpoints are disabled.");
  }
});

async function requestChallenge(did: string): Promise<AuthChallenge> {
  const response = await fetch(`${IDP_BASE_URL}/idp/auth/challenge`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ did }),
  });

  const body = (await response.json()) as AuthChallenge & { error?: string };
  if (!response.ok) {
    throw new Error(body.error ?? "Failed to request challenge from IdP");
  }

  return body;
}

async function fetchIdpMe(token: string): Promise<{ did: string; username: string; roles: string[] }> {
  const response = await fetch(`${IDP_BASE_URL}/idp/me`, {
    headers: { authorization: `Bearer ${token}` },
  });

  const body = (await response.json()) as {
    did?: string;
    username?: string;
    roles?: string[];
    error?: string;
  };

  if (!response.ok || !body.did) {
    throw new Error(body.error ?? "Failed to read IdP profile");
  }

  return {
    did: body.did,
    username: body.username ?? "unknown",
    roles: normalizeRoles(body.roles ?? []),
  };
}

async function issueAndVerifyCredential(
  userDid: string,
  username: string,
  roles: AppRole[]
): Promise<AppRole[]> {
  const issueResponse = await fetch(`${IDP_BASE_URL}/idp/credentials/issue`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ userDid, username, roles }),
  });

  const issuedCredential = (await issueResponse.json()) as {
    id?: string;
    error?: string;
  };
  if (!issueResponse.ok || !issuedCredential.id) {
    throw new Error(issuedCredential.error ?? "Credential issue failed");
  }

  const verifyResponse = await fetch(`${IDP_BASE_URL}/idp/credentials/verify`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      credential: issuedCredential,
      userDid,
    }),
  });

  const verifyBody = (await verifyResponse.json()) as {
    verified?: boolean;
    roles?: string[];
    reason?: string;
    error?: string;
  };

  if (!verifyResponse.ok || !verifyBody.verified) {
    throw new Error(verifyBody.error ?? verifyBody.reason ?? "Credential verify failed");
  }

  return normalizeRoles(verifyBody.roles ?? roles);
}

function getSessionId(req: Request): string | null {
  const headerValue = req.headers[SESSION_HEADER];
  if (Array.isArray(headerValue)) {
    return headerValue[0] ?? null;
  }

  return typeof headerValue === "string" ? headerValue : null;
}

function getSession(req: Request): AppSession | null {
  const sessionId = getSessionId(req);
  if (!sessionId) {
    return null;
  }

  return sessions.get(sessionId) ?? null;
}

function getActiveSessionByUsername(username: string): AppSession | null {
  const sessionId = sessionIdByUsername.get(username);
  if (!sessionId) {
    return null;
  }

  const session = sessions.get(sessionId);
  if (!session) {
    sessionIdByUsername.delete(username);
    return null;
  }

  return session;
}

async function syncSessionRoles(session: AppSession): Promise<void> {
  const me = await fetchIdpMe(session.idpToken);
  const merged = mergeRoles(grantedRolesByDid.get(session.did) ?? [], me.roles);

  session.roles = merged;
  session.lastSyncedAt = new Date().toISOString();
  sessions.set(session.sessionId, session);
  grantedRolesByDid.set(session.did, merged);
}

function updateDidSessions(did: string, roles: AppRole[]): void {
  for (const session of sessions.values()) {
    if (session.did === did) {
      session.roles = roles;
      session.lastSyncedAt = new Date().toISOString();
      sessions.set(session.sessionId, session);
    }
  }
}

function isAdminRequest(req: Request): boolean {
  if (!ADMIN_API_KEY) {
    return false;
  }

  const key = req.headers[ADMIN_HEADER];
  if (Array.isArray(key)) {
    return key[0] === ADMIN_API_KEY;
  }

  return key === ADMIN_API_KEY;
}

function mergeRoles(base: AppRole[], incoming: AppRole[] | string[]): AppRole[] {
  const merged = normalizeRoles([...base, ...incoming]);
  return merged.length > 0 ? merged : ["member"];
}

function publicSessionView(session: AppSession): {
  sessionId: string;
  did: string;
  username: string;
  roles: AppRole[];
  createdAt: string;
  lastSyncedAt: string;
} {
  return {
    sessionId: session.sessionId,
    did: session.did,
    username: session.username,
    roles: session.roles,
    createdAt: session.createdAt,
    lastSyncedAt: session.lastSyncedAt,
  };
}

function normalizeRoles(input: unknown): AppRole[] {
  if (!Array.isArray(input)) {
    return [];
  }

  const allowed = new Set<AppRole>(["member", "writer", "admin"]);
  const normalized = input
    .map((value) => String(value).trim().toLowerCase())
    .filter((value): value is AppRole => allowed.has(value as AppRole));

  return Array.from(new Set(normalized));
}

function sanitizeUsername(input: unknown): string {
  const raw = String(input ?? "consumer-user").trim();
  if (!raw) {
    return "consumer-user";
  }

  return raw.slice(0, 32);
}
