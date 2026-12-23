import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { IsInt, Matches, Max, Min } from 'class-validator';
import { Db } from './db';

// 分开选择详情和创建结果。以后新增的数据库字段不会自动暴露给客户端。
const detailFields = {
  id: true, sku: true, qty: true, totalCents: true, status: true, createdAt: true
} as const;
const receiptFields = { ...detailFields, idempotencyKey: true } as const;

export class CreateOrderDto {
  @Matches(/^[a-zA-Z0-9_-]{1,40}$/) sku!: string;
  @IsInt() @Min(1) @Max(50) qty!: number;
}

@Injectable()
export class OrdersService {
  constructor(private readonly db: Db) {}

  async getMine(userId: string, id: string) {
    const order = await this.db.order.findFirst({
      where: { id, userId }, select: detailFields
    });
    if (!order) throw new NotFoundException('订单不存在');
    return order;
  }

  async create(userId: string, key: string, dto: CreateOrderDto) {
    const { sku, qty } = dto;
    try {
      return await this.db.$transaction(async tx => {
        const p = await tx.product.findUnique({ where: { sku } });
        if (!p) throw new NotFoundException('商品不存在');
        // 由服务端定价。先占唯一键，重复请求不会再次扣减。
        const order = await tx.order.create({ select: receiptFields, data: {
          userId, sku, qty, totalCents: p.priceCents * qty, idempotencyKey: key
        } });
        // 同一条 SQL 同时检查库存和价格。若价格刚发生变化，要求重新确认。
        const changed = await tx.product.updateMany({
          where: { sku, stock: { gte: qty }, priceCents: p.priceCents },
          data: { stock: { decrement: qty } }
        });
        if (changed.count !== 1) throw new ConflictException('库存不足或价格已变');
        await tx.outbox.create({ data: {
          orderId: order.id, kind: 'OrderCreated',
          payload: { orderId: order.id, sku, qty }
        } });
        return order;
      });
    } catch (e) {
      // 回滚后查已提交的购买意图。即使把 SKU 改成不存在的值，也要识别键冲突。
      const duplicate = e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === 'P2002';
      if (!duplicate && !(e instanceof NotFoundException)) throw e;
      const prior = await this.db.order.findUnique({
        select: receiptFields,
        where: { userId_idempotencyKey: { userId, idempotencyKey: key } }
      });
      if (!prior) throw e;
      if (prior.sku !== sku || prior.qty !== qty)
        throw new ConflictException('同一幂等键的请求内容不同');
      return prior;
    }
  }
}
