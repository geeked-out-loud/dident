import { validateBackendEnvironment } from "../src/config/env-validation";

describe("validateBackendEnvironment", () => {
  it("accepts valid env values", () => {
    expect(() =>
      validateBackendEnvironment({
        APP_BACKEND_PORT: "3000",
        ISSUER_URL: "http://localhost:3001",
        SESSION_SECRET: "this-is-a-long-enough-secret",
        SESSION_TTL_MS: "3600000",
        CHALLENGE_TTL_MS: "60000",
      })
    ).not.toThrow();
  });

  it("rejects invalid env values", () => {
    expect(() =>
      validateBackendEnvironment({
        APP_BACKEND_PORT: "not-a-number",
        ISSUER_URL: "notaurl",
        SESSION_SECRET: "short",
      })
    ).toThrow(/validation failed/i);
  });
});
