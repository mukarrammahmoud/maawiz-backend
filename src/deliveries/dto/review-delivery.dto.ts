import { Type } from 'class-transformer';
import {
    IsEnum,
    IsNumber,
    IsOptional,
    IsString,
    MaxLength,
    Min,
} from 'class-validator';
import { DeliveryStatus } from '../../generated/prisma/client.js';

export class ReviewDeliveryDto {
    @IsEnum(DeliveryStatus, { message: 'حالة المراجعة غير صالحة' })
    status!: DeliveryStatus;

    @IsOptional()
    @Type(() => Number)
    @IsNumber(
        { maxDecimalPlaces: 2 },
        { message: 'السعر المعدّل يجب أن يكون رقماً صحيحاً' },
    )
    @Min(0, { message: 'السعر المعدّل لا يمكن أن يكون سالباً' })
    adjustedUnitPrice?: number;

    @IsOptional()
    @IsString()
    @MaxLength(500)
    defectNote?: string;
}
