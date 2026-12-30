import { Type } from 'class-transformer';
import {
    IsNotEmpty,
    IsNumber,
    IsOptional,
    IsString,
    MaxLength,
    Min,
} from 'class-validator';

export class CreateCategoryDto {
    @IsString()
    @IsNotEmpty({ message: 'اسم الصنف مطلوب' })
    @MaxLength(120)
    name!: string;

    @Type(() => Number)
    @IsNumber({ maxDecimalPlaces: 2 }, { message: 'السعر يجب أن يكون رقماً صحيحاً' })
    @Min(0, { message: 'السعر لا يمكن أن يكون سالباً' })
    currentPrice!: number;

    @IsOptional()
    @IsString()
    @MaxLength(500)
    note?: string;
}
