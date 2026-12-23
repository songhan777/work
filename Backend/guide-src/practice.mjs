const drill = `const { api } = require('./local.cjs')
const token = require('./token.cjs')
const { randomUUID } = require('node:crypto')
const { setTimeout: wait } = require('node:timers/promises')
const assert = require('node:assert/strict')
const { PrismaClient } = require('@prisma/client')
// 只允许两个短时实验窗口，避免意外设置过大的锁等待。
const holdMs = Number(process.argv[2] ?? 800)
assert.ok([400, 800].includes(holdMs), '实验窗口只能是 400 或 800 毫秒')
const offsets = holdMs === 800 ? [150, 350, 600] : [100, 200, 300]

// 只约束演练脚本自己的连接。API 使用独立连接池。
const url = new URL(process.env.DATABASE_URL)
for (const k of ['connect_timeout', 'pool_timeout', 'socket_timeout'])
  url.searchParams.set(k, '3')
url.searchParams.set('connection_limit', '1')
const db = new PrismaClient({ datasourceUrl: url.href })
const sku = 'LOCK-' + randomUUID().slice(0, 12)
const headers = { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }

async function order(phase) {
  const key = randomUUID()
  const start = performance.now()
  const r = await fetch(api + '/orders', {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(6000),
    headers: { ...headers, 'Idempotency-Key': key },
    body: JSON.stringify({ sku, qty: 1 })
  })
  const text = await r.text()
  const ms = Math.round(performance.now() - start)
  const requestId = r.headers.get('x-request-id')
  console.log(phase, r.status, ms + ' ms', requestId)
  assert.equal(r.status, 201)
  assert.ok(requestId)
  const body = JSON.parse(text)
  assert.equal(body.sku, sku)
  assert.equal(body.idempotencyKey, key)
  return { id: body.id, key, ms }
}

async function run() {
  console.log('本轮商品', sku)
  await db.product.create({ data: { sku, title: '锁等待实验', priceCents: 2500, stock: 3 } })
  const before = await order('正常')
  let pending, result, sample, elapsed
  try {
    await db.$transaction(async tx => {
      // 只锁新建的那一行，不妨碍订单外键检查，扣库存时才会冲突。
      const rows = await tx.$queryRaw\`SELECT sku FROM "Product"
        WHERE sku = \${sku} FOR NO KEY UPDATE\`
      assert.equal(rows.length, 1)
      const start = performance.now()
      // 先登记异常处理。持锁期间不能等待订单完成，否则双方互等。
      pending = order('持锁').then(value => ({ value }), error => ({ error }))
      for (const offset of offsets) {
        await wait(Math.max(0, offset - (performance.now() - start)))
        const waiting = await tx.$queryRaw\`
          SELECT pg_backend_pid() AS blocker, l.pid AS waiter, l.locktype
          FROM pg_catalog.pg_locks l
          WHERE NOT l.granted AND l.pid <> pg_backend_pid()
            AND pg_backend_pid() = ANY(pg_catalog.pg_blocking_pids(l.pid))
          LIMIT 1\`
        if (waiting.length) { sample = waiting[0]; break }
      }
      await wait(Math.max(0, holdMs - (performance.now() - start)))
      elapsed = Math.round(performance.now() - start)
    }, { maxWait: 2000, timeout: 3000 })
  } finally {
    // 回调结束后事务已提交或回滚，哪怕采样失败也要收回在途请求。
    if (pending) result = await pending
  }
  if ('error' in result) throw result.error
  const after = await order('恢复')
  const rows = await db.order.findMany({ where: { sku }, include: { events: true } })
  const item = await db.product.findUniqueOrThrow({ where: { sku } })
  const keys = new Map([before, result.value, after].map(o => [o.id, o.key]))
  assert.equal(keys.size, 3)
  assert.equal(rows.length, 3)
  assert.equal(item.stock, 0)
  for (const row of rows) {
    assert.equal(row.idempotencyKey, keys.get(row.id))
    assert.equal(row.qty, 1)
    assert.equal(row.totalCents, 2500)
    assert.equal(row.status, 'PENDING')
    assert.deepEqual(row.events.map(e => e.kind), ['OrderCreated'])
    assert.deepEqual(row.events[0].payload, { orderId: row.id, sku, qty: 1 })
  }
  console.log('数据核对通过，3 张订单，库存 0，3 条创建事件')
  console.log('持锁窗口约', elapsed, 'ms，持锁请求比恢复请求多', result.value.ms - after.ms, 'ms')
  if (sample) console.log('捕获阻塞关系', sample)
  else {
    console.warn('未捕获锁等待，原因尚未确认')
    process.exitCode = 2
  }
}

run().finally(() => db.$disconnect()).catch(e => {
  console.error('演练未完成', e.code || e.name, '请按 SKU 核对记录')
  process.exitCode = 1
})`

export default {
  title: '动手演练 · 给一个测试商品加锁，找出慢请求',
  blocks: [
    '下单接口连续返回 201，顾客却说提交时卡了一下。只看错误率会错过这类问题。这个实验让同一件新商品经历正常下单、行锁阻塞、释放后再次下单三个阶段，分别观察客户端耗时、数据库阻塞关系与订单结果。',
    { type: 'note', tone: 'warn', title: '限定独立本地环境', text: '先按[第 3 章](#ch3)启动随包服务并写入种子数据，确认 API 与脚本都连接同一套独立 PostgreSQL 17 实验库，关闭通知与支付扩展。`local.cjs` 只接受 development 或 test 并检查本机地址，无法识别指向远端的本地隧道。不要使用共享库、真实订单、代理转发端口或生产凭据。' },
    { type: 'flow', items: ['创建独立 SKU', '正常下单', '持锁下单并采样', '释放后再次下单', '核对三笔结果'] },
    '保留运行 API 的终端，在项目根目录另开终端运行下面的脚本。它只给随机生成的 LOCK 商品行加锁，不调整数据库设置、不终止连接。每轮保留一件测试商品和对应记录供复查，重跑时生成新 SKU。',
    { type: 'code', file: '终端 · shop-api 根目录', lang: 'bash', text: 'node scripts/lock-drill.cjs' },
    { type: 'code', file: 'scripts/lock-drill.cjs', lang: 'js', text: drill },
    '`FOR NO KEY UPDATE` 允许外键检查取得键共享锁，但会阻止另一事务并发更新库存。脚本在同一个持锁事务内取样，API 走独立连接。回调返回后才等待第二笔请求结束。客户端每次请求设置 6 秒超时，脚本的持锁事务有 3 秒执行时限。这些限制不能取消 API 已经发出的写入。若中断，先按打印的 SKU 核对数据库状态。',
    { type: 'table', heads: ['观察点', '怎么读结果', '下一步'], rows: [
      ['三个请求均为 201', '一并记录毫秒数和请求 ID。首笔可能包含冷启动，持锁与恢复两笔更适合对比。', '按请求 ID 查 API 完成日志，比较服务端耗时与客户端总耗时。'],
      ['捕获阻塞关系', 'blocker 是演练连接，waiter 是等待它的连接。locktype 可能显示 transactionid，行更新冲突经常体现为等待另一事务结束。', '实际故障中先找阻塞者及其事务时长，再看该事务为何迟迟不提交。避免只给 API 扩容。'],
      ['释放后恢复', '持锁请求通常多等接近一个持锁窗口，具体差值受调度和连接建立影响。三个订单 ID 应与库中一致，库存为零，每单各一条创建事件。', '缩短持锁事务，将外部调用移到提交后。若改动后延迟下降，仍须复核库存与事件。'],
      ['未采到阻塞，退出码 2', '三笔数据通过检查，但采样未覆盖等待。可能 API 开始更新时锁已释放。', '核对两端数据库、服务日志和并发连接余量，在空闲本机重跑。不能凭延迟差断定是锁。'],
      ['执行失败，退出码 1', '401 查种子用户和 JWT_SECRET，404 查路由和两端库名。断网或超时要核对提交结果。ERR_ASSERTION 表示响应或库内数据未通过检查。', '先按请求 ID 查日志，再按 SKU 核对幂等键、库存和事件内容。若读取锁视图或调用阻塞函数被拒，请管理员协助观察，不给业务账号提权。']
    ] },
    '复测时固定机器、数据库、并发与版本。运行 `node scripts/lock-drill.cjs 400` 将持锁窗口从默认的 800 毫秒缩短为 400 毫秒，脚本会相应提前采样。两个窗口各跑三轮，交替执行，比较持锁与恢复请求耗时差的中位数，判断等待是否随临界区缩短而减少。这个实验用来观察机制，不能代表 P95、P99 或生产容量。负载验证见[第 10 章](#ch10)。',
    { type:'table', heads:['本机实测 · 锁窗口','持锁请求耗时','恢复请求耗时','逐轮差值的中位数'],rows:[
      ['800 ms','807、817、815 ms','7、6、7 ms','808 ms'],
      ['400 ms','409、405、412 ms','7、6、8 ms','402 ms']
    ]},
    '这两组为 Windows 本机 Node.js 24 与 PostgreSQL 17 的实测，使用回环网络，每轮一个新商品、一个持锁连接。两组交替进行，6 轮均捕获阻塞关系，18 笔订单均返回 201。每轮结束库存为 0、订单和创建事件各 3 条。第一组逐轮相减得到 800、811、808 ms，排序后中位数为 808 ms。第二组差值为 402、399、404 ms，中位数为 402 ms。缩短持锁时间后额外等待随之减少，真实业务仍需根据追踪确认能移出事务的是哪一步。',
    '参考 PostgreSQL 17 的[行锁冲突表](https://www.postgresql.org/docs/17/explicit-locking.html)、[锁视图](https://www.postgresql.org/docs/17/view-pg-locks.html)与[阻塞会话函数](https://www.postgresql.org/docs/17/functions-info.html)。'
  ]
}
