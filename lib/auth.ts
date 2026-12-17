import { bearer } from "better-auth/plugins/bearer";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { admin } from "better-auth/plugins/admin";
import { db } from "./db";

/**
 * EasyPOS auth.
 *
 * Nobody signs up on their own: EasyPOS staff (role "admin") create every
 * account from the main dashboard. Public email sign-up is therefore
 * disabled; accounts are created with the admin plugin's createUser.
 */
// Besides BETTER_AUTH_URL, trust this deployment's own Vercel hostnames
// (production alias, branch URL, per-deployment URL), so sign-in works on
// previews too. Vercel sets these system variables at build and run time.
const vercelOrigins = [
  process.env.VERCEL_PROJECT_PRODUCTION_URL,
  process.env.VERCEL_BRANCH_URL,
  process.env.VERCEL_URL,
]
  .filter((host): host is string => Boolean(host))
  .map((host) => `https://${host}`);

export const auth = betterAuth({
  database: drizzleAdapter(db, { provider: "pg" }),
  trustedOrigins: vercelOrigins,
  emailAndPassword: {
    enabled: true,
    disableSignUp: true,
    minPasswordLength: 8,
  },
  user: {
    additionalFields: {
      // Set by an admin password reset; never from the client.
      mustChangePassword: { type: "boolean", defaultValue: false, input: false },
    },
  },
  session: {
    // Signed cookie cache: most getSession() calls skip the database.
    cookieCache: { enabled: true, maxAge: 5 * 60 },
  },
  rateLimit: {
    // Shared across function instances (the in-memory default is not).
    storage: "database",
  },
  plugins: [
    bearer({ requireSignature: true }),
    // Admins can step into an owner's account for support; one hour at most.
    admin({ defaultRole: "user", adminRoles: ["admin"], impersonationSessionDuration: 60 * 60 }),
    nextCookies(), // keep last: sets cookies from Server Actions
  ],
});

export type Session = typeof auth.$Infer.Session;
