import { randomUUID } from "crypto";
import { getCurrentTimestamp, type DidString } from "@dident/shared";
import {
  InMemoryUserRepository,
  type StoredUser,
  type UserRepository,
} from "../platform/storage";

export interface User extends StoredUser {}

export class UserService {
  constructor(
    private readonly userRepository: UserRepository = new InMemoryUserRepository()
  ) {}

  public getOrCreateUser(did: DidString, username: string): User {
    const existing = this.userRepository.getUserByDid(did);
    if (existing) {
      existing.lastLoginAt = getCurrentTimestamp();
      if (username && username.trim().length > 0) {
        existing.username = username.trim();
      }

      this.userRepository.putUser(existing);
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

    this.userRepository.putUser(user);
    return user;
  }

  public getUserByDid(did: DidString): User | null {
    return this.userRepository.getUserByDid(did);
  }

  public updateUserRoles(did: DidString, roles: string[]): void {
    const user = this.userRepository.getUserByDid(did);
    if (!user) {
      return;
    }

    user.roles = Array.from(
      new Set(roles.map((role) => role.trim()).filter((role) => role.length > 0))
    );

    this.userRepository.putUser(user);
  }
}
