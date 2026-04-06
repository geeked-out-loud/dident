import express, { type Express, type Request, type Response } from "express";
import { validateDidFormat, type DidString } from "@dident/shared";
import { Issuer } from "./issuer";

interface IssueCredentialBody {
  subjectDid?: string;
  username?: string;
  roles?: string[];
}

function isValidIssueBody(body: IssueCredentialBody): body is {
  subjectDid: string;
  username: string;
  roles: string[];
} {
  if (!body || typeof body !== "object") return false;
  if (typeof body.subjectDid !== "string") return false;
  if (!validateDidFormat(body.subjectDid)) return false;
  if (typeof body.username !== "string" || body.username.trim().length === 0) {
    return false;
  }
  if (!Array.isArray(body.roles) || body.roles.length === 0) return false;
  if (body.roles.some((role) => typeof role !== "string" || role.trim().length === 0)) {
    return false;
  }
  return true;
}

export function setupIssuerAPI(app: Express, issuer: Issuer): void {
  app.post(
    "/credentials",
    (req: Request, res: Response) => {
      const body = req.body as IssueCredentialBody;

      if (!isValidIssueBody(body)) {
        res.status(400).json({
          error:
            "Invalid request body. Expected { subjectDid, username, roles[] } with valid DID and non-empty strings.",
        });
        return;
      }

      try {
        const credential = issuer.issueCredential(
          body.subjectDid as DidString,
          body.username,
          body.roles
        );
        res.status(200).json(credential);
      } catch (error) {
        res.status(400).json({
          error: error instanceof Error ? error.message : "Failed to issue credential",
        });
      }
    }
  );
}

export function createIssuerApp(issuer: Issuer): Express {
  const app = express();
  app.use(express.json());
  setupIssuerAPI(app, issuer);
  return app;
}
