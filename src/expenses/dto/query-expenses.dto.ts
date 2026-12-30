import { IsOptional, IsUUID } from 'class-validator';

export class QueryExpensesDto {
    @IsOptional()
    @IsUUID()
    workerId?: string;

    @IsOptional()
    @IsUUID()
    settlementId?: string;
}
