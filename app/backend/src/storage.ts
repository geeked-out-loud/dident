import { mkdirSync } from "fs";
import path from "path";
import Database from "better-sqlite3";
import { type DidString } from "@dident/shared";

export interface StoredUser {
  id: string;
  did: DidString;
  username: string;
  roles: string[];
  createdAt: string;
  lastLoginAt: string;
}

export interface UserRepository {
  getUserByDid(did: DidString): StoredUser | null;
  putUser(user: StoredUser): void;
}

export interface StoredSession {
  token: string;
  did: DidString;
  iat: number;
  exp: number;
}

export interface SessionRepository {
  createSession(session: StoredSession): void;
  getSession(token: string): StoredSession | null;
  deleteExpiredSessions(nowMs: number): void;
}

export interface StoredCredential {
  id: string;
  subjectDid: DidString;
  issuerDid: string;
  roles: string[];
  issuanceDate: string;
  expirationDate?: string;
  rawCredentialJson: string;
  storedAt: string;
}

export interface CredentialRepository {
  saveCredential(credential: StoredCredential): void;
  getCredentialById(credentialId: string): StoredCredential | null;
  revokeCredential(
    credentialId: string,
    revokedAt: string,
    reason?: string,
    revokedByDid?: DidString
  ): void;
  getCredentialRevocation(
    credentialId: string
  ): { revokedAt: string; reason?: string; revokedByDid?: string } | null;
}

export interface StoredAuditLog {
  id: string;
  eventType: string;
  route: string;
  outcome: "success" | "failure";
  actorDid?: DidString;
  detailsJson?: string;
  createdAt: string;
}

export interface AuditLogRepository {
  appendAuditLog(log: StoredAuditLog): void;
  listAuditLogs(limit: number): StoredAuditLog[];
}

export class InMemoryUserRepository implements UserRepository {
  private readonly usersByDid = new Map<DidString, StoredUser>();

  public getUserByDid(did: DidString): StoredUser | null {
    const user = this.usersByDid.get(did);
    if (!user) {
      return null;
    }

    return cloneUser(user);
  }

  public putUser(user: StoredUser): void {
    this.usersByDid.set(user.did, cloneUser(user));
  }
}

export class InMemorySessionRepository implements SessionRepository {
  private readonly sessionsByToken = new Map<string, StoredSession>();

  public createSession(session: StoredSession): void {
    this.sessionsByToken.set(session.token, { ...session });
  }

  public getSession(token: string): StoredSession | null {
    const session = this.sessionsByToken.get(token);
    return session ? { ...session } : null;
  }

  public deleteExpiredSessions(nowMs: number): void {
    for (const [token, session] of this.sessionsByToken.entries()) {
      if (session.exp <= nowMs) {
        this.sessionsByToken.delete(token);
      }
    }
  }
}

export class SqlitePersistence
  implements
    UserRepository,
    SessionRepository,
    CredentialRepository,
    AuditLogRepository
{
  private readonly db: Database.Database;

  constructor(databasePath: string) {
    const resolvedPath =
      databasePath === ":memory:" ? databasePath : path.resolve(databasePath);

    if (resolvedPath !== ":memory:") {
      mkdirSync(path.dirname(resolvedPath), { recursive: true });
    }

    this.db = new Database(resolvedPath);
    this.db.pragma("foreign_keys = ON");
    this.db.pragma("journal_mode = WAL");

    this.initializeSchema();
  }

  public getUserByDid(did: DidString): StoredUser | null {
    const row = this.db
      .prepare(
        `
          SELECT id, did, username, roles_json, created_at, last_login_at
          FROM users
          WHERE did = ?
        `
      )
      .get(did) as
      | {
          id: string;
          did: string;
          username: string;
          roles_json: string;
          created_at: string;
          last_login_at: string;
        }
      | undefined;

    if (!row) {
      return null;
    }

    return {
      id: row.id,
      did: row.did as DidString,
      username: row.username,
      roles: parseRoles(row.roles_json),
      createdAt: row.created_at,
      lastLoginAt: row.last_login_at,
    };
  }

  public putUser(user: StoredUser): void {
    this.db
      .prepare(
        `
          INSERT INTO users (id, did, username, roles_json, created_at, last_login_at)
          VALUES (@id, @did, @username, @roles_json, @created_at, @last_login_at)
          ON CONFLICT(did) DO UPDATE SET
            id = excluded.id,
            username = excluded.username,
            roles_json = excluded.roles_json,
            created_at = excluded.created_at,
            last_login_at = excluded.last_login_at
        `
      )
      .run({
        id: user.id,
        did: user.did,
        username: user.username,
        roles_json: JSON.stringify(user.roles),
        created_at: user.createdAt,
        last_login_at: user.lastLoginAt,
      });
  }

  public createSession(session: StoredSession): void {
    this.db
      .prepare(
        `
          INSERT INTO sessions (token, did, issued_at_ms, expires_at_ms)
          VALUES (@token, @did, @iat, @exp)
          ON CONFLICT(token) DO UPDATE SET
            did = excluded.did,
            issued_at_ms = excluded.issued_at_ms,
            expires_at_ms = excluded.expires_at_ms
        `
      )
      .run({
        token: session.token,
        did: session.did,
        iat: session.iat,
        exp: session.exp,
      });
  }

  public getSession(token: string): StoredSession | null {
    const row = this.db
      .prepare(
        `
          SELECT token, did, issued_at_ms, expires_at_ms
          FROM sessions
          WHERE token = ?
        `
      )
      .get(token) as
      | {
          token: string;
          did: string;
          issued_at_ms: number;
          expires_at_ms: number;
        }
      | undefined;

    if (!row) {
      return null;
    }

    return {
      token: row.token,
      did: row.did as DidString,
      iat: row.issued_at_ms,
      exp: row.expires_at_ms,
    };
  }

  public deleteExpiredSessions(nowMs: number): void {
    this.db
      .prepare(
        `
          DELETE FROM sessions
          WHERE expires_at_ms <= ?
        `
      )
      .run(nowMs);
  }

  public saveCredential(credential: StoredCredential): void {
    this.db
      .prepare(
        `
          INSERT INTO credentials (
            id,
            subject_did,
            issuer_did,
            roles_json,
            issuance_date,
            expiration_date,
            raw_credential_json,
            stored_at
          )
          VALUES (
            @id,
            @subject_did,
            @issuer_did,
            @roles_json,
            @issuance_date,
            @expiration_date,
            @raw_credential_json,
            @stored_at
          )
          ON CONFLICT(id) DO UPDATE SET
            subject_did = excluded.subject_did,
            issuer_did = excluded.issuer_did,
            roles_json = excluded.roles_json,
            issuance_date = excluded.issuance_date,
            expiration_date = excluded.expiration_date,
            raw_credential_json = excluded.raw_credential_json,
            stored_at = excluded.stored_at
        `
      )
      .run({
        id: credential.id,
        subject_did: credential.subjectDid,
        issuer_did: credential.issuerDid,
        roles_json: JSON.stringify(credential.roles),
        issuance_date: credential.issuanceDate,
        expiration_date: credential.expirationDate ?? null,
        raw_credential_json: credential.rawCredentialJson,
        stored_at: credential.storedAt,
      });
  }

  public getCredentialById(credentialId: string): StoredCredential | null {
    const row = this.db
      .prepare(
        `
          SELECT
            id,
            subject_did,
            issuer_did,
            roles_json,
            issuance_date,
            expiration_date,
            raw_credential_json,
            stored_at
          FROM credentials
          WHERE id = ?
        `
      )
      .get(credentialId) as
      | {
          id: string;
          subject_did: string;
          issuer_did: string;
          roles_json: string;
          issuance_date: string;
          expiration_date: string | null;
          raw_credential_json: string;
          stored_at: string;
        }
      | undefined;

    if (!row) {
      return null;
    }

    return {
      id: row.id,
      subjectDid: row.subject_did as DidString,
      issuerDid: row.issuer_did,
      roles: parseRoles(row.roles_json),
      issuanceDate: row.issuance_date,
      ...(row.expiration_date ? { expirationDate: row.expiration_date } : {}),
      rawCredentialJson: row.raw_credential_json,
      storedAt: row.stored_at,
    };
  }

  public revokeCredential(
    credentialId: string,
    revokedAt: string,
    reason?: string,
    revokedByDid?: DidString
  ): void {
    this.db
      .prepare(
        `
          INSERT INTO credential_revocations (credential_id, revoked_at, reason, revoked_by_did)
          VALUES (@credential_id, @revoked_at, @reason, @revoked_by_did)
          ON CONFLICT(credential_id) DO UPDATE SET
            revoked_at = excluded.revoked_at,
            reason = excluded.reason,
            revoked_by_did = excluded.revoked_by_did
        `
      )
      .run({
        credential_id: credentialId,
        revoked_at: revokedAt,
        reason: reason ?? null,
        revoked_by_did: revokedByDid ?? null,
      });
  }

  public getCredentialRevocation(
    credentialId: string
  ): { revokedAt: string; reason?: string; revokedByDid?: string } | null {
    const row = this.db
      .prepare(
        `
          SELECT credential_id, revoked_at, reason, revoked_by_did
          FROM credential_revocations
          WHERE credential_id = ?
        `
      )
      .get(credentialId) as
      | {
          credential_id: string;
          revoked_at: string;
          reason: string | null;
          revoked_by_did: string | null;
        }
      | undefined;

    if (!row) {
      return null;
    }

    return {
      revokedAt: row.revoked_at,
      ...(row.reason ? { reason: row.reason } : {}),
      ...(row.revoked_by_did ? { revokedByDid: row.revoked_by_did } : {}),
    };
  }

  public appendAuditLog(log: StoredAuditLog): void {
    this.db
      .prepare(
        `
          INSERT INTO audit_logs (id, event_type, route, outcome, actor_did, details_json, created_at)
          VALUES (@id, @event_type, @route, @outcome, @actor_did, @details_json, @created_at)
        `
      )
      .run({
        id: log.id,
        event_type: log.eventType,
        route: log.route,
        outcome: log.outcome,
        actor_did: log.actorDid ?? null,
        details_json: log.detailsJson ?? null,
        created_at: log.createdAt,
      });
  }

  public listAuditLogs(limit: number): StoredAuditLog[] {
    const safeLimit = Number.isFinite(limit) && limit > 0 ? Math.min(Math.floor(limit), 200) : 50;
    const rows = this.db
      .prepare(
        `
          SELECT id, event_type, route, outcome, actor_did, details_json, created_at
          FROM audit_logs
          ORDER BY created_at DESC
          LIMIT ?
        `
      )
      .all(safeLimit) as Array<{
      id: string;
      event_type: string;
      route: string;
      outcome: "success" | "failure";
      actor_did: string | null;
      details_json: string | null;
      created_at: string;
    }>;

    return rows.map((row) => ({
      id: row.id,
      eventType: row.event_type,
      route: row.route,
      outcome: row.outcome,
      ...(row.actor_did ? { actorDid: row.actor_did as DidString } : {}),
      ...(row.details_json ? { detailsJson: row.details_json } : {}),
      createdAt: row.created_at,
    }));
  }

  private initializeSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        did TEXT UNIQUE NOT NULL,
        username TEXT NOT NULL,
        roles_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        last_login_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS sessions (
        token TEXT PRIMARY KEY,
        did TEXT NOT NULL,
        issued_at_ms INTEGER NOT NULL,
        expires_at_ms INTEGER NOT NULL,
        FOREIGN KEY(did) REFERENCES users(did) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at_ms);

      CREATE TABLE IF NOT EXISTS credentials (
        id TEXT PRIMARY KEY,
        subject_did TEXT NOT NULL,
        issuer_did TEXT NOT NULL,
        roles_json TEXT NOT NULL,
        issuance_date TEXT NOT NULL,
        expiration_date TEXT,
        raw_credential_json TEXT NOT NULL,
        stored_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_credentials_subject_did ON credentials(subject_did);

      CREATE TABLE IF NOT EXISTS credential_revocations (
        credential_id TEXT PRIMARY KEY,
        revoked_at TEXT NOT NULL,
        reason TEXT,
        revoked_by_did TEXT,
        FOREIGN KEY(credential_id) REFERENCES credentials(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS audit_logs (
        id TEXT PRIMARY KEY,
        event_type TEXT NOT NULL,
        route TEXT NOT NULL,
        outcome TEXT NOT NULL,
        actor_did TEXT,
        details_json TEXT,
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at);
    `);
  }
}

function parseRoles(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed
      .map((value) => String(value).trim())
      .filter((value) => value.length > 0);
  } catch {
    return [];
  }
}

function cloneUser(user: StoredUser): StoredUser {
  return {
    id: user.id,
    did: user.did,
    username: user.username,
    roles: [...user.roles],
    createdAt: user.createdAt,
    lastLoginAt: user.lastLoginAt,
  };
}
