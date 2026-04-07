export function validateBackendEnvironment(env: NodeJS.ProcessEnv = process.env): void {
  const errors: string[] = [];

  const appPortRaw = env.APP_BACKEND_PORT;
  if (appPortRaw !== undefined) {
    const parsed = Number(appPortRaw);
    if (!Number.isFinite(parsed) || parsed <= 0 || !Number.isInteger(parsed)) {
      errors.push("APP_BACKEND_PORT must be a positive integer");
    }
  }

  const issuerUrlRaw = env.ISSUER_URL;
  if (issuerUrlRaw !== undefined) {
    try {
      const parsedUrl = new URL(issuerUrlRaw);
      if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
        errors.push("ISSUER_URL must use http or https protocol");
      }
    } catch {
      errors.push("ISSUER_URL must be a valid URL");
    }
  }

  const sessionTtlRaw = env.SESSION_TTL_MS;
  if (sessionTtlRaw !== undefined) {
    const parsed = Number(sessionTtlRaw);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      errors.push("SESSION_TTL_MS must be a positive number");
    }
  }

  const challengeTtlRaw = env.CHALLENGE_TTL_MS;
  if (challengeTtlRaw !== undefined) {
    const parsed = Number(challengeTtlRaw);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      errors.push("CHALLENGE_TTL_MS must be a positive number");
    }
  }

  validatePositiveNumberEnvIfPresent(
    env,
    "AUTH_RATE_LIMIT_WINDOW_MS",
    errors,
    "AUTH_RATE_LIMIT_WINDOW_MS must be a positive number"
  );
  validatePositiveNumberEnvIfPresent(
    env,
    "AUTH_CHALLENGE_RATE_LIMIT_MAX",
    errors,
    "AUTH_CHALLENGE_RATE_LIMIT_MAX must be a positive number"
  );
  validatePositiveNumberEnvIfPresent(
    env,
    "AUTH_VERIFY_RATE_LIMIT_MAX",
    errors,
    "AUTH_VERIFY_RATE_LIMIT_MAX must be a positive number"
  );
  validatePositiveNumberEnvIfPresent(
    env,
    "CREDENTIAL_ISSUE_RATE_LIMIT_MAX",
    errors,
    "CREDENTIAL_ISSUE_RATE_LIMIT_MAX must be a positive number"
  );
  validatePositiveNumberEnvIfPresent(
    env,
    "CREDENTIAL_VERIFY_RATE_LIMIT_MAX",
    errors,
    "CREDENTIAL_VERIFY_RATE_LIMIT_MAX must be a positive number"
  );

  const sessionSecret = env.SESSION_SECRET;
  if (sessionSecret !== undefined && sessionSecret.length < 16) {
    errors.push("SESSION_SECRET must be at least 16 characters when provided");
  }

  if (errors.length > 0) {
    throw new Error(`Backend environment validation failed: ${errors.join("; ")}`);
  }
}

function validatePositiveNumberEnvIfPresent(
  env: NodeJS.ProcessEnv,
  key: string,
  errors: string[],
  errorMessage: string
): void {
  const raw = env[key];
  if (raw === undefined) {
    return;
  }

  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    errors.push(errorMessage);
  }
}
