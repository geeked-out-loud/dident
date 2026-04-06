import { randomBytes } from "crypto";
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

export const ISSUER_URL = process.env.ISSUER_URL ?? "http://localhost:3001";
export const ISSUER_DID =
  (process.env.ISSUER_DID as DidString | undefined) ?? DEFAULT_ISSUER_DID;
export const ISSUER_PUBLIC_KEY =
  process.env.ISSUER_PUBLIC_KEY ?? DEFAULT_ISSUER_PUBLIC_KEY;

export const CHALLENGE_TTL_MS = SHARED_CHALLENGE_TTL_MS;
export const SESSION_TTL_MS = SHARED_SESSION_TTL_MS;

export const SESSION_SECRET =
  process.env.SESSION_SECRET ?? randomBytes(32).toString("hex");
