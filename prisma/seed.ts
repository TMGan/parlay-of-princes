import "dotenv/config";
import { randomBytes } from "crypto";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

// Passwords come from .env so they never live in this (public) repo.
function requirePassword(name: string): string {
  const value = process.env[name];
  if (!value || value.length < 8) {
    throw new Error(`Set ${name} in .env (at least 8 characters) before running the seed.`);
  }
  return value;
}

async function main() {
  const adminPlain = requirePassword("SEED_ADMIN_PASSWORD");
  const testPlain = requirePassword("SEED_TEST_PASSWORD");

  console.log("🌱 Seeding database...");

  // Create admin user
  const adminPassword = await bcrypt.hash(adminPlain, 10);
  const admin = await prisma.user.upsert({
    where: { email: "admin@parlayofprinces.com" },
    update: {},
    create: {
      email: "admin@parlayofprinces.com",
      username: "admin",
      password: adminPassword,
      role: "ADMIN",
      inviteCodeUsed: "ADMIN_INVITE"
    }
  });
  console.log("✅ Admin user created:", admin.username);

  // Create test users
  const testPassword = await bcrypt.hash(testPlain, 10);
  const users = [];

  for (let i = 1; i <= 5; i += 1) {
    const user = await prisma.user.upsert({
      where: { email: `user${i}@test.com` },
      update: {},
      create: {
        email: `user${i}@test.com`,
        username: `TestUser${i}`,
        password: testPassword,
        role: "USER",
        inviteCodeUsed: `TEST${i}`,
        totalPoints: Math.floor(Math.random() * 5000),
        betsWon: Math.floor(Math.random() * 20),
        betsLost: Math.floor(Math.random() * 15),
        biggestHit: Math.floor(Math.random() * 800) + 200
      }
    });
    users.push(user);
    console.log(`✅ Test user created: ${user.username}`);
  }

  // Create invite codes. Random each run, so the codes aren't readable in the repo.
  const inviteCodes = Array.from({ length: 5 }, () => randomBytes(4).toString("hex").toUpperCase());
  for (const code of inviteCodes) {
    await prisma.inviteCode.upsert({
      where: { code },
      update: {},
      create: { code }
    });
    console.log(`✅ Invite code created: ${code}`);
  }

  // Create default league
  const currentYear = new Date().getFullYear();
  const defaultLeague = await prisma.league.upsert({
    where: { joinCode: "MAIN2024" },
    update: {},
    create: {
      name: `${currentYear} Season`,
      creatorId: admin.id,
      joinCode: "MAIN2024",
      isPublic: true
    }
  });
  console.log(`✅ League created: ${defaultLeague.name}`);

  console.log("🎉 Seeding complete!");
}

main()
  .catch((e) => {
    console.error("❌ Seeding error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
