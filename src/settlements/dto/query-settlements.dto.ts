import { IsEnum, IsOptional, IsUUID } from 'class-validator';
import { SettlementStatus } from '../../generated/prisma/client.js';

export class QuerySettlementsDto {
    @IsOptional()
    @IsUUID()
    workerId?: string;

    @IsOptional()
    @IsEnum(SettlementStatus)
    status?: SettlementStatus;
}
