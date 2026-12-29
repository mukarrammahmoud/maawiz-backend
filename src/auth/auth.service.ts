import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma.service.js';
import type { CreateAuthDto } from './dto/create-auth.dto.js';
import type { LoginDto } from './dto/login.dto.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  async register(dto: CreateAuthDto) {
    const phone = dto.phone.trim();

    const existing = await this.prisma.user.findUnique({
      where: { phone },
    });

    if (existing) {
      throw new ConflictException('رقم الهاتف مستخدم مسبقاً');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);

    const { factory, user } = await this.prisma.$transaction(async (tx) => {
      const factory = await tx.factory.create({
        data: { name: dto.factoryName.trim() },
      });

      const user = await tx.user.create({
        data: {
          name: dto.name.trim(),
          phone,
          passwordHash,
          role: 'FACTORY_OWNER',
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

      return { factory, user };
    });

    const accessToken = await this.signToken(
      user.id,
      user.phone,
      user.role,
      user.factoryId,
    );

    return { user, factory, accessToken };
  }

  async login(dto: LoginDto) {
    const phone = dto.phone.trim();

    const user = await this.prisma.user.findUnique({
      where: { phone },
    });

    if (!user || !user.isActive) {
      throw new UnauthorizedException('بيانات الدخول غير صحيحة');
    }

    const isPasswordValid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!isPasswordValid) {
      throw new UnauthorizedException('بيانات الدخول غير صحيحة');
    }

    const accessToken = await this.signToken(
      user.id,
      user.phone,
      user.role,
      user.factoryId,
    );

    return {
      user: {
        id: user.id,
        name: user.name,
        phone: user.phone,
        role: user.role,
        factoryId: user.factoryId,
        isActive: user.isActive,
      },
      accessToken,
    };
  }

  private signToken(
    userId: string,
    phone: string,
    role: string,
    factoryId: string | null,
  ) {
    return this.jwtService.signAsync({
      sub: userId,
      phone,
      role,
      factoryId,
    });
  }
}
