// 仅在独立本机实验库中运行，API 和测试脚本应连接同一库。无需种子账号。
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { api } = require('./local.cjs');
const { JwtService } = require('@nestjs/jwt');
const { PrismaClient } = require('@prisma/client');

const jwt = new JwtService({ secret: process.env.JWT_SECRET });
const issue = (sub, options = {}) => jwt.sign({ sub, role: 'USER' }, {
  algorithm: 'HS256', issuer: 'shop-api', audience: 'shop-web', expiresIn: '2m', ...options
});
const fields = ['id', 'sku', 'qty', 'totalCents', 'status', 'createdAt'];

test('订单安全回归 · 两个本机实验账号', async t => {
  const db = new PrismaClient();
  const ids = [randomUUID(), randomUUID()];
  const sku = 'SEC-' + randomUUID(), key = randomUUID();
  const [alice, bob] = ids.map(id => issue(id));
  const where = { sku, userId: { in: ids } };

  async function request(path, token, expected, body) {
    const headers = token ? { Authorization: 'Bearer ' + token } : {};
    if (body) Object.assign(headers, { 'Content-Type': 'application/json', 'Idempotency-Key': key });
    const r = await fetch(api + '/orders' + path, {
      method: body ? 'POST' : 'GET', headers, body: JSON.stringify(body),
      redirect: 'error', signal: AbortSignal.timeout(8000)
    });
    assert.equal(r.status, expected);
    assert.equal(r.headers.get('cache-control'), 'no-store');
    if (expected === 401) assert.equal(r.headers.get('www-authenticate'), 'Bearer');
    const data = await r.json().catch(() => { throw Error('预期 JSON 响应'); });
    if (r.ok) {
      const allowed = body ? [...fields, 'idempotencyKey'] : [...fields];
      assert.deepEqual(Object.keys(data).sort(), allowed.sort());
      if (body) assert.equal(data.idempotencyKey, key);
    }
    return data;
  }
  const buy = (token, status, extra = {}) =>
    request('', token, status, { sku, qty: 1, ...extra });
  const read = (id, token, status) => request('/' + id, token, status);
  const stock = async () => (await db.product.findUniqueOrThrow({ where: { sku } })).stock;

  let prepared = false;
  try {
    await db.$transaction([
      db.user.createMany({ data: ids.map(id => ({
        id, email: id + '@example.test', passwordHash: '!DISABLED!'
      })) }),
      db.product.create({ data: { sku, title: '安全回归', priceCents: 2500, stock: 4 } })
    ]);
    prepared = true;

    await t.test('过期或身份不符返回 401，非法字段返回 400，库内无副作用', async () => {
      await buy(null, 401);
      await buy(issue(ids[0], { expiresIn: -60 }), 401);
      await buy(issue(ids[0], { issuer: 'other-lab' }), 401);
      await buy(issue(ids[0], { audience: 'other-client' }), 401);
      await buy(issue(randomUUID()), 401);
      await buy(issue('not-a-uuid'), 401);
      const noExpiry = jwt.sign({ sub: ids[0] }, {
        algorithm: 'HS256', issuer: 'shop-api', audience: 'shop-web'
      });
      await buy(noExpiry, 401);
      await buy(alice, 400, { userId: ids[1] });
      await buy(alice, 400, { totalCents: 1 });
      await buy(alice, 400, { qty: 0 });
      assert.equal(await stock(), 4);
      assert.equal(await db.order.count({ where: { sku } }), 0);
      assert.equal(await db.outbox.count({ where: { order: { sku } } }), 0);
    });

    const a = await buy(alice, 201), b = await buy(bob, 201);
    await t.test('同键按用户隔离，重放不重扣，改量返回 409', async () => {
      assert.notEqual(a.id, b.id);
      assert.deepEqual(await buy(alice, 201), a);
      assert.deepEqual(await buy(bob, 201), b);
      await buy(alice, 409, { qty: 2 });
    });

    await t.test('四种身份 × 四类订单，核对状态码、完整响应与缓存头', async () => {
      const missingId = randomUUID();
      assert.equal(await db.order.count({ where: { id: missingId } }), 0);
      const paths = [a.id, b.id, missingId, 'not-a-uuid'];
      const expired = issue(ids[0], { expiresIn: -60 });
      for (const [token, expected] of [
        [alice,   [200, 404, 404, 400]],
        [bob,     [404, 200, 404, 400]],
        [null,    [401, 401, 401, 401]],
        [expired, [401, 401, 401, 401]]
      ]) {
        for (const [i, status] of expected.entries()) {
          const data = await read(paths[i], token, status);
          if (status === 404) {
            assert.deepEqual(data, {
              message: '订单不存在', error: 'Not Found', statusCode: 404
            });
          } else if (status === 200) {
            const row = await db.order.findUniqueOrThrow({ where: { id: paths[i] } });
            assert.equal(row.userId, ids[i]);
            assert.equal(row.idempotencyKey, key);
            assert.deepEqual(data, {
              id: paths[i], sku, qty: 1, totalCents: 2500, status: 'PENDING',
              createdAt: row.createdAt.toISOString()
            });
            assert.deepEqual({ ...data, idempotencyKey: key }, [a, b][i]);
          }
        }
      }
    });

    await t.test('两次成交只扣两件，每张订单各有一条创建事件', async () => {
      assert.equal(await stock(), 2);
      assert.equal(await db.order.count({ where: { sku } }), 2);
      for (const orderId of [a.id, b.id]) {
        const events = await db.outbox.findMany({ where: { orderId }, select: { kind: true } });
        assert.deepEqual(events, [{ kind: 'OrderCreated' }]);
      }
    });
  } finally {
    try {
      if (prepared) await db.$transaction(async tx => {
        await tx.outbox.deleteMany({ where: { order: where } });
        await tx.order.deleteMany({ where });
        await tx.product.delete({ where: { sku } });
        assert.equal((await tx.user.deleteMany({ where: { id: { in: ids } } })).count, 2);
        assert.equal(await tx.order.count({ where }), 0);
      });
    } finally { await db.$disconnect(); }
  }
});
