import {
  type DidString,
  type VerifiableCredential,
} from "@dident/shared";
import type { NextFunction, Request, RequestHandler, Response } from "express";
import { AuthService } from "./auth";
import { User, UserService } from "./user";

export interface AuthenticatedRequest extends Request {
  user?: User;
  authDid?: DidString;
}

export function authMiddleware(
  authService: AuthService,
  userService: UserService
): RequestHandler {
  return (req: Request, res: Response, next?: NextFunction) => {
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({ error: "Missing bearer token" });
      return;
    }

    const session = authService.verifySessionToken(token);
    if (!session) {
      res.status(401).json({ error: "Invalid or expired session token" });
      return;
    }

    const user = userService.getUserByDid(session.did);
    if (!user) {
      res.status(401).json({ error: "User session not found" });
      return;
    }

    const typedReq = req as AuthenticatedRequest;
    typedReq.user = user;
    typedReq.authDid = session.did;
    if (next) {
      next();
    }
  };
}

export function credentialMiddleware(requiredRoles: string[]): RequestHandler {
  return (req: Request, res: Response, next?: NextFunction) => {
    const typedReq = req as AuthenticatedRequest;
    if (!typedReq.user) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }

    if (requiredRoles.length === 0) {
      if (next) {
        next();
      }
      return;
    }

    const hasRequiredRole = requiredRoles.some((role) =>
      typedReq.user?.roles.includes(role)
    );

    if (!hasRequiredRole) {
      res.status(403).json({ error: "Insufficient role permissions" });
      return;
    }

    if (next) {
      next();
    }
  };
}

function extractBearerToken(req: Request): string | null {
  const headers = req.headers as Record<string, string | undefined>;
  const authHeader = headers.authorization ?? headers.Authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return null;
  }

  return authHeader.slice("Bearer ".length).trim();
}
