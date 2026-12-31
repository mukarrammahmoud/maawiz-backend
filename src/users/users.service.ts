import {
    BadRequestException,
    ConflictException,
    ForbiddenException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { Role } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma.service.js';
import type { AssignFactoryDto } from './dto/assign-factory.dto.js';
import type { CreateUserDto } from './dto/create-user.dto.js';
import type { UpdateUserDto } from './dto/update-user.dto.js';
import type { JwtPayload as RequestUser } from '../auth/types/jwt-payload.js';


const safeUserSelect = {
    id: true,
    factoryId: true,
    name: true,
    phone: true,
    role: true,
    isActive: true,
    createdAt: true,
    updatedAt: true,
} as const;

function getPrismaCode(error: unknown): string | undefined {
    if (typeof error !== 'object' || error === null || !('code' in error)) {
        return undefined;
    }
    return (error as { code?: string }).code;
}

@Injectable()
export class UsersService {
    constructor(private readonly prisma: PrismaService) { }

    private resolveTargetFactoryId(user: RequestUser, requestedFactoryId?: string): string {
        if (user.role === Role.SUPER_ADMIN) {
            if (!requestedFactoryId) {
                throw new BadRequestException('يجب تحديد factoryId للمشرف العام');
            }
            return requestedFactoryId;
        }

        if (!user.factoryId) {
            throw new ForbiddenException('المستخدم غير مرتبط بأي معمل نشط');
        }

        return user.factoryId;
    }

    async create(actor: RequestUser, dto: CreateUserDto) {
        if (dto.role === Role.SUPER_ADMIN) {
            throw new ForbiddenException(
                'لا يمكن إنشاء مستخدم بدور SUPER_ADMIN عبر هذا المسار',
            );
        }

        if (actor.role === Role.FACTORY_MANAGER && dto.role !== Role.WORKER) {
            throw new ForbiddenException(
                'صلاحية FACTORY_MANAGER تقتصر على إضافة العمال (WORKER) فقط',
            );
        }

        const factoryId = this.resolveTargetFactoryId(actor, dto.factoryId);
        const passwordHash = await bcrypt.hash(dto.password, 10);
        const now = new Date();

        try {
            return await this.prisma.$transaction(async (tx) => {
                const created = await tx.user.create({
                    data: {
                        factoryId,
                        name: dto.name.trim(),
                        phone: dto.phone.trim(),
                        passwordHash,
                        role: dto.role,
                    },
                    select: safeUserSelect,
                });

                await tx.employmentHistory.create({
                    data: {
                        factoryId,
                        userId: created.id,
                        role: dto.role,
                        joinedAt: now,
                    },
                });

                return created;
            });
        } catch (error) {
            if (getPrismaCode(error) === 'P2002') {
                throw new ConflictException('رقم الهاتف مسجّل مسبقاً');
            }
            throw error;
        }
    }

    async update(actor: RequestUser, id: string, dto: UpdateUserDto) {
        const existing = await this.findOne(actor, id);

        if (dto.role === Role.SUPER_ADMIN) {
            throw new ForbiddenException(
                'لا يمكن ترقية أي مستخدم إلى دور SUPER_ADMIN',
            );
        }

        if (actor.role === Role.FACTORY_MANAGER) {
            if (existing.role !== Role.WORKER) {
                throw new ForbiddenException(
                    'لا يحق لـ FACTORY_MANAGER تعديل حسابات الإدارة أو الملاك',
                );
            }

            if (dto.role !== undefined && dto.role !== Role.WORKER) {
                throw new ForbiddenException(
                    'لا يحق لـ FACTORY_MANAGER تعيين أو ترقية مستخدم إلى دور أعلى من WORKER',
                );
            }
        }

        return this.prisma.user.update({
            where: { id: existing.id },
            data: {
                name: dto.name !== undefined ? dto.name.trim() : undefined,
                role: dto.role,
                isActive: dto.isActive,
            },
            select: safeUserSelect,
        });
    }

    async findAll(actor: RequestUser) {
        if (actor.role === Role.SUPER_ADMIN) {
            return this.prisma.user.findMany({
                select: safeUserSelect,
                orderBy: { createdAt: 'desc' },
            });
        }

        if (!actor.factoryId) {
            throw new ForbiddenException('المستخدم غير مرتبط بأي معمل نشط');
        }

        return this.prisma.user.findMany({
            where: { factoryId: actor.factoryId },
            select: safeUserSelect,
            orderBy: { createdAt: 'desc' },
        });
    }

    async findOne(actor: RequestUser, id: string) {
        if (actor.role === Role.WORKER && actor.sub !== id) {
            throw new ForbiddenException('لا يمكنك عرض ملف مستخدم آخر');
        }

        const target = await this.prisma.user.findUnique({
            where: { id },
            select: safeUserSelect,
        });

        if (!target) {
            throw new NotFoundException('المستخدم غير موجود');
        }

        if (actor.role !== Role.SUPER_ADMIN && target.factoryId !== actor.factoryId) {
            throw new ForbiddenException('لا تملك صلاحية عرض هذا المستخدم');
        }

        return target;
    }


    async assignFactory(actor: RequestUser, id: string, dto: AssignFactoryDto) {
        if (dto.role === Role.SUPER_ADMIN) {
            throw new ForbiddenException(
                'لا يمكن تعيين مستخدم بدور SUPER_ADMIN عبر نقل المعمل',
            );
        }

        if (actor.role === Role.FACTORY_MANAGER) {
            throw new ForbiddenException(
                'لا يحق لـ FACTORY_MANAGER نقل المستخدمين بين المصانع',
            );
        }

        const existing = await this.findOne(actor, id);

        if (existing.role === Role.SUPER_ADMIN) {
            throw new ForbiddenException('لا يمكن نقل حساب SUPER_ADMIN بين المصانع');
        }

        const now = new Date();

        const factory = await this.prisma.factory.findUnique({
            where: { id: dto.factoryId },
            select: { id: true, isActive: true },
        });

        if (!factory || !factory.isActive) {
            throw new NotFoundException('المعمل غير موجود أو غير نشط');
        }

        return this.prisma.$transaction(async (tx) => {
            await tx.employmentHistory.updateMany({
                where: { userId: existing.id, leftAt: null },
                data: { leftAt: now },
            });

            const updated = await tx.user.update({
                where: { id: existing.id },
                data: {
                    factoryId: factory.id,
                    role: dto.role,
                },
                select: safeUserSelect,
            });

            await tx.employmentHistory.create({
                data: {
                    factoryId: factory.id,
                    userId: existing.id,
                    role: dto.role,
                    joinedAt: now,
                },
            });

            return updated;
        });
    }

    async offboard(actor: RequestUser, id: string) {
        const existing = await this.findOne(actor, id);

        if (existing.role === Role.SUPER_ADMIN) {
            throw new ForbiddenException('لا يمكن إنهاء خدمة حساب SUPER_ADMIN');
        }

        if (actor.role === Role.FACTORY_MANAGER && existing.role !== Role.WORKER) {
            throw new ForbiddenException(
                'لا يحق لـ FACTORY_MANAGER إنهاء خدمة حسابات الإدارة أو الملاك',
            );
        }

        const now = new Date();

        return this.prisma.$transaction(async (tx) => {
            await tx.employmentHistory.updateMany({
                where: { userId: existing.id, leftAt: null },
                data: { leftAt: now },
            });

            return tx.user.update({
                where: { id: existing.id },
                data: { factoryId: null, isActive: false },
                select: safeUserSelect,
            });
        });
    }

    async getEmploymentHistory(actor: RequestUser, id: string) {
        const existing = await this.findOne(actor, id);

        return this.prisma.employmentHistory.findMany({
            where: {
                userId: existing.id,
                ...(actor.role === Role.SUPER_ADMIN ? {} : { factoryId: actor.factoryId! }),
            },
            orderBy: { joinedAt: 'desc' },
        });
    }
}
