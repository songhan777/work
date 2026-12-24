const {test} = require('node:test');
const assert = require('node:assert/strict');
const {randomUUID} = require('node:crypto');
const {api} = require('./local.cjs');
const token = require('./token.cjs');
const db = new (require('@prisma/client').PrismaClient)();
test('重复提交只产生一份订单和一份事件', async () => {
  const key = randomUUID(), sku = 'TEST-' + randomUUID().slice(0,12);
  const url = api + '/orders';
  const send = (qty, k = key, auth = token, product = sku, extra = {}) => fetch(url, {
    method:'POST', redirect:'error', signal:AbortSignal.timeout(8000),
    headers:{'Content-Type':'application/json','Idempotency-Key':k,
      Authorization:'Bearer '+auth}, body:JSON.stringify({sku:product,qty,...extra})
  });
  try {
    await db.product.create({data:{sku,priceCents:2500,title:'测试',stock:3}});
    assert.equal((await send(1,key,'invalid')).status,401);
    // JSON.stringify 忽略值为 undefined 的属性，分别验证缺少 qty 和 sku。
    for (const value of [0, -1, 51, 1.5, '1', null, undefined])
      assert.equal((await send(value)).status,400);
    assert.equal((await send(1,key,token,sku,{sku:undefined})).status,400);
    assert.equal((await send(1,'short')).status,400);
    assert.equal((await send(1,key,token,sku,{totalCents:1})).status,400);
    const jwt = new (require('@nestjs/jwt').JwtService)({secret:process.env.JWT_SECRET});
    const missingUser = jwt.sign({sub:randomUUID()},
      {algorithm:'HS256',issuer:'shop-api',audience:'shop-web',expiresIn:'1m'});
    assert.equal((await send(1,key,missingUser)).status,401);
    const data = await Promise.all([send(2),send(2)]);
    assert.deepEqual(data.map(r=>r.status), [201,201]);
    const [a,b] = await Promise.all(data.map(r=>r.json()));
    assert.equal(a.id,b.id);
    assert.equal(a.totalCents,5000);
    assert.equal(a.status,'PENDING');
    assert.ok(data[0].headers.get('X-Request-Id'));
    assert.notEqual(data[0].headers.get('X-Request-Id'),data[1].headers.get('X-Request-Id'));
    assert.equal((await send(1)).status,409);
    assert.equal((await send(2,key,token,'NO-'+sku)).status,409);
    assert.equal((await send(2,randomUUID(),token,'NO-'+sku)).status,404);
    assert.equal((await send(2,randomUUID())).status,409);
    assert.equal((await db.product.findUniqueOrThrow({where:{sku}})).stock,1);
    assert.equal(await db.order.count({where:{sku}}),1);
    const events = await db.outbox.findMany({
      where: { orderId: a.id },
      select: { kind: true, payload: true }
    });
    assert.deepEqual(events, [{
      kind: 'OrderCreated',
      payload: { orderId: a.id, sku, qty: 2 }
    }]);
  } finally { await db.$disconnect(); }
});
