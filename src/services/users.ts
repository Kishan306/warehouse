import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { HttpError } from "@/lib/guards";
import type { UserUpdate } from "@/lib/validation/user";

// Never select passwordHash.
const publicColumns = {
  id: users.id,
  email: users.email,
  name: users.name,
  role: users.role,
  isActive: users.isActive,
  createdAt: users.createdAt,
};

export function listUsers() {
  return db.select(publicColumns).from(users).orderBy(asc(users.name));
}

export async function updateUser(adminId: string, userId: string, input: UserUpdate) {
  const changesOwnAccess = input.role === "staff" || input.isActive === false;
  if (userId === adminId && changesOwnAccess) {
    throw new HttpError(409, "You cannot change your own role or deactivate yourself. Ask another admin.");
  }

  return db.transaction(async (tx) => {
    // Lock all active admins first (same order every time), so two admins
    // cannot remove each other at the same moment.
    const activeAdmins = await tx
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.role, "admin"), eq(users.isActive, true)))
      .orderBy(users.id)
      .for("update");

    const [target] = await tx.select().from(users).where(eq(users.id, userId)).for("update");
    if (!target) throw new HttpError(404, "User not found.");

    const isActiveAdmin = activeAdmins.some((admin) => admin.id === userId);
    if (isActiveAdmin && changesOwnAccess && activeAdmins.length <= 1) {
      throw new HttpError(409, "This is the last active admin. Make another user admin first.");
    }

    const [updatedUser] = await tx
      .update(users)
      .set(input)
      .where(eq(users.id, userId))
      .returning(publicColumns);
    return updatedUser;
  });
}
