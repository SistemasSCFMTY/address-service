import type { RegisteredUser } from "../src/modules/users/dtos/user.dto";
import type { Tier } from "../src/modules/users/types/user.types";
import { registerUser } from "../src/modules/users/services/user.service";
import { APPLICATION_HASH_HEADER } from "../src/modules/api-keys/constants/api-key-auth";
import { createDb } from "../src/modules/database/services/database.service";
import { testEnv } from "./env";

/** The two headers a caller sends with every request to /v1. */
export function credentials(registered: Pick<RegisteredUser, "key" | "application">) {
  return {
    Authorization: `Bearer ${registered.key}`,
    [APPLICATION_HASH_HEADER]: registered.application.hash,
  };
}

/**
 * Real users with real keys for one test file. Every row carries an email domain unique to
 * the run, and `cleanup` deletes only those rows, so files don't touch each other's accounts.
 */
export function accountsFixture(label: string) {
  const db = createDb(testEnv);
  const emailDomain = `${label}-${crypto.randomUUID().slice(0, 8)}.test`;
  let adminId: string | undefined;
  let sequence = 0;

  async function admin(): Promise<string> {
    if (adminId) return adminId;
    const { data, error } = await db
      .from("admin_user")
      .insert({ name: label, email: `admin@${emailDomain}`, password_hash: "not-a-real-hash" })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    adminId = data.id as string;
    return adminId;
  }

  return {
    db,
    admin,

    /** Registers a user with one application and its first key, through the real service. */
    async register(tier: Tier): Promise<RegisteredUser> {
      sequence += 1;
      return registerUser(
        db,
        {
          firstName: "María",
          lastNames: "López Hernández",
          businessName: "",
          tier,
          email: `usuario${sequence}@${emailDomain}`,
          applicationName: `Aplicación ${sequence}`,
          environment: "production",
        },
        await admin(),
      );
    },

    async cleanup(): Promise<void> {
      const users = await db.from("user").select("id").like("email", `%@${emailDomain}`);
      if (users.error) throw new Error(users.error.message);
      const userIds = users.data.map((user) => user.id as string);
      if (userIds.length > 0) {
        for (const table of ["api_key", "application"]) {
          const { error } = await db.from(table).delete().in("user_id", userIds);
          if (error) throw new Error(error.message);
        }
        const { error } = await db.from("user").delete().in("id", userIds);
        if (error) throw new Error(error.message);
      }
      const admins = await db.from("admin_user").delete().like("email", `%@${emailDomain}`);
      if (admins.error) throw new Error(admins.error.message);
    },
  };
}
