import { Injectable, OnApplicationShutdown } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class Db extends PrismaClient implements OnApplicationShutdown {
  // 在 HTTP 连接关闭后再释放连接池，避免中断仍在执行的请求。
  async onApplicationShutdown() { await this.$disconnect(); }
}
