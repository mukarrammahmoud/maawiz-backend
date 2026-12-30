import {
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
import type { CreateExpenseDto } from './dto/create-expense.dto.js';
import type { QueryExpensesDto } from './dto/query-expenses.dto.js';
import type { UpdateExpenseDto } from './dto/update-expense.dto.js';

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
export class ExpensesService {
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
        deliveries: {
          select: {
            quantity: true,
            baseUnitPrice: true,
            adjustedUnitPrice: true,
            status: true,
          },
        },
        expenses: {
          select: {
            amount: true,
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

    const expensesTotal = settlement.expenses
      .reduce((sum, e) => sum.plus(e.amount), new Prisma.Decimal(0))
      .toDecimalPlaces(2);

    const netBalance = deliveriesTotal.minus(expensesTotal).toDecimalPlaces(2);
    const closingBalance = settlement.openingBalance
      .plus(netBalance)
      .toDecimalPlaces(2);

    await tx.settlement.update({
      where: { id: settlement.id },
      data: {
        deliveriesTotal,
        expensesTotal,
        netBalance,
        closingBalance,
      },
    });
  }

  async create(user: RequestUser, dto: CreateExpenseDto) {
    const factoryId = this.requireFactoryId(user);

    const worker = await this.prisma.user.findFirst({
      where: { id: dto.workerId, factoryId, isActive: true },
      select: { id: true },
    });

    if (!worker) {
      throw new NotFoundException('العامل غير موجود أو غير نشط في هذا المعمل');
    }

    return this.prisma.expense.create({
      data: {
        factoryId,
        workerId: worker.id,
        approvedById: user.sub,
        amount: toMoneyDecimal(dto.amount),
        expenseDate: new Date(dto.expenseDate),
        note: dto.note?.trim() ?? null,
      },
    });
  }

  async findAll(user: RequestUser, query: QueryExpensesDto) {
    const factoryId = this.requireFactoryId(user);
    const isWorker = user.role === Role.WORKER;

    return this.prisma.expense.findMany({
      where: {
        factoryId,
        workerId: isWorker ? user.sub : query.workerId,
        settlementId: query.settlementId,
      },
      orderBy: [{ expenseDate: 'desc' }, { createdAt: 'desc' }],
    });
  }

  async findOne(user: RequestUser, id: string) {
    const factoryId = this.requireFactoryId(user);
    const isWorker = user.role === Role.WORKER;

    const expense = await this.prisma.expense.findFirst({
      where: {
        id,
        factoryId,
        ...(isWorker ? { workerId: user.sub } : {}),
      },
    });

    if (!expense) {
      throw new NotFoundException('المصروف غير موجود');
    }

    return expense;
  }

  async update(user: RequestUser, id: string, dto: UpdateExpenseDto) {
    const factoryId = this.requireFactoryId(user);

    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.expense.findFirst({
        where: { id, factoryId },
        include: {
          settlement: { select: { id: true, status: true } },
        },
      });

      if (!existing) {
        throw new NotFoundException('المصروف غير موجود');
      }

      if (existing.settlement?.status === SettlementStatus.SETTLED) {
        throw new ConflictException(
          'لا يمكن تعديل مصروف مرتبط بتصفية مغلقة (SETTLED)',
        );
      }

      const updated = await tx.expense.update({
        where: { id: existing.id },
        data: {
          amount:
            dto.amount !== undefined
              ? toMoneyDecimal(dto.amount)
              : existing.amount,
          expenseDate:
            dto.expenseDate !== undefined
              ? new Date(dto.expenseDate)
              : existing.expenseDate,
          note: dto.note !== undefined ? dto.note.trim() : existing.note,
          approvedById: user.sub,
        },
      });

      if (existing.settlementId) {
        await this.recalculateOpenSettlement(tx, existing.settlementId);
      }

      return updated;
    });
  }

  async remove(user: RequestUser, id: string) {
    const factoryId = this.requireFactoryId(user);

    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.expense.findFirst({
        where: { id, factoryId },
        include: {
          settlement: { select: { id: true, status: true } },
        },
      });

      if (!existing) {
        throw new NotFoundException('المصروف غير موجود');
      }

      if (existing.settlement?.status === SettlementStatus.SETTLED) {
        throw new ConflictException(
          'لا يمكن حذف مصروف مرتبط بتصفية مغلقة (SETTLED)',
        );
      }

      await tx.expense.delete({ where: { id: existing.id } });

      if (existing.settlementId) {
        await this.recalculateOpenSettlement(tx, existing.settlementId);
      }

      return { deleted: true, id: existing.id };
    });
  }
}
