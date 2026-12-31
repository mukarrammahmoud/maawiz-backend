import {
    type CanActivate,
    type ExecutionContext,
    Injectable,
    UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import type { JwtPayload } from '../types/jwt-payload';

@Injectable()
export class JwtAuthGuard implements CanActivate {
    constructor(
        private readonly jwtService: JwtService,
        private readonly config: ConfigService,
    ) { }

    async canActivate(context: ExecutionContext): Promise<boolean> {
        const req = context.switchToHttp().getRequest<{
            headers: Record<string, string | undefined>;
            user?: JwtPayload;
        }>();

        const authHeader = req.headers.authorization;
        if (!authHeader?.startsWith('Bearer ')) {
            throw new UnauthorizedException('رمز الدخول مفقود');
        }

        const token = authHeader.slice(7).trim();
        if (!token) {
            throw new UnauthorizedException('رمز الدخول غير صالح');
        }

        try {
            const payload = await this.jwtService.verifyAsync<JwtPayload>(token, {
                secret: this.config.getOrThrow<string>('JWT_SECRET'),
            });
            req.user = payload;
            return true;
        } catch {
            throw new UnauthorizedException('رمز الدخول منتهي أو غير صالح');
        }
    }
}
