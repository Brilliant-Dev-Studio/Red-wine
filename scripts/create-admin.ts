/**
 * Create an EasyPOS platform admin (role "admin").
 *
 *   npm run admin:create -- <email> "<name>"
 *
 * The password is asked for on the terminal (not passed as an argument, so it
 * never lands in shell history). Public sign-up is disabled, so this script —
 * and, later, the admin dashboard itself — is the only way accounts are made.
 */
import { createInterface } from "node:readline";
import { auth } from "../lib/auth";

function ask(question: string, hidden = false): Promise<string> {
  const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  if (hidden) {
    // Mute echo while the password is typed.
    (rl as unknown as { _writeToOutput: (s: string) => void })._writeToOutput = (s: string) => {
      if (s.includes(question)) process.stdout.write(s);
    };
  }
  return new Promise((resolve) =>
    rl.question(question, (answer) => {
      rl.close();
      if (hidden) process.stdout.write("\n");
      resolve(answer.trim());
    }),
  );
}

async function main() {
  const [emailArg, nameArg] = process.argv.slice(2);
  const email = emailArg || (await ask("Email: "));
  const name = nameArg || (await ask("Name: "));
  const password = await ask("Password (min 8 chars): ", true);
  const again = await ask("Password again: ", true);

  if (!email || !name) throw new Error("Email and name are required.");
  if (password.length < 8) throw new Error("Password must be at least 8 characters.");
  if (password !== again) throw new Error("Passwords do not match.");

  // Called server-side with no request headers: the admin plugin allows this
  // without an existing admin session (bootstrap).
  const { user } = await auth.api.createUser({
    body: { email, name, password, role: "admin" },
  });
  console.log(`Created admin ${user.email} (${user.id}).`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  });
