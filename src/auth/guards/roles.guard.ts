import {
    type CanActivate,
    type ExecutionContext,
    ForbiddenException,
    Injectable,
    UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '../../generated/prisma/client.js';
import { ROLES_KEY } from '../decorators/roles.decorator.js';
import type { JwtPayload } from '../types/jwt-payload.js';

@Injectable()
export class RolesGuard implements CanActivate {
    constructor(private readonly reflector: Reflector) { }

    canActivate(context: ExecutionContext): boolean {
        const requiredRoles = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, [
            context.getHandler(),
            context.getClass(),
        ]);

        if (!requiredRoles || requiredRoles.length === 0) {
            return true;
        }

        const req = context.switchToHttp().getRequest<{ user?: JwtPayload }>();
        const user = req.user;

        if (!user) {
            throw new UnauthorizedException('غير مصرح بالوصول');
        }

        if (user.role === Role.SUPER_ADMIN) {
            return true;
        }

        if (!requiredRoles.includes(user.role)) {
            throw new ForbiddenException('لا تملك الصلاحية المطلوبة');
        }

        return true;
    }
}
