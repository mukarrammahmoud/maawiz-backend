import { Type } from 'class-transformer';
import { IsNumber, Min } from 'class-validator';

export class PreviewPriceImpactDto {
    @Type(() => Number)
    @IsNumber(
        { maxDecimalPlaces: 2 },
        { message: 'السعر المقترح يجب أن يكون رقماً صحيحاً' },
    )
    @Min(0, { message: 'السعر المقترح لا يمكن أن يكون سالباً' })
    proposedPrice!: number;
}
