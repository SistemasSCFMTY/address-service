/**
 * Creates an admin_user row. There is no admin sign-up screen: this is the only way in.
 *
 *   npm run create-admin
 *   npm run create-admin -- --name "Ana Pérez" --email ana@example.com
 *
 * Reads SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY from the environment or from .env.
 * The password is asked for without echo, and never taken from the command line (it would stay
 * in the shell history). With stdin piped, the password is its first line, and --name and --email
 * are required.
 */
import { existsSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { text } from "node:stream/consumers";
import { parseArgs } from "node:util";
import { DuplicateAdminEmailError } from "../src/modules/admin-users/http-errors/duplicate-admin-email.error";
import { InvalidAdminError } from "../src/modules/admin-users/http-errors/invalid-admin.error";
import { createAdmin } from "../src/modules/admin-users/services/create-admin.service";
import { createDb } from "../src/modules/database/services/database.service";

class Abort extends Error {}

function readConfig() {
  if (existsSync(".env")) process.loadEnvFile(".env");
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    throw new Abort("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env (see .env.example).");
  }
  return { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY };
}

/** Asks on the terminal. With `hidden`, what is typed isn't shown. */
async function ask(question: string, hidden = false): Promise<string> {
  let muted = false;
  const output = new Writable({
    write(chunk, encoding, done) {
      if (!muted) process.stdout.write(chunk, encoding);
      done();
    },
  });
  const terminal = createInterface({ input: process.stdin, output, terminal: true });
  try {
    const answer = terminal.question(question);
    muted = hidden;
    return await answer;
  } finally {
    terminal.close();
    if (hidden) process.stdout.write("\n");
  }
}

async function readInput(flags: { name?: string; email?: string }) {
  if (process.stdin.isTTY) {
    const name = flags.name ?? (await ask("Name: "));
    const email = flags.email ?? (await ask("Email: "));
    const password = await ask("Password: ", true);
    if ((await ask("Repeat the password: ", true)) !== password) {
      throw new Abort("The passwords don't match.");
    }
    return { name, email, password };
  }
  if (!flags.name || !flags.email) {
    throw new Abort("With the password piped on stdin, pass --name and --email.");
  }
  const password = (await text(process.stdin)).split(/\r?\n/)[0] ?? "";
  return { name: flags.name, email: flags.email, password };
}

async function main() {
  const { values } = parseArgs({
    options: { name: { type: "string" }, email: { type: "string" } },
  });
  const db = createDb(readConfig());
  const admin = await createAdmin(db, await readInput(values));
  console.log(`Admin created: ${admin.name} <${admin.email}> (id ${admin.id}).`);
}

main().catch((err: unknown) => {
  // An unknown option, for example --password: only --name and --email exist.
  const badOption =
    err instanceof TypeError && "code" in err && /^ERR_PARSE_ARGS/.test(`${err.code}`);
  if (
    badOption ||
    err instanceof Abort ||
    err instanceof InvalidAdminError ||
    err instanceof DuplicateAdminEmailError
  ) {
    console.error(err.message);
  } else {
    console.error(err);
  }
  process.exitCode = 1;
});
