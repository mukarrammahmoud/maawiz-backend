import { Injectable } from "@nestjs/common";

import { PrismaService } from "./prisma.service.js";

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) { }

  async findAll() {
    const users = await this.prisma.user.findMany({
      orderBy: {
        createdAt: "desc",
      },
    });
    if (users.length === 0) {
      return { message: "No users found", data: [] };
    }

    return users
  }
}
