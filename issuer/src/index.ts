import express, { type Express } from "express";
import { Issuer } from "./issuer";
import { createIssuerApi } from "./api";
import { ISSUER_DID, ISSUER_PRIVATE_KEY, ISSUER_PUBLIC_KEY } from "./config";

export const defaultIssuer = new Issuer(ISSUER_DID, ISSUER_PRIVATE_KEY, ISSUER_PUBLIC_KEY);

export function setupIssuerAPI(app: Express, issuer: Issuer): void {
  app.use(express.json());
  app.use(createIssuerApi(issuer));
}

export { Issuer, createIssuerApi, setupIssuerAPI };
export { ISSUER_DID, ISSUER_PUBLIC_KEY, ISSUER_PRIVATE_KEY };
