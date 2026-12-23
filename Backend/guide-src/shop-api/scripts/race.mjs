import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import local from './local.cjs';
import token from './token.cjs';

// 限定本地实验。每次创建新规格，保留本轮结果供查验。
const { api } = local;
const db = new PrismaClient();
const sku = 'RACE-' + randomUUID().slice(0, 8);

async function place() {
  const response = await fetch(api + '/orders', {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(10000),
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + token,
      'Idempotency-Key': randomUUID() // 两次独立购买
    },
    body: JSON.stringify({ sku, qty: 1 })
  });
  return { status: response.status, body: await response.json() };
}

try {
  await db.product.create({
    data: { sku, title: '并发实验', priceCents: 2500, stock: 1 }
  });
  console.log('测试商品', sku);
  const replies = await Promise.all([place(), place()]);
  const statuses = replies.map(r => r.status).sort((a, b) => a - b);
  assert.deepEqual(statuses, [201, 409]);

  // 同时检查 HTTP 结果和事务提交后的持久化结果。
  const item = await db.product.findUniqueOrThrow({ where: { sku } });
  const orders = await db.order.findMany({
    where: { sku }, include: { events: true }
  });
  assert.equal(item.stock, 0);
  assert.equal(orders.length, 1);
  assert.equal(orders[0].id, replies.find(r => r.status === 201).body.id);
  assert.equal(orders[0].totalCents, 2500);
  assert.equal(orders[0].events.length, 1);
  assert.equal(orders[0].events[0].kind, 'OrderCreated');
  console.log('通过：1 笔成交，1 次冲突，库存 0，创建事件 1 条');
} finally {
  await db.$disconnect();
}
