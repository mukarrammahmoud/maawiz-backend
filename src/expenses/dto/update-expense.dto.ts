import { Type } from 'class-transformer';
import {
    IsDateString,
    IsNumber,
    IsOptional,
    IsString,
    MaxLength,
    Min,
} from 'class-validator';

export class UpdateExpenseDto {
    @IsOptional()
    @Type(() => Number)
    @IsNumber(
        { maxDecimalPlaces: 2 },
        { message: 'قيمة المصروف يجب أن تكون رقماً صحيحاً' },
    )
    @Min(0.01, { message: 'قيمة المصروف يجب أن تكون أكبر من صفر' })
    amount?: number;

    @IsOptional()
    @IsDateString({}, { message: 'تاريخ المصروف غير صالح' })
    expenseDate?: string;

    @IsOptional()
    @IsString()
    @MaxLength(500)
    note?: string;
}
