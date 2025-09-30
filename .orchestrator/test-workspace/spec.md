# User Authentication Service

Create a TypeScript class `AuthService` with the following methods:

1. `login(username: string, password: string): Promise<string>` - Returns JWT token
2. `logout(token: string): Promise<void>` - Invalidates token
3. `validateToken(token: string): Promise<boolean>` - Checks if token is valid

Use proper TypeScript types. No implementation needed, just the interface structure.