import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Role } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma.service.js';
import type { CreateFactoryDto } from './dto/create-factory.dto.js';
import type { UpdateFactoryDto } from './dto/update-factory.dto.js';

export interface RequestUser {
  sub: string;
  phone: string;
  role: Role;
  factoryId: string | null;
}

@Injectable()
export class FactoriesService {
  constructor(private readonly prisma: PrismaService) { }

  async create(dto: CreateFactoryDto) {
    return this.prisma.factory.create({
      data: {
        name: dto.name.trim(),
        currency: dto.currency?.trim().toUpperCase() ?? 'YER',
      },
    });
  }

  async findAll(user: RequestUser) {
    if (user.role === Role.SUPER_ADMIN) {
      return this.prisma.factory.findMany({
        orderBy: { createdAt: 'desc' },
      });
    }

    if (!user.factoryId) {
      return [];
    }

    return this.prisma.factory.findMany({
      where: { id: user.factoryId },
    });
  }

  async findOne(user: RequestUser, id: string) {
    if (user.role !== Role.SUPER_ADMIN && user.factoryId !== id) {
      throw new ForbiddenException('لا تملك صلاحية الوصول إلى هذا المعمل');
    }

    const factory = await this.prisma.factory.findUnique({ where: { id } });
    if (!factory) {
      throw new NotFoundException('المعمل غير موجود');
    }

    return factory;
  }

  async update(user: RequestUser, id: string, dto: UpdateFactoryDto) {
    await this.findOne(user, id);

    return this.prisma.factory.update({
      where: { id },
      data: {
        name: dto.name !== undefined ? dto.name.trim() : undefined,
        currency:
          dto.currency !== undefined
            ? dto.currency.trim().toUpperCase()
            : undefined,
        isActive: dto.isActive,
      },
    });
  }
}
