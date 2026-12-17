import "dotenv/config"
import { eq } from "drizzle-orm"
import { db } from "./index"
import { users } from "./schema"
import { hashPassword } from "@/lib/password"

async function main() {
    const email = (process.env.SEED_ADMIN_EMAIL ??  "admin@example.com").toLowerCase()
    const password = process.env.SEED_ADMIN_PASSWORD ?? "Admin@1245"

    const [existing] = await db
        .select({ id: users.id})
        .from(users)
        .where(eq(users.role, "admin"))
        .limit(1)

    if (existing) {
        console.log(`Admin already exists: ${email}`)
        return;
    }

    await db.insert(users).values({
        name: "Admin",
        email,
        passwordHash: await hashPassword(password),
        role: "admin",
    });

    console.log(`Admin created: ${email}`)
}

main()
    .then(() => process.exit())
    .catch((e) => {
        console.error(e);
        process.exit(1)
    })
