import type { Role } from "../../generated/prisma/enums";

export interface JwtPayload {
    sub: string;
    phone: string;
    role: Role;
    factoryId: string | null;
}