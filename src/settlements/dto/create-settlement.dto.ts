import { IsDateString, IsUUID } from 'class-validator';

export class CreateSettlementDto {
    @IsUUID()
    workerId!: string;

    @IsDateString({}, { message: 'بداية فترة التصفية غير صالحة' })
    periodStart!: string;

    @IsDateString({}, { message: 'نهاية فترة التصفية غير صالحة' })
    periodEnd!: string;
}
