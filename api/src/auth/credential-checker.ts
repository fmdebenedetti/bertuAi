export interface CredentialChecker {
  matches(username: string, password: string): boolean;
}
