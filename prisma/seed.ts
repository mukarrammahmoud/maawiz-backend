import { createPrismaClient } from "../src/lib/prisma.js";
import { Role, PriceChangeMode } from "../src/generated/prisma/client.js";
import * as bcrypt from "bcrypt";
const prisma = createPrismaClient();

async function main() {
    const phone = process.env.SUPER_ADMIN_PHONE ?? '770000000';
    const rawPassword = process.env.SUPER_ADMIN_PASSWORD ?? 'super123';
    const name = process.env.SUPER_ADMIN_NAME ?? 'System Super Admin';

    const passwordHash = await bcrypt.hash(rawPassword, 10);

    const admin = await prisma.user.upsert({
        where: { phone },
        update: {
            role: Role.SUPER_ADMIN,
            factoryId: null,
            isActive: true,
        },
        create: {
            name,
            phone,
            passwordHash,
            role: Role.SUPER_ADMIN,
            factoryId: null,
            isActive: true,
        },
        select: {
            id: true,
            name: true,
            phone: true,
            role: true,
            factoryId: true,
            isActive: true,
        },
    });

    console.log('SUPER_ADMIN ready:', admin);
}

main()
    .catch((err) => {
        console.error(err);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
