import {
    type CanActivate,
    type ExecutionContext,
    ForbiddenException,
    Injectable,
} from '@nestjs/common';
import { Role } from '../../generated/prisma/client.js';
import type { JwtPayload } from '../types/jwt-payload';

@Injectable()
export class FactoryTenantGuard implements CanActivate {
    canActivate(context: ExecutionContext): boolean {
        const req = context.switchToHttp().getRequest<{ user?: JwtPayload }>();
        const user = req.user;

        if (!user) {
            throw new ForbiddenException('غير مصرح بالوصول');
        }

        if (user.role === Role.SUPER_ADMIN) {
            return true;
        }

        if (!user.factoryId) {
            throw new ForbiddenException('الحساب غير مرتبط بأي معمل حالياً');
        }

        return true;
    }
}
