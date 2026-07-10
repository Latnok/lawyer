import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash("password123", 12);

  const lawyer = await prisma.lawyer.upsert({
    where: { email: "lawyer@example.com" },
    update: {},
    create: {
      email: "lawyer@example.com",
      name: "Анна Смирнова",
      passwordHash,
      clients: {
        create: [
          { name: "Иван Петров", phone: "+7 900 111-22-33", status: "NEW" },
          { name: "Мария Иванова", phone: "+7 900 444-55-66", status: "IN_PROGRESS" },
          { name: "ООО Ромашка", phone: "+7 900 777-88-99", status: "CLOSED" }
        ]
      }
    }
  });

  console.log(`Seeded lawyer: ${lawyer.email} / password123`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
