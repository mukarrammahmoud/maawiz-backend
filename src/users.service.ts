import { Injectable } from "@nestjs/common";

import { PrismaService } from "./prisma.service.js";

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) { }

  async findAll() {
    const users = this.prisma.user.findMany({
      take: 10,
      orderBy: {
        createdAt: "desc",
      },
    });
    if (await users) {
      return { message: 'error' }
    }
    return users
  }
}
