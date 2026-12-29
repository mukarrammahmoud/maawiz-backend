import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { Role } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma.service.js';
import type { CreateAuthDto } from './dto/create-auth.dto.js';
import type { LoginDto } from './dto/login.dto.js';

export interface JwtPayload {
  sub: string;
  phone: string;
  role: Role;
  factoryId: string | null;
}

function isPrismaUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: string }).code === 'P2002'
  );
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) { }

  async register(dto: CreateAuthDto) {
    const phone = dto.phone.trim();
    const factoryName = dto.factoryName.trim();
    const name = dto.name.trim();

    const existing = await this.prisma.user.findUnique({
      where: { phone },
      select: { id: true },
    });

    if (existing) {
      throw new ConflictException('رقم الهاتف مستخدم مسبقاً');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);

    try {
      const { factory, user } = await this.prisma.$transaction(async (tx) => {
        const factory = await tx.factory.create({
          data: { name: factoryName },
          select: { id: true, name: true },
        });

        const user = await tx.user.create({
          data: {
            name,
            phone,
            passwordHash,
            role: Role.FACTORY_OWNER,
            factoryId: factory.id,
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

        await tx.employmentHistory.create({
          data: {
            factoryId: factory.id,
            userId: user.id,
            role: Role.FACTORY_OWNER,
          },
        });

        return { factory, user };
      });

      const accessToken = await this.signToken({
        sub: user.id,
        phone: user.phone,
        role: user.role,
        factoryId: user.factoryId,
      });

      return { user, factory, accessToken };
    } catch (error) {
      if (isPrismaUniqueConstraintError(error)) {
        throw new ConflictException('رقم الهاتف مستخدم مسبقاً');
      }
      throw error;
    }
  }

  async login(dto: LoginDto) {
    const phone = dto.phone.trim();

    const user = await this.prisma.user.findUnique({
      where: { phone },
      include: {
        factory: {
          select: { id: true, name: true },
        },
      },
    });

    if (!user || !user.isActive) {
      throw new UnauthorizedException('بيانات الدخول غير صحيحة');
    }

    const isPasswordValid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!isPasswordValid) {
      throw new UnauthorizedException('بيانات الدخول غير صحيحة');
    }

    const accessToken = await this.signToken({
      sub: user.id,
      phone: user.phone,
      role: user.role,
      factoryId: user.factoryId,
    });

    return {
      user: {
        id: user.id,
        name: user.name,
        phone: user.phone,
        role: user.role,
        factoryId: user.factoryId,
        isActive: user.isActive,
      },
      factory: user.factory,
      accessToken,
    };
  }

  private signToken(payload: JwtPayload) {
    return this.jwtService.signAsync(payload);
  }
}
