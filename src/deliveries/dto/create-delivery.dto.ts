import { Type } from 'class-transformer';
import {
    IsDateString,
    IsInt,
    IsOptional,
    IsString,
    IsUUID,
    MaxLength,
    Min,
} from 'class-validator';

export class CreateDeliveryDto {
    @IsUUID()
    categoryId!: string;

    @Type(() => Number)
    @IsInt({ message: 'الكمية يجب أن تكون عدداً صحيحاً' })
    @Min(1, { message: 'الكمية يجب أن تكون 1 على الأقل' })
    quantity!: number;

    @IsDateString({}, { message: 'تاريخ التسليم غير صالح' })
    deliveryDate!: string;

    @IsOptional()
    @IsUUID()
    workerId?: string;
}
