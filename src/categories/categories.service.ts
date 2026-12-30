import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PriceChangeMode, Role } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma.service.js';
import type { CreateCategoryDto } from './dto/create-category.dto.js';
import type { UpdateCategoryDto } from './dto/update-category.dto.js';

export interface RequestUser {
  sub: string;
  phone: string;
  role: string;
  factoryId: string | null;
}

function getPrismaCode(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null || !('code' in error)) {
    return undefined;
  }
  return (error as { code?: string }).code;
}

@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) { }

  private requireFactoryId(user: RequestUser): string {
    if (!user.factoryId) {
      throw new ForbiddenException('المستخدم غير مرتبط بأي معمل نشط');
    }
    return user.factoryId;
  }

  async create(user: RequestUser, dto: CreateCategoryDto) {
    const factoryId = this.requireFactoryId(user);
    const name = dto.name.trim();
    const now = new Date();

    try {
      return await this.prisma.$transaction(async (tx) => {
        const category = await tx.category.create({
          data: {
            factoryId,
            name,
            currentPrice: dto.currentPrice,
          },
        });

        await tx.categoryPriceHistory.create({
          data: {
            factoryId,
            categoryId: category.id,
            createdById: user.sub,
            price: dto.currentPrice,
            mode: PriceChangeMode.PROSPECTIVE,
            effectiveFrom: now,
            note: dto.note?.trim() ?? 'التسعيرة الأولية للصنف',
          },
        });

        return category;
      });
    } catch (error) {
      if (getPrismaCode(error) === 'P2002') {
        throw new ConflictException('اسم الصنف موجود مسبقاً داخل هذا المعمل');
      }
      throw error;
    }
  }

  async findAll(user: RequestUser) {
    const factoryId = this.requireFactoryId(user);

    return this.prisma.category.findMany({
      where: {
        factoryId,
        ...(user.role === Role.WORKER ? { isActive: true } : {}),
      },
      orderBy: { createdAt: 'desc' },
    });
  }


  async findOne(user: RequestUser, id: string) {
    const factoryId = this.requireFactoryId(user);

    const category = await this.prisma.category.findFirst({
      where: { id, factoryId },
    });

    if (!category) {
      throw new NotFoundException('الصنف غير موجود');
    }

    return category;
  }

  async update(user: RequestUser, id: string, dto: UpdateCategoryDto) {
    const factoryId = this.requireFactoryId(user);

    const existing = await this.prisma.category.findFirst({
      where: { id, factoryId },
    });

    if (!existing) {
      throw new NotFoundException('الصنف غير موجود');
    }

    const nextName = dto.name !== undefined ? dto.name.trim() : existing.name;
    if (!nextName) {
      throw new BadRequestException('اسم الصنف لا يمكن أن يكون فارغاً');
    }

    const priceChanged =
      dto.currentPrice !== undefined &&
      Number(existing.currentPrice) !== dto.currentPrice;
    const now = new Date();

    try {
      return await this.prisma.$transaction(async (tx) => {
        const updated = await tx.category.update({
          where: { id: existing.id },
          data: {
            name: nextName,
            currentPrice:
              dto.currentPrice !== undefined
                ? dto.currentPrice
                : existing.currentPrice,
            isActive:
              dto.isActive !== undefined ? dto.isActive : existing.isActive,
          },
        });

        if (priceChanged && dto.currentPrice !== undefined) {
          await tx.categoryPriceHistory.updateMany({
            where: {
              factoryId,
              categoryId: existing.id,
              effectiveTo: null,
            },
            data: { effectiveTo: now },
          });

          await tx.categoryPriceHistory.create({
            data: {
              factoryId,
              categoryId: existing.id,
              createdById: user.sub,
              price: dto.currentPrice,
              mode: dto.mode ?? PriceChangeMode.PROSPECTIVE,
              effectiveFrom: now,
              note: dto.note?.trim() ?? null,
            },
          });
        }

        return updated;
      });
    } catch (error) {
      if (getPrismaCode(error) === 'P2002') {
        throw new ConflictException('اسم الصنف موجود مسبقاً داخل هذا المعمل');
      }
      throw error;
    }
  }

  async getPriceHistory(user: RequestUser, id: string) {
    const factoryId = this.requireFactoryId(user);
    await this.findOne(user, id);

    return this.prisma.categoryPriceHistory.findMany({
      where: { factoryId, categoryId: id },
      orderBy: { effectiveFrom: 'desc' },
    });
  }
}
