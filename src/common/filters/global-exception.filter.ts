import {
    type ArgumentsHost,
    Catch,
    type ExceptionFilter,
    HttpException,
    HttpStatus,
    Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';

interface PrismaLikeError {
    code?: string;
    name?: string;
    message?: string;
}

function isPrismaKnownRequestError(
    exception: unknown,
): exception is PrismaLikeError & { code: string } {
    if (typeof exception !== 'object' || exception === null) {
        return false;
    }

    const err = exception as PrismaLikeError;
    return (
        err.name === 'PrismaClientKnownRequestError' &&
        typeof err.code === 'string'
    );
}

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
    private readonly logger = new Logger(GlobalExceptionFilter.name);

    catch(exception: unknown, host: ArgumentsHost) {
        const ctx = host.switchToHttp();
        const response = ctx.getResponse<Response>();
        const request = ctx.getRequest<Request>();

        let statusCode: number = HttpStatus.INTERNAL_SERVER_ERROR;
        let message: string | string[] = 'حدث خطأ داخلي في الخادم';
        let errorCode = 'INTERNAL_SERVER_ERROR';

        if (exception instanceof HttpException) {
            statusCode = exception.getStatus();
            const body = exception.getResponse();

            if (typeof body === 'string') {
                message = body;
                errorCode = exception.name;
            } else if (typeof body === 'object' && body !== null) {
                const res = body as { message?: string | string[]; error?: string };
                message = res.message ?? exception.message;
                errorCode = res.error ?? exception.name;
            }
        } else if (isPrismaKnownRequestError(exception)) {
            switch (exception.code) {
                case 'P2002':
                    statusCode = HttpStatus.CONFLICT;
                    message = 'السجل موجود مسبقاً (قيمة مكررة)';
                    errorCode = 'PRISMA_P2002';
                    break;
                case 'P2025':
                    statusCode = HttpStatus.NOT_FOUND;
                    message = 'السجل المطلوب غير موجود';
                    errorCode = 'PRISMA_P2025';
                    break;
                case 'P2003':
                    statusCode = HttpStatus.BAD_REQUEST;
                    message = 'مرجع البيانات غير صالح';
                    errorCode = 'PRISMA_P2003';
                    break;
                default:
                    statusCode = HttpStatus.BAD_REQUEST;
                    message = 'خطأ في معالجة البيانات في قاعدة البيانات';
                    errorCode = `PRISMA_${exception.code}`;
                    break;
            }
        } else {
            this.logger.error(
                `Unhandled exception on ${request.method} ${request.originalUrl}`,
                exception instanceof Error ? exception.stack : String(exception),
            );
        }

        response.status(statusCode).json({
            success: false,
            statusCode,
            errorCode,
            message,
            path: request.originalUrl,
            timestamp: new Date().toISOString(),
        });
    }
}
