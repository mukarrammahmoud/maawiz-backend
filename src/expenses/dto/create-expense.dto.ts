import { Type } from 'class-transformer';
import {
    IsDateString,
    IsNumber,
    IsOptional,
    IsString,
    IsUUID,
    MaxLength,
    Min,
} from 'class-validator';

export class CreateExpenseDto {
    @IsUUID()
    workerId!: string;

    @Type(() => Number)
    @IsNumber(
        { maxDecimalPlaces: 2 },
        { message: 'قيمة المصروف يجب أن تكون رقماً صحيحاً' },
    )
    @Min(0.01, { message: 'قيمة المصروف يجب أن تكون أكبر من صفر' })
    amount!: number;

    @IsDateString({}, { message: 'تاريخ المصروف غير صالح' })
    expenseDate!: string;

    @IsOptional()
    @IsString()
    @MaxLength(500)
    note?: string;
}
