import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  DeliveryStatus,
  Prisma,
  Role,
  SettlementStatus,
} from '../generated/prisma/client.js';
import { PrismaService } from '../prisma.service.js';
import type { CreateDeliveryDto } from './dto/create-delivery.dto.js';
import type { QueryDeliveriesDto } from './dto/query-deliveries.dto.js';
import type { ReviewDeliveryDto } from './dto/review-delivery.dto.js';

export interface RequestUser {
  sub: string;
  phone: string;
  role: Role;
  factoryId: string | null;
}

function toMoneyDecimal(value: number | string | Prisma.Decimal): Prisma.Decimal {
  return new Prisma.Decimal(value).toDecimalPlaces(2);
}

@Injectable()
export class DeliveriesService {
  constructor(private readonly prisma: PrismaService) { }

  private requireFactoryId(user: RequestUser): string {
    if (!user.factoryId) {
      throw new ForbiddenException('المستخدم غير مرتبط بأي معمل نشط');
    }
    return user.factoryId;
  }

  private async recalculateOpenSettlement(
    tx: Prisma.TransactionClient,
    settlementId: string,
  ) {
    const settlement = await tx.settlement.findUnique({
      where: { id: settlementId },
      select: {
        id: true,
        status: true,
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

    if (!settlement || settlement.status !== SettlementStatus.OPEN) {
      return;
    }

    const deliveriesTotal = settlement.deliveries
      .filter((d) => d.status !== DeliveryStatus.REJECTED)
      .reduce((sum, d) => {
        const unitPrice = d.adjustedUnitPrice ?? d.baseUnitPrice;
        return sum.plus(unitPrice.mul(d.quantity));
      }, new Prisma.Decimal(0))
      .toDecimalPlaces(2);

    const netBalance = deliveriesTotal
      .minus(settlement.expensesTotal)
      .toDecimalPlaces(2);
    const closingBalance = settlement.openingBalance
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

  async create(user: RequestUser, dto: CreateDeliveryDto) {
    const factoryId = this.requireFactoryId(user);
    const isStaff =
      user.role === Role.FACTORY_OWNER || user.role === Role.FACTORY_MANAGER;

    const targetWorkerId = isStaff && dto.workerId ? dto.workerId : user.sub;

    const [category, worker] = await Promise.all([
      this.prisma.category.findFirst({
        where: { id: dto.categoryId, factoryId, isActive: true },
        select: { id: true, currentPrice: true },
      }),
      this.prisma.user.findFirst({
        where: { id: targetWorkerId, factoryId, isActive: true },
        select: { id: true },
      }),
    ]);

    if (!category) {
      throw new NotFoundException('الصنف غير موجود أو غير نشط في هذا المعمل');
    }
    if (!worker) {
      throw new NotFoundException('العامل غير موجود أو غير نشط في هذا المعمل');
    }

    return this.prisma.delivery.create({
      data: {
        factoryId,
        workerId: targetWorkerId,
        categoryId: category.id,
        quantity: dto.quantity,
        baseUnitPrice: category.currentPrice,
        deliveryDate: new Date(dto.deliveryDate),
        status: DeliveryStatus.PENDING,
      },
    });
  }

  async findAll(user: RequestUser, query: QueryDeliveriesDto) {
    const factoryId = this.requireFactoryId(user);
    const isWorker = user.role === Role.WORKER;

    return this.prisma.delivery.findMany({
      where: {
        factoryId,
        workerId: isWorker ? user.sub : query.workerId,
        status: query.status,
        categoryId: query.categoryId,
        settlementId: query.settlementId,
      },
      orderBy: [{ deliveryDate: 'desc' }, { createdAt: 'desc' }],
    });
  }

  async findOne(user: RequestUser, id: string) {
    const factoryId = this.requireFactoryId(user);
    const isWorker = user.role === Role.WORKER;

    const delivery = await this.prisma.delivery.findFirst({
      where: {
        id,
        factoryId,
        ...(isWorker ? { workerId: user.sub } : {}),
      },
    });

    if (!delivery) {
      throw new NotFoundException('التسليم غير موجود');
    }

    return delivery;
  }

  async review(user: RequestUser, id: string, dto: ReviewDeliveryDto) {
    const factoryId = this.requireFactoryId(user);

    if (dto.status === DeliveryStatus.PENDING) {
      throw new BadRequestException(
        'لا يمكن إعادة التسليم إلى حالة PENDING عبر المراجعة',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.delivery.findFirst({
        where: { id, factoryId },
        include: {
          settlement: {
            select: { id: true, status: true },
          },
        },
      });

      if (!existing) {
        throw new NotFoundException('التسليم غير موجود');
      }

      if (existing.settlement?.status === SettlementStatus.SETTLED) {
        throw new ConflictException(
          'لا يمكن مراجعة تسليم مرتبط بتصفية مغلقة (SETTLED)',
        );
      }

      const adjustedPrice =
        dto.adjustedUnitPrice !== undefined
          ? toMoneyDecimal(dto.adjustedUnitPrice)
          : existing.adjustedUnitPrice;

      const updated = await tx.delivery.update({
        where: { id: existing.id },
        data: {
          status: dto.status,
          adjustedUnitPrice: adjustedPrice,
          defectNote:
            dto.defectNote !== undefined
              ? dto.defectNote.trim()
              : existing.defectNote,
          reviewedById: user.sub,
          reviewedAt: new Date(),
        },
      });

      if (existing.settlementId) {
        await this.recalculateOpenSettlement(tx, existing.settlementId);
      }

      return updated;
    });
  }
}
