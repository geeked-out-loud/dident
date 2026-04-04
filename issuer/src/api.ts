import express, { Request, Response } from "express";
import { validateDidFormat } from "../../shared/src";
import type { DidString, VerifiableCredential } from "../../shared/src";
import { Issuer } from "./issuer";

export function createIssuerApi(issuer: Issuer) {
  const app = express();
  app.use(express.json());

  app.post("/credentials", (req: Request, res: Response) => {
    const { subjectDid, username, roles } = req.body as {
      subjectDid: string;
      username: string;
      roles: string[];
    };

    if (typeof subjectDid !== "string" || !validateDidFormat(subjectDid)) {
      return res.status(400).json({ error: "subjectDid must be a valid DID" });
    }

    if (typeof username !== "string" || username.trim().length === 0) {
      return res.status(400).json({ error: "username must be a non-empty string" });
    }

    if (!Array.isArray(roles) || roles.some((role) => typeof role !== "string")) {
      return res.status(400).json({ error: "roles must be an array of strings" });
    }

    try {
      const credential: VerifiableCredential = issuer.issueCredential(subjectDid as DidString, username, roles);
      return res.status(200).json(credential);
    } catch (error) {
      return res.status(400).json({ error: (error as Error).message });
    }
  });

  return app;
}
