import "server-only";
import { createHash } from "node:crypto";
import { hostname, userInfo } from "node:os";

// Identify clients for sensitive endpoint throttling.
//
// DEVELOPMENT:
// Uses the local machine and operating system account
// to separate developers sharing the same database.
//
// PRODUCTION:
// Requires a trusted client identification integration
// before the application can accept login requests.
export function getLoginClientIdentifier() {
  if (process.env.NODE_ENV === "development") {
    const machineName = hostname();
    const operatingSystemUser = userInfo().username;

    return `development-local:${JSON.stringify([
      machineName,
      operatingSystemUser,
    ])}`;
  }

  throw new Error(
    "Production login client identification is not configured."
  );
}

// Build a bounded, hashed database key.
// Avoid storing raw client identifiers in the
// API rate-limit table.
export function getLoginRateLimitKey() {
  const identifier = getLoginClientIdentifier();

  const hash = createHash("sha256")
    .update(identifier)
    .digest("hex");

  return `login:client:${hash}`;
}