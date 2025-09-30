export abstract class AuthService {
  /**
   * Initiates a login operation with the supplied credentials and resolves to a JWT token.
   */
  abstract login(username: string, password: string): Promise<string>;

  /**
   * Invalidates the supplied JWT token instance.
   */
  abstract logout(token: string): Promise<void>;

  /**
   * Returns whether the supplied JWT token remains valid.
   */
  abstract validateToken(token: string): Promise<boolean>;
}
