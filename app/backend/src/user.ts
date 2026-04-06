import { randomUUID } from "crypto";
import { getCurrentTimestamp, type DidString } from "@dident/shared";

export interface User {
  id: string;
  did: DidString;
  username: string;
  roles: string[];
  createdAt: string;
  lastLoginAt: string;
}

export class UserService {
  private readonly usersByDid = new Map<DidString, User>();

  public getOrCreateUser(did: DidString, username: string): User {
    const existing = this.usersByDid.get(did);
    if (existing) {
      existing.lastLoginAt = getCurrentTimestamp();
      if (username && username.trim().length > 0) {
        existing.username = username.trim();
      }
      return existing;
    }

    const now = getCurrentTimestamp();
    const user: User = {
      id: randomUUID(),
      did,
      username: username.trim() || `user-${did.slice(-8)}`,
      roles: [],
      createdAt: now,
      lastLoginAt: now,
    };

    this.usersByDid.set(did, user);
    return user;
  }

  public getUserByDid(did: DidString): User | null {
    return this.usersByDid.get(did) ?? null;
  }

  public updateUserRoles(did: DidString, roles: string[]): void {
    const user = this.usersByDid.get(did);
    if (!user) {
      return;
    }

    user.roles = Array.from(
      new Set(roles.map((role) => role.trim()).filter((role) => role.length > 0))
    );
  }
}
