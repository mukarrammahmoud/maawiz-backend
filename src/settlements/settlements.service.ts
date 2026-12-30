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
import type { CreateSettlementDto } from './dto/create-settlement.dto.js';
import type { QuerySettlementsDto } from './dto/query-settlements.dto.js';

export interface RequestUser {
  sub: string;
  phone: string;
  role: Role;
  factoryId: string | null;
}

@Injectable()
export class SettlementsService {
  constructor(private readonly prisma: PrismaService) { }

  private requireFactoryId(user: RequestUser): string {
    if (!user.factoryId) {
      throw new ForbiddenException('المستخدم غير مرتبط بأي معمل نشط');
    }
    return user.factoryId;
  }

  private async syncAndComputeSettlement(
    tx: Prisma.TransactionClient,
    settlement: {
      id: string;
      factoryId: string;
      workerId: string;
      periodStart: Date;
      periodEnd: Date;
      openingBalance: Prisma.Decimal;
    },
    attachUnsettledInPeriod: boolean,
  ) {
    if (attachUnsettledInPeriod) {
      await tx.delivery.updateMany({
        where: {
          factoryId: settlement.factoryId,
          workerId: settlement.workerId,
          settlementId: null,
          status: { not: DeliveryStatus.REJECTED },
          deliveryDate: {
            gte: settlement.periodStart,
            lte: settlement.periodEnd,
          },
        },
        data: { settlementId: settlement.id },
      });

      await tx.expense.updateMany({
        where: {
          factoryId: settlement.factoryId,
          workerId: settlement.workerId,
          settlementId: null,
          expenseDate: {
            gte: settlement.periodStart,
            lte: settlement.periodEnd,
          },
        },
        data: { settlementId: settlement.id },
      });
    }

    const [deliveries, expenses] = await Promise.all([
      tx.delivery.findMany({
        where: { settlementId: settlement.id },
        select: {
          quantity: true,
          baseUnitPrice: true,
          adjustedUnitPrice: true,
          status: true,
        },
      }),
      tx.expense.findMany({
        where: { settlementId: settlement.id },
        select: { amount: true },
      }),
    ]);

    const deliveriesTotal = deliveries
      .filter((d) => d.status !== DeliveryStatus.REJECTED)
      .reduce((sum, d) => {
        const unitPrice = d.adjustedUnitPrice ?? d.baseUnitPrice;
        return sum.plus(unitPrice.mul(d.quantity));
      }, new Prisma.Decimal(0))
      .toDecimalPlaces(2);

    const expensesTotal = expenses
      .reduce((sum, e) => sum.plus(e.amount), new Prisma.Decimal(0))
      .toDecimalPlaces(2);

    const netBalance = deliveriesTotal.minus(expensesTotal).toDecimalPlaces(2);
    const closingBalance = settlement.openingBalance
      .plus(netBalance)
      .toDecimalPlaces(2);

    return tx.settlement.update({
      where: { id: settlement.id },
      data: {
        deliveriesTotal,
        expensesTotal,
        netBalance,
        closingBalance,
      },
      include: {
        deliveries: { orderBy: { deliveryDate: 'asc' } },
        expenses: { orderBy: { expenseDate: 'asc' } },
      },
    });
  }

  async open(user: RequestUser, dto: CreateSettlementDto) {
    const factoryId = this.requireFactoryId(user);
    const periodStart = new Date(dto.periodStart);
    const periodEnd = new Date(dto.periodEnd);

    if (periodStart > periodEnd) {
      throw new BadRequestException(
        'تاريخ بداية الفترة لا يمكن أن يكون بعد تاريخ النهاية',
      );
    }

    const worker = await this.prisma.user.findFirst({
      where: { id: dto.workerId, factoryId, isActive: true },
      select: { id: true },
    });

    if (!worker) {
      throw new NotFoundException('العامل غير موجود أو غير نشط في هذا المعمل');
    }

    return this.prisma.$transaction(async (tx) => {
      const existingOpen = await tx.settlement.findFirst({
        where: {
          factoryId,
          workerId: worker.id,
          status: SettlementStatus.OPEN,
        },
        select: { id: true },
      });

      if (existingOpen) {
        throw new ConflictException(
          'توجد تصفية مفتوحة (OPEN) بالفعل لهذا العامل',
        );
      }

      const lastSettled = await tx.settlement.findFirst({
        where: {
          factoryId,
          workerId: worker.id,
          status: SettlementStatus.SETTLED,
        },
        orderBy: [{ settledAt: 'desc' }, { periodEnd: 'desc' }],
        select: { closingBalance: true },
      });

      const openingBalance = (
        lastSettled?.closingBalance ?? new Prisma.Decimal(0)
      ).toDecimalPlaces(2);

      const created = await tx.settlement.create({
        data: {
          factoryId,
          workerId: worker.id,
          periodStart,
          periodEnd,
          openingBalance,
          status: SettlementStatus.OPEN,
        },
      });

      return this.syncAndComputeSettlement(tx, created, true);
    });
  }

  async findAll(user: RequestUser, query: QuerySettlementsDto) {
    const factoryId = this.requireFactoryId(user);
    const isWorker = user.role === Role.WORKER;

    return this.prisma.settlement.findMany({
      where: {
        factoryId,
        workerId: isWorker ? user.sub : query.workerId,
        status: query.status,
      },
      orderBy: [{ periodEnd: 'desc' }, { createdAt: 'desc' }],
    });
  }

  async findOne(user: RequestUser, id: string) {
    const factoryId = this.requireFactoryId(user);
    const isWorker = user.role === Role.WORKER;

    const settlement = await this.prisma.settlement.findFirst({
      where: {
        id,
        factoryId,
        ...(isWorker ? { workerId: user.sub } : {}),
      },
      include: {
        deliveries: { orderBy: { deliveryDate: 'asc' } },
        expenses: { orderBy: { expenseDate: 'asc' } },
      },
    });

    if (!settlement) {
      throw new NotFoundException('التصفية غير موجودة');
    }

    return settlement;
  }

  async recalculate(user: RequestUser, id: string) {
    const factoryId = this.requireFactoryId(user);

    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.settlement.findFirst({
        where: { id, factoryId },
      });

      if (!existing) {
        throw new NotFoundException('التصفية غير موجودة');
      }

      if (existing.status === SettlementStatus.SETTLED) {
        throw new ConflictException(
          'لا يمكن إعادة حساب تصفية مغلقة (SETTLED)',
        );
      }

      return this.syncAndComputeSettlement(tx, existing, true);
    });
  }

  async settle(user: RequestUser, id: string) {
    const factoryId = this.requireFactoryId(user);

    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.settlement.findFirst({
        where: { id, factoryId },
      });

      if (!existing) {
        throw new NotFoundException('التصفية غير موجودة');
      }

      if (existing.status === SettlementStatus.SETTLED) {
        throw new ConflictException('التصفية مغلقة (SETTLED) مسبقاً');
      }

      const recalculated = await this.syncAndComputeSettlement(tx, existing, true);

      return tx.settlement.update({
        where: { id: recalculated.id },
        data: {
          status: SettlementStatus.SETTLED,
          settledAt: new Date(),
        },
        include: {
          deliveries: { orderBy: { deliveryDate: 'asc' } },
          expenses: { orderBy: { expenseDate: 'asc' } },
        },
      });
    });
  }
}
