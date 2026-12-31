// src/users/dto/assign-factory.dto.ts
import { IsEnum, IsUUID } from 'class-validator';
import { Role } from '../../generated/prisma/client.js';

export class AssignFactoryDto {
    @IsUUID()
    factoryId!: string;

    @IsEnum(Role)
    role!: Role;
}
