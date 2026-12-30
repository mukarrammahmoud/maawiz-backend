import { IsEnum, IsOptional, IsUUID } from 'class-validator';
import { DeliveryStatus } from '../../generated/prisma/client.js';

export class QueryDeliveriesDto {
    @IsOptional()
    @IsEnum(DeliveryStatus)
    status?: DeliveryStatus;

    @IsOptional()
    @IsUUID()
    workerId?: string;

    @IsOptional()
    @IsUUID()
    categoryId?: string;

    @IsOptional()
    @IsUUID()
    settlementId?: string;
}
