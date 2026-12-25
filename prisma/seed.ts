import { createPrismaClient } from "../src/lib/prisma.js";
import { Role, PriceChangeMode } from "../src/generated/prisma/client.js";
import * as bcrypt from "bcrypt";
const prisma = createPrismaClient();

async function main() {
    const passwordHash = await bcrypt.hash("123456", 10);

    // 1. إنشاء المعمل التجريبي
    const factory = await prisma.factory.create({
        data: {
            name: "معمل السعيد للمعاوز",
            currency: "YER",
        },
    });

    // 2. إنشاء صاحب المعمل
    const owner = await prisma.user.upsert({
        where: { phone: "770000001" },
        update: {},
        create: {
            name: "أبو محمد (المالك)",
            phone: "770000001",
            passwordHash,
            role: Role.FACTORY_OWNER,
            factoryId: factory.id,
        },
    });

    await prisma.employmentHistory.create({
        data: {
            factoryId: factory.id,
            userId: owner.id,
            role: Role.FACTORY_OWNER,
        },
    });

    // 3. إنشاء عاملَين تجريبيَين
    const workersData = [
        { name: "أحمد علي", phone: "770000002" },
        { name: "سالم حسن", phone: "770000003" },
    ];

    for (const w of workersData) {
        const worker = await prisma.user.upsert({
            where: { phone: w.phone },
            update: {},
            create: {
                name: w.name,
                phone: w.phone,
                passwordHash,
                role: Role.WORKER,
                factoryId: factory.id,
            },
        });

        await prisma.employmentHistory.create({
            data: {
                factoryId: factory.id,
                userId: worker.id,
                role: Role.WORKER,
            },
        });
    }

    // 4. إضافة أنواع المعاوز (النقشات) مع سجل أسعارها الأولي
    const categoriesData = [
        { name: "معوز شبواني نقشة ملكي", price: 3500 },
        { name: "معوز لحجي ", price: 2500 },
        { name: "معوز حليسي", price: 4500 },
    ];

    for (const c of categoriesData) {
        const category = await prisma.category.upsert({
            where: {
                factoryId_name: {
                    factoryId: factory.id,
                    name: c.name,
                },
            },
            update: {},
            create: {
                factoryId: factory.id,
                name: c.name,
                currentPrice: c.price,
            },
        });

        await prisma.categoryPriceHistory.create({
            data: {
                factoryId: factory.id,
                categoryId: category.id,
                createdById: owner.id,
                price: c.price,
                mode: PriceChangeMode.PROSPECTIVE,
                effectiveFrom: new Date(),
                note: "السعر الافتتاحي",
            },
        });
    }

    console.log("Seed completed successfully!");
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
