// src/factories/dto/update-factory.dto.ts
import { IsBoolean, IsOptional, IsString, Length, MaxLength } from 'class-validator';

export class UpdateFactoryDto {
    @IsOptional()
    @IsString()
    @MaxLength(120)
    name?: string;

    @IsOptional()
    @IsString()
    @Length(3, 3)
    currency?: string;

    @IsOptional()
    @IsBoolean()
    isActive?: boolean;
}
