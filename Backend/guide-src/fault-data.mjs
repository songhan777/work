const code = (lang, file, text) => ({ type: 'code', lang, file, text })
const table = (heads, ...rows) => ({ type: 'table', heads, rows })
const note = (title, text) => ({ type: 'note', tone: 'warn', title, text })

const slowHistory = {
  title: '接口响应慢 · 订单历史越翻越慢',
  blocks: [
    '模拟事件中，10:00–10:05 共收到 3,000 次订单列表请求，首屏入口 P95 只有 58 ms，第 5,001 页的 600 次请求全部返回 200，入口 P95 却达到 910 ms。客服反馈导出工具翻到旧订单时越来越慢，同期下单正常。',
    { type: 'fig', id: 'caseapi' },
    '**第一步，按页深分组。** 场景假定已扩展受鉴权保护的 `GET /orders` 列表，每页 20 条。随包服务提供下单、本人订单详情和健康检查，分页列表需要另外实现。先核对入口的请求量、超时和非 200 响应，再按请求 ID 关联[应用日志](#s13-2)与数据库追踪。若缺失的是最慢的那批请求，先查网关超时和提前断开。',
    '在受控 Linux 分析机上，将这 5 分钟发起的请求收齐后导出为 `history.ndjson`，每个请求一行 JSON。使用应用的 status、durationMs，补入入口总耗时 edgeMs、列表 SQL 执行耗时 sqlMs 和页深分组 pageBand（first 或 deep）。三项耗时均为毫秒，sqlMs 单独计时，不含取连接的等待。只导出这些字段，排除原始 URL、用户和游标。以下命令使用 Node.js 24。',
    code('bash', 'Linux · 按页深比较入口、应用和 SQL 的 P95', `node --input-type=module <<'JS'
import { readFileSync } from 'node:fs'
const rows = readFileSync('history.ndjson', 'utf8').trim().split(/\\r?\\n/).map(s => JSON.parse(s))
for (const band of ['first', 'deep']) {
  const group = rows.filter(r => r.pageBand === band && String(r.status) === '200')
  const p95 = key => {
    const a = group.map(r => r[key])
    if (!a.length || a.some(v => !Number.isFinite(v) || v < 0)) throw Error(band + '/' + key)
    a.sort((x, y) => x - y)
    return a[Math.ceil(a.length * 0.95) - 1]
  }
  console.log(band, group.length, p95('edgeMs'), p95('durationMs'), p95('sqlMs'))
}
JS`),
    '输出依次为分组、样本数、入口 P95、应用 P95、SQL P95。模拟深页输出 `deep 600 910 887 842`。三列分位数可能来自不同请求，不能相减推算各段耗时。沿同一条慢请求的追踪复核，本例入口 941 ms、应用 917 ms，其中一条订单查询用了 866 ms。',
    table(['同一请求的证据', '接下来查什么', '决定'],
      ['入口慢，应用很快', '核对上游连接、代理排队、重试次数和响应大小', '若等待集中在入口，先查路由与实例健康'],
      ['应用慢，SQL 执行快', '看取连接、事件循环、逐行查商品的次数及序列化时间', '取连接占大头转[连接池案例](#s17-4)。SQL 次数随页大小增长时先合并查询'],
      ['仅深页的一条 SQL 很慢', '核对阻塞、排序和实际扫描行数', '有锁先追阻塞者。没有阻塞且扫描量随页码增长，比较两种分页计划']),
    note('先保护在线下单', '暂停导出工具的并发预取，限制深页请求并发，保留首屏和按订单号查询。限制命中时明确提示延后导出，不能把被拒绝的页返回成空列表。若延迟未回落，继续检查共享库与连接池。'),
    '**第二步，验证旧查询到底读了多少行。** 仅在隔离、可丢弃的 PostgreSQL 17 测试副本上执行。使用有代表性的固定快照，同一测试用户至少有 100,020 笔订单，已建[第 7 章三列索引](#s7-2)。示例用种子用户，实际执行时按测试数据替换。最小实验的几张订单无法重现这个现象。[EXPLAIN ANALYZE](https://www.postgresql.org/docs/17/using-explain.html) 会执行查询，先用普通 EXPLAIN 估算开销。',
    '**没有大表时也能验证。** 随包的 `examples/runbooks/history-lab.sql` 会在新连接中生成 100,050 行临时数据，包含相同毫秒的订单。它创建临时索引，输出两种执行计划，逐个比较 20 个 ID 及其顺序，最后回滚。在临时库用 psql 执行下列命令。事先用本机授权方式配置登录，按实际情况更换端口、角色与库名。',
    code('bash', '本机独立 PostgreSQL 17 · 在项目根目录运行', `psql -X -h 127.0.0.1 -p 55432 -U shop -d shop -v ON_ERROR_STOP=1 -f examples/runbooks/history-lab.sql`),
    '预期看到 `PASS: same 20 IDs in order`。本机另用随包表结构和 100,050 笔合成订单实测，两个索引扫描节点分别输出 100,020 行和 20 行，返回 ID 与顺序一致。此结果只验证查询机制。若要在已有实验快照里逐步排查，按下面三条语句执行。',
    code('sql', 'db/history-offset.sql', `EXPLAIN (ANALYZE, BUFFERS)
SELECT id, status, "createdAt", "totalCents"
FROM "Order"
WHERE "userId" = '00000000-0000-4000-8000-000000000001'
ORDER BY "createdAt" DESC, id DESC
LIMIT 20 OFFSET 100000;`),
    '从顶层 Limit 往下看。本例有序索引扫描的 `actual rows=100020 loops=1`，顶层只返回 20 行。[OFFSET 跳过的行仍需计算](https://www.postgresql.org/docs/17/queries-limit.html)。若出现全表扫描或磁盘排序，先检查索引定义、统计信息及筛选条件。不要把顶层的 20 行当作扫描成本。',
    '**第三步，用相同位置的游标复测。** 第 5,000 页末条是第 100,000 条。下面只为重现实验取一次边界，记录完整时间、毫秒、时区和 UUID。若没有结果，检查测试用户和数据量。线上由前一页响应提供游标。',
    code('sql', 'db/history-boundary.sql', `SELECT "createdAt", id
FROM "Order"
WHERE "userId" = '00000000-0000-4000-8000-000000000001'
ORDER BY "createdAt" DESC, id DESC
LIMIT 1 OFFSET 99999;`),
    '把下面的时间和 UUID 换成上一步取得的边界，用户、排序和页大小保持不变。',
    code('sql', 'db/history-cursor.sql', `EXPLAIN (ANALYZE, BUFFERS)
SELECT id, status, "createdAt", "totalCents"
FROM "Order"
WHERE "userId" = '00000000-0000-4000-8000-000000000001'
  AND ("createdAt", id) <
    (TIMESTAMPTZ '2026-10-01 12:00:00.123+00',
     UUID '00000000-0000-4000-8000-000000000002')
ORDER BY "createdAt" DESC, id DESC
LIMIT 20;`),
    '核对 Index Cond 是否包含用户和[双列边界](https://www.postgresql.org/docs/17/functions-comparisons.html#ROW-WISE-COMPARISON)。本例扫描节点输出降为 20 行，缓冲块访问也下降。若边界只出现在 Filter 且过滤行数仍大，检查类型转换和索引列顺序。分别去掉两条分页语句的 EXPLAIN 行，在同一静态快照上逐个比较返回 ID 和顺序，另测时间相同、末页不足 20 条与空页。',
    '**上线与回退。** 按用户灰度启用“下一页”，服务端校验游标格式、排序与筛选范围，使用参数化查询，用户 ID 始终取自已验证身份。游标适合顺序浏览，需要任意跳页的旧客户端保留受限入口。发现跨用户数据立即关闭受影响入口并排查授权。若出现漏单、重复或写入回退，关闭新分页开关，保留深页限流，旧客户端从首屏重新获取列表。',
    '**复测口径。** A 用旧查询，B 使用预先记录的等价游标。固定快照、索引、实例和预热步骤，分别以每秒 10 次运行 5 分钟，每秒 8 次首屏、2 次相同位置的深页请求，关闭自动重试。两组均按发起批次收齐响应，入口 P95 只统计 200。下表是模拟结果，验收另要求 3,000 次请求全部成功。',
    table(['同负载对照', '修复前', '修复后', '示例验收条件'],
      ['深页入口 P95 · 600 次', '910 ms', '72 ms', '≤ 150 ms'],
      ['首屏入口 P95 · 2,400 次', '58 ms', '59 ms', '≤ 100 ms'],
      ['深页单次有序索引扫描输出 · loops=1', '100,020 行', '20 行', '边界进入索引条件，读够 20 行即停止'],
      ['深页与基准 ID 序列不一致的请求', '0 / 600', '0 / 600', '0 次，另验跨账号访问被拒绝'])
  ]
}

const poolStarvation = {
  title: '连接池耗尽 · 后台刷新挤占下单连接',
  blocks: [
    '模拟事件中，11:00–11:05 灰度实例收到了 3,000 次下单请求，其中 120 次在鉴权查库时出现 P2024，返回 500，占 4%。同一数据库上的稳定实例没有这类错误。灰度实例每隔 15 秒启动一轮商品摘要刷新。',
    { type: 'fig', id: 'casepool' },
    '**第一步，定位哪个池、哪段调用先失败。** 本例使用 Prisma 6 默认引擎，API 和新增的刷新任务共用一个 Db。灰度进程直连 PostgreSQL，连接参数为 `connection_limit=10&pool_timeout=1&application_name=shop-api-a`。按[连接池工作方式](https://www.prisma.io/docs/orm/v6/prisma-client/setup-and-configuration/databases-connections/connection-pool)，P2024 表示在池中等连接超时。此处等了 1 秒，鉴权查询还没交给数据库。不要把数据库错误改成登录失败。',
    '按请求 ID 关联[请求日志](#s13-2)与服务端异常。将这个窗口所有实例的 POST /orders 完成记录导出到 `orders.ndjson`，每个请求一行。另补实例名 instance、异常码 dbCode 和发生阶段 phase，鉴权阶段约定为 auth。成功时后两项可为空。最小项目未自动输出这三个字段，需在采集或错误处理时补齐，不记录整个异常、连接串或令牌。',
    code('bash', 'Linux · 按实例统计鉴权取连接超时的请求数', `node --input-type=module <<'JS'
import { readFileSync } from 'node:fs'
const counts = new Map()
for (const line of readFileSync('orders.ndjson', 'utf8').trim().split(/\\r?\\n/)) {
  const r = JSON.parse(line)
  if (!r.instance || !r.requestId) throw Error('missing instance or requestId')
  const ids = counts.get(r.instance) ?? { all: new Set(), failed: new Set() }
  ids.all.add(r.requestId)
  if (r.dbCode === 'P2024' && r.phase === 'auth') ids.failed.add(r.requestId)
  counts.set(r.instance, ids)
}
for (const [name, ids] of counts) console.log(name, ids.all.size, ids.failed.size)
JS`),
    '模拟输出 `shop-api-a 3000 120`。回看这些请求的发生时间，对齐批次启动、池中繁忙连接数和排队数。若错误在交互式事务开始或执行时出现，另查 maxWait、timeout 和实际错误码。若数据库拒绝新连接，先查集群与角色配额。每个 HTTP 请求只计一次，后台任务自己的失败单独统计。',
    note('先止损并保留恢复路径', '暂停灰度和新一轮刷新，保留待处理清单与断点，让已在途查询收尾。关闭调用方无界重试，给交易请求留出容量。确认旧实例和数据库有余量后再转移流量。暂时过载可按约定返回 503。超时订单先查结果，重试沿用原购买键。'),
    '**第二步，对照数据库全局容量和单进程占用。** 在故障发生时用已授权的独立只读连接留样，止损后用相同查询复查。以下适用于 PostgreSQL 17，第一条看整个数据库集群的客户端会话，第二条限定当前库和该实例。把实例名换成连接实际配置的 [application_name](https://www.prisma.io/docs/orm/v6/overview/databases/postgresql)。若已摘流，优先查故障窗口留存的监控，避免为取样重新打开问题任务。',
    code('sql', 'db/pool-capacity.sql', `SELECT current_setting('max_connections')::int AS max_slots,
       current_setting('reserved_connections')::int AS reserved,
       current_setting('superuser_reserved_connections')::int AS super_reserved,
       count(*) FILTER (WHERE backend_type = 'client backend') AS clients,
       count(*) FILTER (WHERE backend_type IS NULL) AS hidden_type
FROM pg_stat_activity;`),
    '模拟快照为 100、0、3、56、0，包含排查连接。当前没有逼近[数据库连接上限](https://www.postgresql.org/docs/17/runtime-config-connection.html)。这组数字只用于判断压力，还需核对数据库、角色、代理限额和[运维预留预算](#s7-3)。若类型或状态不可见，使用已有监控或请数据库值班人核实，不能把不可见的会话算成空闲。',
    code('sql', 'db/pool-sessions.sql', `SELECT pid, state, wait_event_type, wait_event,
       extract(epoch FROM statement_timestamp() - xact_start)::double precision AS tx_s,
       pg_blocking_pids(pid) AS blocked_by
FROM pg_stat_activity
WHERE datname = current_database()
  AND application_name = 'shop-api-a'
  AND pid <> pg_backend_pid()
ORDER BY xact_start NULLS LAST, pid;`),
    '开启自动提交，在刷新前、峰值时和暂停后分别取样。[活动视图](https://www.postgresql.org/docs/17/monitoring-stats.html)只能看到已连接的会话，等待从应用池取得连接的请求不会单列。tx_s 是以秒计的事务年龄。空闲连接仍可驻留，暂停后总连接数保持 10 条也可能正常。若使用连接代理，还要在代理侧核对客户端和服务端两个池。',
    table(['证据分支', '下一步判断', '处理动作'],
      ['多个实例同时失败，集群接近上限', '按应用名查进程数、滚动更新重叠副本和每进程 PrismaClient 数', '先暂停扩容和非必要任务，重算总预算，避免全量重启引发重连高峰'],
      ['多行等待 Lock，blocked_by 包含相同 PID', '沿[阻塞链](#s13-4)查持锁事务，核实是否在事务内等待外部服务', '按[行锁案例](#s16-5)缩短事务。没有授权和影响评估时不终止会话'],
      ['出现长时间 idle in transaction', '查事务回调是否等待外部操作或遗漏结束路径', '为事务设截止时间，确保失败能回滚。普通 idle 不等同于泄漏'],
      ['仅灰度实例出错，批次启动时 10 条都忙', '多次取样无阻塞，追踪显示大量独立的商品查询。暂停刷新后排队消退', '在隔离环境按同负载复现，限制批处理占用并复测']),
    '**第三步，压低单批的数据库占用。** 追踪发现旧任务的多个分片陆续启动，每个分片用 Promise.all 对其中每个 SKU 单独执行 findMany。各分片没有共享的并发上限，短时间内反复占满池。将任务交给单一消费者，限制同时执行的批次数为 1，按每组 100 个 SKU 做[批量读取](https://www.prisma.io/docs/orm/v6/prisma-client/queries/query-optimization-performance)。以下只演示取数与交接，缓存写入在查询返回后执行，不持有交互式事务。',
    code('ts', 'src/catalog/refresh.ts', `import type { PrismaClient } from '@prisma/client'

type Summary = { sku: string; title: string; priceCents: number }
export async function refreshBatch(
  db: PrismaClient, skus: string[],
  write: (keys: string[], rows: Summary[]) => Promise<void>
) {
  const keys = [...new Set(skus)]
  for (let i = 0; i < keys.length; i += 100) {
    const group = keys.slice(i, i + 100)
    const rows = await db.product.findMany({
      where: { sku: { in: group } },
      select: { sku: true, title: true, priceCents: true }
    })
    await write(group, rows)
  }
}`),
    '单次调用最多同时执行一条查询。若多个定时器或进程都调用该函数，仍须在调度侧限制总并发。write 按 SKU 匹配结果，处理缺失商品，按[缓存一致性规则](#s7-5)拒绝过期回填。成功后再确认任务。给待处理队列设长度、最老年龄和重试上限，超限暂停拉取并告警。若拆成独立进程，重新核算它的连接池。',
    '**复测口径。** 在隔离环境固定同一实例、10 条连接、1 秒池超时、数据与缓存初态。预热后每秒发起 10 次有效新购，持续 5 分钟，库存充足，每次使用新键，关闭重试。从第 0 秒起每 15 秒提交一批 1,000 个不同 SKU，共 20 批。A 使用旧任务，B 改为串行分组。下表按发起批次收齐 HTTP 结果，后台积压取第 300 秒快照，均为模拟数据。',
    table(['同负载对照', '修复前', '修复后', '示例验收条件'],
      ['下单 P2024 请求数 · 鉴权阶段', '120 / 3,000', '0 / 3,000', '0 次，其他阶段也无取连接超时'],
      ['201 响应数 / 已发请求', '2,880 / 3,000', '3,000 / 3,000', '全部成功，每个键只对应一单和一条创建事件'],
      ['201 入口 P95', '780 ms', '135 ms', '≤ 300 ms'],
      ['尚未完成的刷新批次', '4 / 20', '0 / 20', '20 批全部完成，抽查缓存与主库一致']),
    '**恢复和回退。** 连续两个完整窗口验证交易、积压和数据库负载后再恢复常规调度。若超时复发或积压持续增长，关闭新任务并保留待处理记录，恢复上个已验证的低并发方案。核对未完成批次和异常订单，避免把永久停刷造成的低延迟当成优化收益。'
  ]
}

export default [slowHistory, poolStarvation]
