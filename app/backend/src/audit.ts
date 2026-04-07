import { randomUUID } from "crypto";
import { getCurrentTimestamp, type DidString } from "@dident/shared";
import type { AuditLogRepository } from "./storage";

export interface AuditLogInput {
  eventType: string;
  route: string;
  outcome: "success" | "failure";
  actorDid?: DidString;
  details?: Record<string, unknown>;
}

export interface AuditLogView {
  id: string;
  eventType: string;
  route: string;
  outcome: "success" | "failure";
  actorDid?: DidString;
  details?: unknown;
  createdAt: string;
}

export class AuditService {
  constructor(private readonly auditLogRepository: AuditLogRepository) {}

  public log(input: AuditLogInput): void {
    this.auditLogRepository.appendAuditLog({
      id: randomUUID(),
      eventType: input.eventType,
      route: input.route,
      outcome: input.outcome,
      ...(input.actorDid ? { actorDid: input.actorDid } : {}),
      ...(input.details
        ? { detailsJson: JSON.stringify(input.details) }
        : {}),
      createdAt: getCurrentTimestamp(),
    });
  }

  public listRecent(limit = 50): AuditLogView[] {
    return this.auditLogRepository.listAuditLogs(limit).map((log) => ({
      id: log.id,
      eventType: log.eventType,
      route: log.route,
      outcome: log.outcome,
      ...(log.actorDid ? { actorDid: log.actorDid } : {}),
      ...(log.detailsJson ? { details: safeJsonParse(log.detailsJson) } : {}),
      createdAt: log.createdAt,
    }));
  }
}

function safeJsonParse(value: string): unknown {
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}
