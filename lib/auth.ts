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
export const auth = betterAuth({
  database: drizzleAdapter(db, { provider: "pg" }),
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
    // Admins can step into an owner's account for support; one hour at most.
    admin({ defaultRole: "user", adminRoles: ["admin"], impersonationSessionDuration: 60 * 60 }),
    nextCookies(), // keep last: sets cookies from Server Actions
  ],
});

export type Session = typeof auth.$Infer.Session;
