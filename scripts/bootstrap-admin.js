require("dotenv").config();
const db = require("../src/modules/prisma/db");
const { hashPassword } = require("../src/utils/password");

async function main() {
  const email = process.env.BOOTSTRAP_ADMIN_EMAIL;
  const username = process.env.BOOTSTRAP_ADMIN_USERNAME;
  const password = process.env.BOOTSTRAP_ADMIN_PASSWORD;

  if (!email || !username || !password) {
    console.error(
      "Missing BOOTSTRAP_ADMIN_EMAIL, BOOTSTRAP_ADMIN_USERNAME, or BOOTSTRAP_ADMIN_PASSWORD"
    );
    process.exit(1);
  }

  const existing = await db.user.findFirst({
    where: { OR: [{ email }, { username }] },
    select: { id: true, email: true, username: true, role: true },
  });

  if (existing) {
    console.log("User already exists. No admin created.");
    console.log(existing);
    return;
  }

  const hashedPassword = await hashPassword(password);

  const admin = await db.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email,
        username,
        password: hashedPassword,
        role: "ADMIN",
      },
      select: { id: true, email: true, username: true, role: true },
    });

    const profile = await tx.admin.create({
      data: { userId: user.id },
      select: { id: true, userId: true, createdAt: true },
    });

    return { user, profile };
  });

  console.log("Admin created successfully:");
  console.log(JSON.stringify(admin, null, 2));
}

main()
  .catch((error) => {
    console.error("Failed to bootstrap admin:", error.message || error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.$disconnect();
  });
