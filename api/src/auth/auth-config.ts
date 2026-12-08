export interface AuthConfig {
  username: string;
  password: string;
  secret: string;
  expiresIn: string;
}

export function loadAuthConfig(env: NodeJS.ProcessEnv = process.env): AuthConfig {
  const username = env.AUTH_USERNAME?.trim() ?? "";
  const password = env.AUTH_PASSWORD ?? "";
  const secret = env.JWT_SECRET ?? "";
  const expiresIn = env.JWT_EXPIRES_IN?.trim() || "8h";

  if (username === "" || password === "" || secret.length < 32) {
    throw new Error(
      "AUTH_USERNAME, AUTH_PASSWORD, and JWT_SECRET (32+ characters) are required",
    );
  }

  return { username, password, secret, expiresIn };
}
