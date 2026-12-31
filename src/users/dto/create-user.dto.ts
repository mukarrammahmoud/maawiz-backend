// src/users/dto/create-user.dto.ts
import { IsEnum, IsNotEmpty, IsOptional, IsString, IsUUID, MinLength } from 'class-validator';
import { Role } from '../../generated/prisma/client.js';

export class CreateUserDto {
    @IsString()
    @IsNotEmpty({ message: 'الاسم مطلوب' })
    name!: string;

    @IsString()
    @IsNotEmpty({ message: 'رقم الهاتف مطلوب' })
    phone!: string;

    @IsString()
    @MinLength(6, { message: 'كلمة المرور يجب أن تكون 6 أحرف على الأقل' })
    password!: string;

    @IsEnum(Role)
    role!: Role;

    @IsOptional()
    @IsUUID()
    factoryId?: string;
}
