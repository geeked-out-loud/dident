import { randomBytes } from "crypto";
import path from "path";
import {
  CHALLENGE_TTL_MS as SHARED_CHALLENGE_TTL_MS,
  SESSION_TTL_MS as SHARED_SESSION_TTL_MS,
  type DidString,
} from "@dident/shared";
import {
  ISSUER_DID as DEFAULT_ISSUER_DID,
  ISSUER_PUBLIC_KEY as DEFAULT_ISSUER_PUBLIC_KEY,
} from "@dident/issuer";

export const APP_BACKEND_PORT = Number(process.env.APP_BACKEND_PORT ?? 3000);
export const APP_BACKEND_DB_PATH =
  process.env.APP_BACKEND_DB_PATH ?? resolveDefaultDbPath();

export const ISSUER_URL = process.env.ISSUER_URL ?? "http://localhost:3001";
export const ISSUER_DID =
  (process.env.ISSUER_DID as DidString | undefined) ?? DEFAULT_ISSUER_DID;
export const ISSUER_PUBLIC_KEY =
  process.env.ISSUER_PUBLIC_KEY ?? DEFAULT_ISSUER_PUBLIC_KEY;

export const CHALLENGE_TTL_MS = parsePositiveNumberEnv(
  "CHALLENGE_TTL_MS",
  SHARED_CHALLENGE_TTL_MS
);
export const SESSION_TTL_MS = parsePositiveNumberEnv(
  "SESSION_TTL_MS",
  SHARED_SESSION_TTL_MS
);

export const AUTH_RATE_LIMIT_WINDOW_MS = parsePositiveNumberEnv(
  "AUTH_RATE_LIMIT_WINDOW_MS",
  60_000
);
export const AUTH_CHALLENGE_RATE_LIMIT_MAX = parsePositiveNumberEnv(
  "AUTH_CHALLENGE_RATE_LIMIT_MAX",
  30
);
export const AUTH_VERIFY_RATE_LIMIT_MAX = parsePositiveNumberEnv(
  "AUTH_VERIFY_RATE_LIMIT_MAX",
  30
);
export const CREDENTIAL_ISSUE_RATE_LIMIT_MAX = parsePositiveNumberEnv(
  "CREDENTIAL_ISSUE_RATE_LIMIT_MAX",
  20
);
export const CREDENTIAL_VERIFY_RATE_LIMIT_MAX = parsePositiveNumberEnv(
  "CREDENTIAL_VERIFY_RATE_LIMIT_MAX",
  40
);

export const SESSION_SECRET =
  process.env.SESSION_SECRET ?? randomBytes(32).toString("hex");

function resolveDefaultDbPath(): string {
  const cwd = process.cwd();
  const normalized = cwd.replace(/\\/g, "/");
  const isBackendWorkspace = normalized.endsWith("/app/backend");

  if (isBackendWorkspace) {
    return path.resolve(cwd, "data/dident.sqlite");
  }

  return path.resolve(cwd, "app/backend/data/dident.sqlite");
}

function parsePositiveNumberEnv(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw.trim().length === 0) {
    return fallback;
  }

  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return fallback;
  }

  return parsed;
}
