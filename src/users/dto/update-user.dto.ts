// src/users/dto/update-user.dto.ts
import { IsBoolean, IsEnum, IsOptional, IsString } from 'class-validator';
import { Role } from '../../generated/prisma/client.js';

export class UpdateUserDto {
    @IsOptional()
    @IsString()
    name?: string;

    @IsOptional()
    @IsEnum(Role)
    role?: Role;

    @IsOptional()
    @IsBoolean()
    isActive?: boolean;
}
