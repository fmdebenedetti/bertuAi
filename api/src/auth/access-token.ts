export interface AccessTokenIssuer {
  issue(subject: string): Promise<string>;
  verify(token: string): Promise<string>;
}
