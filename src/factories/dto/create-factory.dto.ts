// src/factories/dto/create-factory.dto.ts
import { IsNotEmpty, IsOptional, IsString, Length, MaxLength } from 'class-validator';

export class CreateFactoryDto {
    @IsString()
    @IsNotEmpty({ message: 'اسم المعمل مطلوب' })
    @MaxLength(120)
    name!: string;

    @IsOptional()
    @IsString()
    @Length(3, 3, { message: 'رمز العملة يجب أن يكون 3 أحرف مثل YER أو SAR' })
    currency?: string;
}
