import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  DeliveryStatus,
  PriceChangeMode,
  Prisma,
  Role,
  SettlementStatus,
} from '../generated/prisma/client.js';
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

function toMoneyDecimal(value: number | string | Prisma.Decimal): Prisma.Decimal {
  return new Prisma.Decimal(value).toDecimalPlaces(2);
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
    const initialPrice = toMoneyDecimal(dto.currentPrice);
    const now = new Date();

    try {
      return await this.prisma.$transaction(async (tx) => {
        const category = await tx.category.create({
          data: {
            factoryId,
            name,
            currentPrice: initialPrice,
          },
        });

        await tx.categoryPriceHistory.create({
          data: {
            factoryId,
            categoryId: category.id,
            createdById: user.sub,
            price: initialPrice,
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

    const nextPrice =
      dto.currentPrice !== undefined ? toMoneyDecimal(dto.currentPrice) : null;
    const priceChanged =
      nextPrice !== null && !existing.currentPrice.equals(nextPrice);
    const mode = dto.mode ?? PriceChangeMode.PROSPECTIVE;
    const now = new Date();

    try {
      return await this.prisma.$transaction(async (tx) => {
        const updated = await tx.category.update({
          where: { id: existing.id },
          data: {
            name: nextName,
            currentPrice: nextPrice ?? existing.currentPrice,
            isActive:
              dto.isActive !== undefined ? dto.isActive : existing.isActive,
          },
        });

        if (priceChanged && nextPrice !== null) {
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
              price: nextPrice,
              mode,
              effectiveFrom: now,
              note: dto.note?.trim() ?? null,
            },
          });

          if (mode === PriceChangeMode.RETROACTIVE) {
            const unsettledDeliveriesWhere = {
              factoryId,
              categoryId: existing.id,
              status: { not: DeliveryStatus.REJECTED },
              OR: [
                { settlementId: null },
                {
                  settlement: {
                    status: SettlementStatus.OPEN,
                  },
                },
              ],
            };

            const affectedDeliveries = await tx.delivery.findMany({
              where: unsettledDeliveriesWhere,
              select: { id: true, settlementId: true },
            });

            if (affectedDeliveries.length > 0) {
              await tx.delivery.updateMany({
                where: unsettledDeliveriesWhere,
                data: { baseUnitPrice: nextPrice },
              });

              const openSettlementIds = [
                ...new Set(
                  affectedDeliveries
                    .map((d) => d.settlementId)
                    .filter((sId): sId is string => sId !== null),
                ),
              ];

              for (const settlementId of openSettlementIds) {
                const settlement = await tx.settlement.findUnique({
                  where: { id: settlementId },
                  select: {
                    id: true,
                    openingBalance: true,
                    expensesTotal: true,
                    deliveries: {
                      select: {
                        quantity: true,
                        baseUnitPrice: true,
                        adjustedUnitPrice: true,
                        status: true,
                      },
                    },
                  },
                });

                if (!settlement) continue;

                const deliveriesTotal = settlement.deliveries
                  .filter((d) => d.status !== DeliveryStatus.REJECTED)
                  .reduce((sum, d) => {
                    const unitPrice = d.adjustedUnitPrice ?? d.baseUnitPrice;
                    return sum.plus(unitPrice.mul(d.quantity));
                  }, new Prisma.Decimal(0))
                  .toDecimalPlaces(2);

                const expensesTotal = settlement.expensesTotal;
                const openingBalance = settlement.openingBalance;
                const netBalance = deliveriesTotal
                  .minus(expensesTotal)
                  .toDecimalPlaces(2);
                const closingBalance = openingBalance
                  .plus(netBalance)
                  .toDecimalPlaces(2);

                await tx.settlement.update({
                  where: { id: settlement.id },
                  data: {
                    deliveriesTotal,
                    netBalance,
                    closingBalance,
                  },
                });
              }
            }
          }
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

  async previewPriceImpact(
    user: RequestUser,
    id: string,
    proposedPrice: number,
  ) {
    const factoryId = this.requireFactoryId(user);
    const category = await this.findOne(user, id);
    const nextPrice = toMoneyDecimal(proposedPrice);

    const unsettledDeliveriesWhere = {
      factoryId,
      categoryId: category.id,
      status: { not: DeliveryStatus.REJECTED },
      OR: [
        { settlementId: null },
        {
          settlement: {
            status: SettlementStatus.OPEN,
          },
        },
      ],
    };

    const deliveries = await this.prisma.delivery.findMany({
      where: unsettledDeliveriesWhere,
      select: {
        quantity: true,
        baseUnitPrice: true,
        adjustedUnitPrice: true,
        settlementId: true,
      },
    });

    const currentTotal = deliveries
      .reduce((sum, d) => {
        const unitPrice = d.adjustedUnitPrice ?? d.baseUnitPrice;
        return sum.plus(unitPrice.mul(d.quantity));
      }, new Prisma.Decimal(0))
      .toDecimalPlaces(2);

    const projectedTotal = deliveries
      .reduce((sum, d) => {
        const unitPrice = d.adjustedUnitPrice ?? nextPrice;
        return sum.plus(unitPrice.mul(d.quantity));
      }, new Prisma.Decimal(0))
      .toDecimalPlaces(2);

    const openSettlementIds = new Set(
      deliveries
        .map((d) => d.settlementId)
        .filter((sId): sId is string => sId !== null),
    );

    const currentPrice = category.currentPrice;

    return {
      categoryId: category.id,
      categoryName: category.name,
      currentPrice: currentPrice.toFixed(2),
      proposedPrice: nextPrice.toFixed(2),
      priceDeltaPerUnit: nextPrice.minus(currentPrice).toFixed(2),
      affectedDeliveriesCount: deliveries.length,
      affectedOpenSettlementsCount: openSettlementIds.size,
      currentDeliveriesTotal: currentTotal.toFixed(2),
      projectedDeliveriesTotal: projectedTotal.toFixed(2),
      estimatedDelta: projectedTotal.minus(currentTotal).toFixed(2),
    };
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
