// Multi-platform test file
export interface IdentifiableUser {
  id: number;
}

export class UserService<TUser extends IdentifiableUser> {
  private readonly users: TUser[] = [];
  // Cache first occurrence per id to avoid repeated scans while preserving behaviour
  private readonly userLookup = new Map<number, TUser>();

  private cacheUser(user: TUser): void {
    if (!this.userLookup.has(user.id)) {
      this.userLookup.set(user.id, user);
    }
  }

  addUser(user: TUser): TUser {
    this.users.push(user);
    this.cacheUser(user);
    return user;
  }

  getUser(id: number): TUser | undefined {
    const memoized = this.userLookup.get(id);
    if (memoized !== undefined) {
      return memoized;
    }

    const found = this.users.find(user => user.id === id);
    if (found !== undefined) {
      this.cacheUser(found);
    }
    return found;
  }
}
