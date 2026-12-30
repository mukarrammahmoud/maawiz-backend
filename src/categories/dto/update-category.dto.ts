import { Type } from 'class-transformer';
import {
    IsBoolean,
    IsEnum,
    IsNumber,
    IsOptional,
    IsString,
    MaxLength,
    Min,
} from 'class-validator';
import { PriceChangeMode } from '../../generated/prisma/client.js';

export class UpdateCategoryDto {
    @IsOptional()
    @IsString()
    @MaxLength(120)
    name?: string;

    @IsOptional()
    @Type(() => Number)
    @IsNumber({ maxDecimalPlaces: 2 }, { message: 'السعر يجب أن يكون رقماً صحيحاً' })
    @Min(0, { message: 'السعر لا يمكن أن يكون سالباً' })
    currentPrice?: number;

    @IsOptional()
    @IsEnum(PriceChangeMode)
    mode?: PriceChangeMode;

    @IsOptional()
    @IsString()
    @MaxLength(500)
    note?: string;

    @IsOptional()
    @IsBoolean()
    isActive?: boolean;
}
