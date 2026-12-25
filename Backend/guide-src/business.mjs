// The chapter data is compiled into the standalone guide. Lab blocks use its bundled sources.
const part = (title, ...blocks) => ({ title, blocks })
const fig = id => ({ type: 'fig', id })
const lab = file => ({ type: 'lab', file })
const flow = (...items) => ({ type: 'flow', items })
const table = (heads, ...rows) => ({ type: 'table', heads, rows })
const code = (file, text, lang = 'ts') => ({ type: 'code', file, lang, text })
const note = (title, text, tone = 'tip') => ({ type: 'note', tone, title, text })
const check = (...items) => ({ type: 'check', items })
const list = (...items) => ({ type: 'list', ordered: true, items })

const storage = {
  id: 7, title: '数据库与缓存设计',
  lead: '订单提交后，刷新商品页也许还能看到旧库存。先分清哪份数据决定能否成交，再决定哪些读取可以交给缓存。',
  sections: [
    part('四张表与业务约束',
      '实体关系图（ER 图）里的一个订单只购买一种库存单位（SKU）。同一个用户可以多次购买同款，只有同一用户、同一购买意图需要去重。一次下单可先后产生创建、支付或取消事件。',
      fig('er'),
      '沿外键从订单回到用户与商品，再沿订单 ID 查询事件，`sentAt IS NULL` 表示尚未确认入队。用户和订单使用 UUID，商品使用稳定 SKU。主键唯一标识一行，外键阻止写入不存在的关联对象。历史商品下架可增加状态列，保留既有订单引用。',
      lab('prisma/schema.prisma'),
      table(['约束所在位置', '保护的规则', '容易遗漏的情况'],
        ['User.email', '注册身份唯一', '先统一邮箱规范，再执行插入'],
        ['Product.stock', '可售数量不为负', '后台盘点与批量导入也要受限制'],
        ['Order.userId + idempotencyKey', '同一用户的购买意图唯一', '必须保持两列均非空'],
        ['Order.totalCents', '成交金额以分保存', '多币种增加币种列，核对各自最小货币单位'],
        ['Outbox.orderId', '每条事件可追溯到订单', '同一单有多种事件，事件 ID 独立去重']),
      '实验的 SQL 迁移文件另有 `CHECK` 约束，要求库存不小于零、单价为 1 至 40,000,000 分、数量为 1 至 50、总价大于零，状态限于 PENDING、PAID、CANCELLED。状态之间的合法转换还需在更新时核对原状态。两个数值上限相乘仍在 PostgreSQL 的有符号 32 位整数范围内。扩展多商品结账时，把商品、数量、单价快照移入 `OrderItem`，重新核对金额类型，按固定 SKU 顺序更新库存，任一商品失败就整体回滚。'
    ),
    part('索引与查询计划',
      '“我的订单”按用户筛选，按创建时间倒序分页。时间相同的订单再按 ID 排序，翻页时使用上一页最后一条的两个值作为游标。B-tree 联合索引把等值过滤列放在前面，后续列顺序对应排序。',
      code('db/order-history.sql', `-- 先记录执行计划。第一页保留注释，下一页解除两行注释并填入上页末行的值。
EXPLAIN (ANALYZE, BUFFERS)
SELECT id, status, "createdAt", "totalCents"
FROM "Order"
WHERE "userId" = '00000000-0000-4000-8000-000000000001'
--  AND ("createdAt", id) <
--      (TIMESTAMPTZ '2026-10-01 12:00:00.123+00', '00000000-0000-4000-8000-000000000002')
ORDER BY "createdAt" DESC, id DESC
LIMIT 20;`, 'sql'),
      '把上面的 `EXPLAIN (ANALYZE, BUFFERS)` 一行注释掉才能看到订单数据。应用用参数传入游标，保留时间的毫秒精度与 UTC 偏移，始终按服务端用户身份筛选。实验已有二列索引。先在独立测试库中给同一用户准备多页订单，保存典型首屏和深页的计划与耗时，确认没有等价索引后再单独执行下条语句。',
      code('db/order-history-index.sql', `-- 只执行一次，开启自动提交，不能包在事务块内
CREATE INDEX CONCURRENTLY orders_history_idx
  ON "Order" ("userId", "createdAt" DESC, id DESC);`, 'sql'),
      '固定用户、游标和数据，重复执行原查询，比较实际行数、过滤行数、排序节点、缓冲块读取和耗时。同时复测下单的写入开销。小表顺序扫描可能更快。对发件箱可评估 `WHERE "sentAt" IS NULL` 的部分索引。决定保留的索引写进迁移历史，同步更新 Prisma 能表达的模型定义。',
      note('执行计划会真的执行', '[EXPLAIN ANALYZE](https://www.postgresql.org/docs/17/using-explain.html) 会运行语句。对写入、触发器和高代价查询，优先使用隔离副本。[并发建索引](https://www.postgresql.org/docs/17/sql-createindex.html)仍消耗磁盘和 I/O，失败后检查是否留下无效索引。同名无法证明索引定义正确或索引有效。', 'warn')
    ),
    part('事务边界与连接池预算',
      '事务允许中途失败时撤销本次数据库写入。第 6 章把建单、扣库存和事件记录交给同一个 `tx`。在回调里误用外层 Prisma 客户端，会让部分写入脱离事务。邮件发送、支付网关调用等外部动作不能靠 SQL 回滚。',
      '连接池让进程复用昂贵的数据库连接。每个常驻进程通常只创建一个 PrismaClient。计算时计入 API、后台消费者、滚动部署临时副本、定时任务和独立迁移进程。',
      table(['算例 · 假设数据库上限 100', '分配', '占用上限'],
        ['管理、故障处置与迁移预留', '单独保留', '20'],
        ['API，含发布峰值', '6 个进程 × 10', '60'],
        ['后台任务', '2 个进程 × 6', '12'],
        ['余量', '100 − 20 − 60 − 12', '8']),
      '使用 Prisma 6 默认引擎时，可在 PostgreSQL 地址后追加 `?connection_limit=10&pool_timeout=3`。已有查询参数时以 & 连接。[pool_timeout](https://www.prisma.io/docs/orm/v6/overview/databases/postgresql) 单位是秒。示例 3 秒已超过[第 16 章](#s16-2)的整个请求预算，只适合观察排队。若改用驱动适配器，按对应驱动配置，见 [Prisma 6 连接池对照](https://www.prisma.io/docs/orm/v6/prisma-client/setup-and-configuration/databases-connections/connection-pool)。',
      '在第 6 章交互式事务的回调之后传入第二个参数 `{ maxWait: 150, timeout: 800 }`，可分别限制取得事务的等待和事务执行时长，单位均为毫秒。鉴权查库和回滚后的重查在事务外，仍须单独计时与限流。数据库端可在事务开始后用 [SET LOCAL](https://www.postgresql.org/docs/17/sql-set.html) 设置比事务更短的语句超时和更短的锁等待上限。用[行锁演练](#s16-7)观察原始等待，再单独验证超时分支。缩短上限后持锁请求可能失败，此时须查库核对回滚结果，不能沿用三笔全成功的断言。',
      code('db/waiting.sql', `-- 排查长事务与阻塞链。不向通用日志输出 SQL 参数
SELECT pid, state, wait_event_type, wait_event,
       extract(epoch FROM statement_timestamp() - xact_start)::double precision AS tx_age_seconds,
       pg_blocking_pids(pid) AS blocked_by
FROM pg_stat_activity
WHERE datname = current_database() AND xact_start IS NOT NULL
  AND pid <> pg_backend_pid()
ORDER BY xact_start LIMIT 15;`, 'sql'),
      '这里优先看最早开始的 15 个事务，事务年龄用秒表示。排查阻塞时另用[第 13 章的锁等待查询](#s13-4)，先找等待者，再按 blocked_by 追溯。用独立连接复查，避免长事务内重复读取同一份活动快照。'
    ),
    part('迁移、备份与恢复演练',
      '要给订单加币种，先增加兼容旧代码的可空列，发布能读空值且新写入时带币种的版本。分批回填历史订单并核实币种。旧写入者全部退出、应用回退窗口关闭后，再补齐过渡期新增的空值，验证没有遗漏，最后用下一次迁移设为非空。提前收紧约束会让旧版本回退后无法建单。',
      code('终端 · 仅限个人开发库', `# 修改 schema 后生成 SQL，审阅锁、默认值和数据转换
npx prisma migrate dev --create-only --name add_order_currency
npx prisma migrate dev
npx prisma generate`, 'bash'),
      code('发布任务 · 测试库与生产库各自运行', `# 仅应用已提交且通过审查的迁移
npx prisma migrate deploy
npx prisma migrate status`, 'bash'),
      '迁移文件和模型一起提交。生产角色按最小权限拆分，业务进程不负责 DDL（数据定义语句）。避免在生产执行开发期重建命令。参考 [Prisma 6 迁移工作流](https://www.prisma.io/docs/orm/v6/prisma-migrate/workflows/development-and-production)。',
      code('ops/restore-drill.sh', `# 使用 PostgreSQL 17 客户端和受限口令文件，drill 指向隔离的空库
set -eu
umask 077
workdir="$(mktemp -d)"
cd "$workdir"
printf '隔离演练目录 %s\\n' "$workdir"
pg_dump --dbname="service=shop_backup" --format=custom --file=shop.dump
pg_restore --dbname="service=drill" --no-owner --no-privileges \\
  --single-transaction --exit-on-error shop.dump
psql "service=drill" -X -v ON_ERROR_STOP=1 \\
  -c 'SELECT count(*) AS negative_stock FROM "Product" WHERE stock < 0;'`, 'bash'),
      '脚本要求预先配置 [libpq 服务](https://www.postgresql.org/docs/17/libpq-pgservice.html) `shop_backup` 与 `drill`，在加密、受控的临时卷设置 TMPDIR。恢复前确认目标地址和库名，使用按权限隔离的独立账号。查询结果 negative_stock 应为 0。只把这个结果当作首项检查，演练后按保留策略清理临时导出。',
      '上面的现做现恢复可以验证导出与导入流程。验收容灾能力时，改从异地实际留存的备份恢复，记录最近可核实的业务提交与模拟故障的时间差。从故障开始计时，直到完成恢复、对账和切流验证。备份任务成功或临时导出能恢复，都无法证明实际数据损失和恢复耗时达标。',
      '逻辑备份能导出表与数据。脚本的 [pg_restore](https://www.postgresql.org/docs/17/app-pgrestore.html) 跳过原属主和授权，业务冒烟前按演练环境单独配置角色与权限。另存配置与密钥恢复流程。需要按时间点恢复（PITR）时，使用物理基础备份和完整的预写日志（WAL）归档链，详见 [PostgreSQL 恢复指南](https://www.postgresql.org/docs/17/continuous-archiving.html)。',
      check('业务负责人给出可丢失的数据时间窗口（RPO）与可接受的恢复耗时（RTO）。',
        '加密备份并跨故障域保存，验证非生产账号可按授权恢复，备份目录对应用只读或不可见。',
        '在隔离环境禁用支付与通知外发，核对行数、订单金额、库存下限、事件缺口和最新可恢复时间。',
        '分别对照 RPO、RTO 验收数据缺口和恢复耗时，登记需要补偿的渠道交易。')
    ),
    part('Redis 读写与缓存一致性',
      '按访问模式挑选 Redis 结构。String 存商品摘要或计数器，Hash 按 SKU 更新购物车，Set 去重标签，Sorted Set 按分值取排行榜。队列使用 BullMQ 管理内部数据结构，禁止业务代码直接改写队列键。',
      fig('cache'),
      '旁路缓存（Cache-Aside）由应用负责回填。读命中时使用缓存值，未命中时查 PostgreSQL。改价先提交数据库，再删除商品摘要键。下单全程以数据库校验结果为准，展示缓存中不保存可直接用于扣减的库存。',
      code('src/catalog/summary.service.ts · 类内片段', `// 单例服务。示例上限为每进程同时 4 个商品回源查询
private activeReads = 0

async summary(sku: string) {
  const key = 'catalog:v1:' + sku
  try {
    const raw = await this.cache.get(key) // ioredis，配置短超时
    if (raw !== null) {
      const item: unknown = JSON.parse(raw)
      if (item && typeof item === 'object' && 'sku' in item && item.sku === sku &&
          'title' in item && typeof item.title === 'string' &&
          'priceCents' in item && typeof item.priceCents === 'number' &&
          Number.isInteger(item.priceCents) && item.priceCents > 0 &&
          item.priceCents <= 40_000_000) {
        return { sku, title: item.title, priceCents: item.priceCents }
      }
      this.logger.warn('catalog_cache_invalid')
    }
  } catch {
    this.logger.warn('catalog_cache_read_failed')
  }
  if (this.activeReads >= 4) throw new ServiceUnavailableException('商品查询繁忙')
  this.activeReads++
  let product
  try {
    product = await this.db.product.findUnique({
      where: { sku }, select: { sku: true, title: true, priceCents: true }
    })
  } finally {
    this.activeReads--
  }
  if (!product) throw new NotFoundException()
  const seconds = 60 + Math.floor(Math.random() * 20)
  try {
    await this.cache.set(key, JSON.stringify(product), 'EX', seconds)
  } catch {
    this.logger.warn('catalog_cache_fill_failed')
  }
  return product
}`),
      '60～79 秒是示意生存期（TTL）。旧查询可能在删键之后才回填旧值。价格展示若容许短时陈旧，采用短 TTL 并可靠重试失效通知。若做版本比较，删除缓存值后仍须保留版本水位，原子拒绝低于水位的回填。必须读到刚提交的值时直接读主库。',
      '按数据库余量分配回源并发上限。5 个进程各允许 4 个并发，合计最多 20 个。断开测试缓存，观察回源并发、拒绝数、连接池等待和下单成功率。让查询抛错后恢复，确认计数仍能回到零。缓存错误日志应采样，同时保留完整计数，避免故障时写满磁盘。',
      table(['现象', '诊断线索', '处理与验证'],
        ['穿透', '大量不存在的 SKU 反复查库', '先验证格式和访问频率，短暂缓存空结果，新建商品后清除'],
        ['击穿', '单个热门键过期，查询数陡升', '进程内合并同键请求，跨进程可短租约重建，观察同键回源数'],
        ['雪崩', '大量键同时失效或缓存整体中断', '分散 TTL、预热热点、限制回源并发，演练缓存断开']),
      note('缓存与队列隔离', '生产中把可淘汰缓存和任务队列拆到不同 Redis 实例。BullMQ 要求队列实例使用 `noeviction`，并按丢失容忍度配置持久化和告警。Redis 逻辑库编号无法隔离实例内存压力。见 [BullMQ 生产设置](https://docs.bullmq.io/guide/going-to-production)。')
    ),
    part('分布式锁的适用边界',
      '多个副本同时重建一个高成本商品摘要时，可以用短期租约减少重复计算。Redis 7 用单条 SET 完成“键不存在时写入并设置过期”，释放时在服务端原子核对持有者。下面的调用使用 ioredis，返回空值代表暂时跳过重建。',
      code('src/catalog/rebuild.ts', `import { randomUUID } from 'node:crypto'
import type Redis from 'ioredis'

export async function tryRebuild(cache: Redis, sku: string, work: () => Promise<void>) {
  const key = 'lease:summary:' + sku
  const token = randomUUID()
  if (await cache.set(key, token, 'PX', 3000, 'NX') !== 'OK') return null
  try {
    await work()
    return true
  } finally {
    await cache.eval(
      'if redis.call("GET",KEYS[1]) == ARGV[1] then ' +
      'return redis.call("DEL",KEYS[1]) else return 0 end',
      1, key, token
    )
  }
}`),
      '进程暂停超过租期、主从切换或网络延迟都可能导致两个执行者并行。比较令牌只能防止误删后继者的租约。重建逻辑仍要容忍重复，未拿到锁可读稍旧摘要或有限等待后重查。库存和付款依赖数据库状态条件与唯一约束。参见 [Redis 分布式锁说明](https://redis.io/docs/latest/develop/clients/patterns/distributed-locks/)。'
    )
  ]
}

const modules = {
  id: 6, title: '核心业务模块',
  lead: '顾客把两盒茶放进购物车，在付款前断了网。重新提交后，系统应该保留一张订单，预留两件库存，并且能说明每一步发生了什么。',
  sections: [
    part('注册与登录 · 只向本人签发会话',
      '一路跟踪商品 `TEA-01`。单价为 2,500 分，初始库存 10 件。本章与第 4 章使用同一笔示例购买。库存从 10 变为 8 只描述全新实验库中的首次成交。再次运行 seed 不会重置库存，同键同参重放不会再扣库存，改用新键会创建新购买。[第 3 章](#ch3)的最小实验提供测试身份和下单主链路。[第 15 章](#ch15)用并发请求验证它。本章其余模块与后续 Redis、队列、安全代码均为**扩展片段**。按文件名放入对应的服务或控制器，补齐导入、装饰器、模块注册、数据迁移和渠道适配器后才能联调。',
      code('终端 · 在解压后的 shop-api 中选装', `# 按需安装并提交更新后的 package.json 和 package-lock.json
npm install argon2 @nestjs/schedule@6 bullmq@5 ioredis@5
npm install stripe helmet @nestjs/throttler@6
npm install -D @types/multer`, 'bash'),
      table(['扩展功能', '需补齐的数据或适配器', '约束与验证重点'],
        ['账号与会话', 'User.verifiedAt、Session、RefreshToken、邮件验证凭据', '邮箱凭据限时一次性使用，刷新摘要唯一，撤销按会话生效'],
        ['商品与库存', 'Audit、StockMove、商品缓存、购物车', '库存调整凭证唯一，审计和变更同事务，展示价与结算价有差异时重新确认'],
        ['支付', 'Payment、Inbox、渠道 SDK、对账工单', '支付请求有稳定幂等键，渠道交易与回调事件分别去重'],
        ['后台处理', '通知回执、Asset、调度器、独立队列实例', '发送键唯一，图片经过隔离检查，超时取消只归还一次库存']),
      '`POST /auth/register` 接收邮箱与口令。按既定规则规范化邮箱，入库前生成带独立盐值的密码散列，依靠 `User.email` 的唯一约束拦截并发重复注册。角色由服务端分配。对访客统一返回受理结果，新注册账户只有在邮箱验证完成并写入 verifiedAt 后才可登录。',
      flow('检查输入与频率', '散列口令', '保存未验证用户', '验证邮箱', '允许登录'),
      fig('login'),
      '`POST /auth/login` 先检查请求频率，再用同一套参数校验口令。查询不到用户时也运行一次校验，减少耗时差异。成功后创建服务端会话，给浏览器一枚短期访问令牌和一个受保护的刷新 Cookie。会话响应设置 `Cache-Control: no-store`，见[刷新与撤销](#s9-3)。',
      note('先接好入口认证','[随包的全局 Guard](#s4-3) 默认要求 Bearer 凭据。接入扩展时，在全局守卫内用路由元数据选择认证策略，未标记的业务路由继续验证访问令牌。注册校验来源、输入和注册频率，登录验证口令，刷新和注销验证会话、来源与 CSRF，支付回调验证渠道签名。每个策略都要明确拒绝失败请求。不要将这些路由标成健康检查。仅添加方法守卫无法改变全局守卫先执行的顺序，参见 [NestJS 请求生命周期](https://docs.nestjs.com/faq/request-lifecycle)。','warn'),
      code('src/auth/passwords.ts', `import * as argon2 from 'argon2'
import { UnauthorizedException } from '@nestjs/common'

export function hashPassword(password: string) {
  return argon2.hash(password, {
    type: argon2.argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1
  })
}

// dummyHash 在启动时用同一算法生成一次，绝不对应真实账号
export async function checkPassword(
  user: { id: string; passwordHash: string; verifiedAt: Date | null } | null,
  password: string, dummyHash: string
) {
  // 实验种子账号没有可用于登录的密码
  const active = user?.verifiedAt && user.passwordHash !== '!DISABLED!' ? user : null
  const valid = await argon2.verify(active?.passwordHash ?? dummyHash, password)
  if (!active || !valid) throw new UnauthorizedException('登录信息无效')
  return active.id
}`),
      '参数取自 [OWASP 密码存储指南](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html) 的 Argon2id 基线。按容器内存压测并发登录，限制同时执行的散列数量。响应和日志均排除口令、散列及令牌。'
    ),
    part('用户权限 · 谁可以查看订单',
      '随包的 `GET /orders/:id` 只允许买家查看自己的订单，代码与下单共用 OrdersService。先在[查单权限实验](#s18-2)切换身份。下方单商城扩展示例另设受审计的管理查询入口，假设当前 ADMIN 经复核可以查看全店订单。基于角色的访问控制（RBAC）筛选操作，资源条件进一步限制能读到的行。用守卫核验后的 `req.userId` 查询当前用户，构造下方的 actor。多商户平台还要在两个分支都按商户筛选。',
      flow('验证身份', '读当前角色', '限制查询范围', '选择可见字段'),
      code('src/orders/read.service.ts · 类内片段', `async detail(id: string, actor: { id: string; role: string }) {
  const order = await this.db.order.findFirst({
    where: actor.role === 'ADMIN' ? { id } : { id, userId: actor.id },
    select: { id: true, sku: true, qty: true, totalCents: true, status: true }
  })
  if (!order) throw new NotFoundException('订单不存在')
  return order
}`),
      '先用 `ParseUUIDPipe` 验证订单号。未登录返回 401，无管理权限的写操作返回 403。对不存在和不可见的个人订单统一返回 404。验收时让两个账号交叉访问订单，再撤销管理员角色，确认旧令牌没有保留管理权限。'
    ),
    part('商品管理 · 调价与结算',
      '`GET /products/:sku` 返回商品名称与展示价。`PATCH /products/:sku` 仅接受管理员提交的 `expectedCents` 和 `priceCents`，两者都必须是范围内的整数。限制最高单价与购买数量，保证总价适配数据库整数类型。',
      flow('校验管理员', '核对原价', '更新并记审计', '提交后清缓存'),
      code('src/catalog/prices.service.ts · 方法体片段', `// 在事务中调用，记录操作人及变更前后的价格
const changed = await tx.product.updateMany({
  where: { sku, priceCents: dto.expectedCents },
  data: { priceCents: dto.priceCents }
})
if (changed.count !== 1) throw new ConflictException('商品数据已变化')
await auditPriceChange(tx, actor.id, sku, dto, requestId)`),
      '拒绝新旧价格相等的无效请求。两个运营人员同时基于 2,500 分改成不同价格，后执行的请求会收到 409，需刷新后再提交。提交事务后删除第 7 章的商品摘要缓存，删除失败需安排补偿。若要识别改价后又改回原价的情况，增加单调递增的版本列。',
      note('下单时看到哪个价格', '实验比较事务内读价和扣库存时的价格，可以发现这两步之间的价格变化。若价格在用户浏览后、事务开始前就已上涨，实验会按新价成交。真实结账可让客户端提交服务端签发或持久化的报价 ID，校验用户、商品、数量、价格与有效期，将报价 ID 纳入幂等比对。报价不符时请用户重新确认。','warn')
    ),
    part('购物车 · 保存意向数量',
      '`PUT /cart/items/:sku` 接收目标数量 `{ "qty": 2 }`。用 Redis Hash（哈希表）保存每名用户的 SKU 和数量。客户端断线后重复设置两件，结果依然是两件。此时库存仍为 10。',
      flow('校验目标数量', '加购时核对商品', '更新购物车', '刷新过期时间'),
      code('src/cart/cart.service.ts · 方法体片段', `// this.redis 是复用的 ioredis 客户端，userId 来源于服务端身份
const key = 'cart:' + userId
const batch = this.redis.multi()
if (qty === 0) batch.hdel(key, sku)
else batch.hset(key, sku, String(qty))
const result = await batch.expire(key, 7 * 86400).exec()
if (!result || result.some(([err]) => err)) {
  throw new ServiceUnavailableException('暂时无法更新购物车')
}
return { sku, qty }`),
      '数量仅接受 0 至 50 的整数。0 表示移除，已下架的商品也允许删除。7 天是示例保留周期。[Redis 事务](https://redis.io/docs/latest/develop/using-commands/transactions/)的命令执行期错误不会自动回滚其他成功命令。连接失败或返回异常时按原目标值重试并复查结果。长期保存可改用数据库，给 `(userId, sku)` 加唯一约束。下单必须再次核对售价与可售库存。'
    ),
    part('订单创建 · 提交与重放',
      '用户点击一次结算，客户端生成一个新的 `Idempotency-Key`，随本次购买意图保存，网络重试时继续使用。实验键限 8～80 个英文字母、数字、下划线或连字符。请求附带 `Authorization: Bearer …`。守卫核对令牌与当前用户记录，账号不存在时返回 401，数据库不可用时保留服务错误。服务端只从已验证身份中取用户 ID。',
      fig('order'),
      '以 `POST /orders` 提交 `{ "sku": "TEA-01", "qty": 2 }`。事务将待支付订单、库存扣减和待投递事件一起提交。金额 5,000 分，库存 8。通知系统的网络调用放到事务结束后，避免占用数据库连接等待外部响应。',
      lab('src/orders.service.ts'),
      table(['试验动作', '接口结果', '检查数据库'],
        ['新键首次下单', '201 · PENDING', '一单、一条待发事件、减少两件'],
        ['丢弃响应后原样重发', '201 · 同一订单 ID', '没有第二次扣减或新事件'],
        ['同键改为三件', '409 · 请求内容冲突', '原订单仍是两件'],
        ['同键改为不存在的合法 SKU', '409 · 请求内容冲突', '原订单仍然有效'],
        ['新键购买超过剩余量的合法数量', '409 · 库存不足', '新订单回滚，尚未写入事件'],
        ['新键无令牌 / 数量为负 / 未知商品', '401 / 400 / 404', '均无新增订单']),
      note('幂等的范围', '实验返回同一笔订单的当前记录。扩展支付后，重查可能得到 PAID。业务若要求重放原始字节响应，需另存状态码与响应快照。实验只保存成功的购买意图，失败后重试可能在补货后成功。')
    ),
    part('库存管理 · 让每次调整都有凭证',
      '具备库存管理权限的管理员通过 `POST /inventory/adjustments` 提交 `{ sku, delta, reason, reference }`。扩展一张 `StockMove` 表，保存以上字段、操作人和时间，给业务单号 `reference` 建唯一索引。正数入库，负数盘亏。买家下单只执行前一节的事务，禁止调用管理接口。',
      flow('管理员确认凭证', '插入库存流水', '原子增减', '提交或回滚'),
      code('src/inventory/adjust.service.ts · 方法体片段', `// 先验证 SKU，并拒绝会使下限或上限超出数据库整数范围的输入
if (!Number.isInteger(dto.delta) || dto.delta === 0 ||
    Math.abs(dto.delta) > 2_147_483_647) throw new BadRequestException()
await this.db.$transaction(async tx => {
  const { sku, delta, reason, reference } = dto
  await tx.stockMove.create({
    data: { sku, delta, reason, reference, actorId: actor.id }
  })
  const result = await tx.product.updateMany({
    where: { sku, stock: {
      gte: Math.max(0, -delta), lte: 2_147_483_647 - Math.max(0, delta)
    } },
    data: { stock: { increment: delta } }
  })
  if (!result.count) throw new ConflictException('无法调整库存')
})`),
      '同一凭证重复到达时，事务外核对原流水的业务字段和操作人，一致则返回已有结果，有差异就拒绝。上线后要把下单、取消、盘点都接入同一套流水规则。分别核对可售量与实物量，下单预留后货品尚未出库，可售库存比在库实物少了已预留的数量。盘点和入库还要给待取消订单归还库存留出数值空间，确保可售量加预留量也能存入库存列。'
    ),
    part('支付回调 · 以服务端确认为准',
      '买家调用 `POST /orders/:id/payment-intents`。服务端核对订单归属、待付状态和支付期限，在短事务中登记 `Payment`，金额取订单总额。按订单串行化创建与取消，限制一个未完成的支付尝试。事务外用稳定的尝试 ID 作为渠道幂等键创建支付意图，再保存渠道、商户、意图 ID、币种与金额。网络超时时先核对原尝试，不能直接再收一次钱。',
      'Stripe 通过 `POST /webhooks/stripe` 通知结果。下面使用含完整对象的事件。将第 4 章的启动行改为 `NestFactory.create(AppModule, { rawBody: true })` 并保留内置解析器。回调用渠道签名鉴别来源，必须使用未经改写的原始字节。浏览器支付成功页只能用于引导用户查单。下方控制器片段展示验签和入库。接入[入口认证策略](#s6-1)时，把验签放进该回调的专用策略，将已验签事件传给控制器，避免重复验签。网关单独放行这个已评审的 POST 路径，保留原始请求体和签名头。验收时核对有效的渠道测试通知无需买家令牌即可入库，无效签名绝不写入。',
      flow('原始请求验签', '持久化事件', '核对商户与金额', '条件更新订单', '写付款事件'),
      code('src/payments/webhook.controller.ts · 类内片段', `// 创建 Nest 应用时启用 { rawBody: true }，并限制请求体大小
@Post('webhooks/stripe')
@HttpCode(200)
async receive(@Req() req: RawBodyRequest<Request>) {
  const sig = req.get('stripe-signature') // Request 来自 express
  if (!sig || !req.rawBody) throw new BadRequestException()
  let event: Stripe.Event
  try {
    event = this.stripe.webhooks.constructEvent(
      req.rawBody, sig, this.webhookSecret
    )
  } catch {
    throw new BadRequestException('回调签名无效')
  }
  if (event.type === 'payment_intent.succeeded') {
    // 仅保存必要字段，数据库已提交或已收到同一事件才返回成功
    const p = event.data.object
    await this.inbox.accept({
      eventId: event.id, intentId: p.id, cents: p.amount_received,
      currency: p.currency, live: event.livemode, account: event.account
    })
  }
  return { received: true }
}`),
      '接收表 `Inbox` 按渠道、商户、环境和事件 ID 唯一去重。普通单商户回调可能没有 event.account，此时从已验签的端点配置确定商户。没有匹配到支付意图时保留事件并稍后重查，防止回调先于本地建档。后台用同一渠道、商户和环境中的唯一支付意图 ID 匹配 Payment，再核对币种和实收分值。',
      code('src/payments/settle.ts · 已匹配并核验的后台事务', `// 使用 tx 执行。入站事件、支付记录和订单均已按上述条件关联。
const changed = await tx.order.updateMany({
  where: { id: payment.orderId, status: 'PENDING', totalCents: payment.cents },
  data: { status: 'PAID' }
})
if (changed.count === 1) {
  await tx.payment.update({
    where: { id: payment.id }, data: { status: 'SUCCEEDED' }
  })
  await tx.outbox.create({ data: {
    orderId: payment.orderId, kind: 'OrderPaid',
    payload: { paymentId: payment.id }
  } })
} else {
  // 当前事务内区分同一笔重复通知、已取消和另一笔实付，后两种持久化待核对工单。
  await reconcileOrDeduplicate(tx, payment.id, inbox.id)
}
await tx.inbox.update({
  where: { id: inbox.id }, data: { processedAt: new Date() }
})`),
      note('取消与到账交错', '若订单已取消，转入待对账清单并核验渠道，按业务规则退款或人工处理。持久化接收失败时返回非 2xx，等待渠道重试。用测试环境重放同一事件并模拟乱序，复核发货次数。详见 [Stripe 回调指南](https://docs.stripe.com/webhooks)。', 'warn')
    ),
    part('异步通知 · 交易成功后再发信',
      '订单事件先进入 `Outbox`（事务发件箱），再由独立进程交给 BullMQ。`order-events` 队列的任务数据只有 `{ eventId }`。消费者根据 ID 读取事件、订单和必要的收件信息，避免将邮箱、地址和令牌扩散到队列。模板按事件类型路由，只有 OrderPaid 允许发送收款确认。示例按每个事件只发一封邮件设计。',
      flow('取出事件 ID', '查询发送记录', '调用邮件服务', '保存回执'),
      code('src/notifications/mail.worker.ts · 类内片段', `// mailer 为支持幂等键的渠道适配器，receipts 以发送键唯一
async deliver(eventId: string) {
  const key = 'mail-' + eventId
  if (await this.receipts.exists(key)) return
  const message = await this.templates.forEvent(eventId)
  const receipt = await this.mailer.send(message, { idempotencyKey: key })
  await this.receipts.upsert(key, receipt.id)
}`),
      '模拟邮件已发送、进程却在写回执前退出。重试要使用同一渠道幂等键，并确保渠道去重保留期覆盖重试窗口。若供应商不支持幂等，请先查询发送状态，将无法确认的记录转人工核对。'
    ),
    part('文件上传 · 隔离待审核图片',
      '运营通过 `POST /uploads` 上传一张商品图。扩展 `Asset(id, ownerId, objectKey, status)`，由服务端分配不可预测的对象名。接口仅给管理员使用，示例使用小文件内存上传，繁忙站点改用受限直传。',
      flow('限制大小和数量', '隔离存放', '解码与重编码', '发布合格副本'),
      code('src/assets/upload.controller.ts · 类内片段', `// 类级守卫要求 ADMIN。storage 为私有对象存储适配器
@Post('uploads')
@HttpCode(202)
@UseInterceptors(FileInterceptor('file', {
  limits: { fileSize: 768 * 1024, files: 1, fields: 0 }
}))
async upload(@UploadedFile() file: Express.Multer.File, @Req() req: AuthRequest) {
  if (!file?.buffer?.length) throw new BadRequestException('文件为空')
  const key = 'quarantine/' + randomUUID()
  await this.storage.putPrivate(key, file.buffer)
  return this.assets.createPending(req.userId, key)
}`),
      '客户端使用 multipart/form-data，字段名 file。文件上限 768 KiB，给第 11 章网关的请求体限制留出表单封装开销，超限返回 413。扫描进程对实际内容做类型检查、像素上限和恶意文件检测，只发布重编码后的 JPEG 或 PNG。上传中断产生的孤立对象按保留期清理，禁止使用原始文件名拼接路径。参见 [OWASP 文件上传指南](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html)。'
    ),
    part('操作日志 · 回答谁改了价格',
      '订单客服发现一张旧订单金额不同于当前标价。授权管理员用 `GET /admin/audit?sku=TEA-01` 查询历史变更。审计表保存主体、动作、对象、变更摘要、请求标识和时间。调价和对应的审计记录在同一事务里。',
      flow('取可信操作者', '挑选变动字段', '事务写审计', '归档并限制读取'),
      code('src/audit/price-change.ts', `// tx 为扩展了 Audit 模型的 Prisma.TransactionClient
async function auditPriceChange(
  tx: Prisma.TransactionClient, actorId: string, sku: string,
  change: { expectedCents: number; priceCents: number }, requestId: string
) {
  await tx.audit.create({ data: {
    actorId, action: 'PRICE_CHANGED', sku, requestId,
    beforeCents: change.expectedCents, afterCents: change.priceCents
  } })
}`),
      '调价审计写不进去，整笔调价回滚。拒绝访问等失败尝试另记安全日志，防止随事务一起回滚。审计表只给应用追加权限，归档到具备保留策略的独立存储，对查看和导出行为也做审计。'
    ),
    part('定时任务 · 释放超时预留',
      '以 15 分钟为教学超时时间。通过 `ScheduleModule.forRoot()` 启用调度，每分钟扫描一小批候选订单。下方 `confirmClosed` 和创建支付尝试的入口都要在短事务内先锁定同一订单行，取得锁后按数据库当前时刻重查期限和订单状态。支付入口过期后拒绝新建。取消侧只处理确认超时的待支付单，若仍有建档中的尝试就稍后复核。释放锁后再向渠道核实所有已登记的支付意图均已关闭或过期。状态未知时转入对账并保留库存。',
      flow('扫描超时订单', '核对支付状态', '争取取消权', '归还库存并记事件'),
      code('src/orders/expiry.job.ts · 类内片段', `@Cron('0 * * * * *', { waitForCompletion: true, timeZone: 'UTC' })
async expire() {
  const cutoff = new Date(Date.now() - 15 * 60_000)
  const batch = await this.db.order.findMany({
    where: { status: 'PENDING', createdAt: { lte: cutoff } },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }], take: 50
  })
  for (const order of batch) {
    if (!(await this.payments.confirmClosed(order.id))) continue
    await this.db.$transaction(async tx => {
      const changed = await tx.order.updateMany({
        where: { id: order.id, status: 'PENDING' },
        data: { status: 'CANCELLED' }
      })
      if (changed.count === 0) return // 已支付，或其他实例先取消
      await tx.product.update({
        where: { sku: order.sku }, data: { stock: { increment: order.qty } }
      })
      await tx.outbox.create({ data: {
        orderId: order.id, kind: 'OrderCancelled', payload: { sku: order.sku }
      } })
    })
  }
}`),
      '[NestJS 调度器](https://docs.nestjs.com/techniques/task-scheduling) 的 `waitForCompletion` 只管本进程。跨副本由数据库条件更新保证归还一次。以上只演示成功和竞争分支。上线前须逐条捕获异常，给渠道查询设时限，加下次检查时间与失败计数，按到期时间过滤，避免前 50 个异常订单长期挡住后续任务。'
    )
  ]
}

const reliability = {
  id: 8, title: '高并发与系统可靠性',
  lead: '两位顾客同时抢最后一盒茶。多开几个 API 实例可以分担请求，但最后一盒归谁，仍需要数据库做出一个可重复验证的决定。要实测并发对响应时间的影响，可接着看[第 20 章 · 后端性能优化实战](#ch20)。',
  sections: [
    part('让流量停在系统承受得住的范围',
      '反向代理在已就绪的实例间分配请求。轮询适合耗时接近的接口，最少连接可让繁忙实例少接一些长请求。实例不保存本地会话和购物车，重试到另一台机器也能查到同一笔订单。',
      table(['位置', '控制什么', '容量耗尽时的响应'],
        ['入口代理', '请求体积、连接数、单来源突发', '超大请求 413，超过速率 429'],
        ['应用守卫', '账号、接口和热点商品的共享额度', '拒绝超额请求，告知稍后重试'],
        ['服务层', '进行中的结算数、队列长度与截止时间', '服务过载返回 503，保护已有交易'],
        ['持久层', '连接池、锁等待和语句超时', '取消超限语句，事务回滚并记录原因']),
      '先测单实例稳定吞吐与时间分布。沿用第 14 章算例，假设在目标延迟下每实例稳定处理 80 次请求/秒，按该值的 75% 规划，每个实例分配 60 次请求/秒。目标 240 次请求/秒时向上取整 240 ÷ 60，得到 4 个实例。若还要求损失一个实例仍达标，起点为 5 个。最终需重新检验共享数据库和热点行的上限。',
      note('先找瓶颈再扩容', '观察到 API CPU 紧张且数据库有余量时，可以水平扩容。若主要时间花在等待同一行锁上，增加 API 会放大排队。先缩短事务、限制热点并发或将抢购改为异步受理，异步模式应返回 202 与结果查询入口。')
    ),
    part('最后一件库存的并发推演',
      '把测试库存设为 1，两个独立购买请求各提交一件。[第 15 章](#ch15)的脚本用同一账号和两个不同的幂等键模拟这场竞争。若先读取库存，再由应用写回“读数减一”，两次读取都可能看到 1。实验用同一条更新语句核对数量与价格，受影响行数决定谁成功。',
      fig('stock'),
      '在 PostgreSQL 默认的读已提交隔离级别下，后到的更新等待前一事务结束。前者提交后，数据库对最新行重新判断条件，库存已是 0，后者更新零行并回滚订单。若前者回滚，后者仍有机会成交。参见 [PostgreSQL 事务隔离](https://www.postgresql.org/docs/17/transaction-iso.html)。',
      code('db/reserve.sql', `-- 与 Prisma 条件更新等价的核心 SQL，参数依次为 SKU、数量、成交单价
-- 在第 6 章建单事务内执行，应用已限制数量为 1～50
UPDATE "Product"
SET stock = stock - $2
WHERE sku = $1 AND $2 > 0 AND stock >= $2 AND "priceCents" = $3
RETURNING stock;`, 'sql'),
      '单行条件更新足以保护本例。若业务还涉及跨多行共享的额度上限，需要单独设计额度行、按固定顺序加锁，或提高隔离级别并处理事务冲突。对写冲突或死锁导致的 `P2034`，在总时限内随机退避并重试**整个事务**。库存不足和参数冲突应直接反馈。见 [Prisma 事务说明](https://www.prisma.io/docs/orm/v6/prisma-client/queries/transactions)。',
      note('验收公式', '对一个没有历史订单的新 SKU 做隔离并发试验，期间无补货、盘点或其他库存变动。初始库存应等于剩余库存加全部 PENDING 与 PAID 订单中 qty 的总和。每个订单 ID 应恰好关联一条 OrderCreated 事件。已取消订单的库存已经归还。')
    ),
    part('重复提交、断线与未知结果',
      '禁用提交按钮只能减少误点。服务端用数据库的复合唯一索引解决跨实例竞争。客户端在请求发出前保存购买意图，超时后保持请求正文和键不变。换键表示另一次新的购买。',
      code('web/checkout.ts', `type Intent = { key: string; sku: string; qty: number }

// 单标签页演示。锁定提交按钮到请求完成，账号切换时先核对未决订单。
async function submit(userId: string, accessToken: string, sku: string, qty: number) {
  const slot = 'pending-order:' + userId
  const saved = sessionStorage.getItem(slot)
  const intent: Intent = saved ? JSON.parse(saved) : { key: crypto.randomUUID(), sku, qty }
  if (intent.sku !== sku || intent.qty !== qty)
    throw new Error('请先核实上次订单的结果')
  sessionStorage.setItem(slot, JSON.stringify(intent))
  const response = await fetch('/orders', {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(2500),
    headers: {
      'Content-Type': 'application/json',
      'Idempotency-Key': intent.key,
      Authorization: 'Bearer ' + accessToken
    },
    body: JSON.stringify({ sku: intent.sku, qty: intent.qty })
  })
  if (response.status !== 201) throw new Error('订单响应 ' + response.status)
  const result = await response.json()
  if (result.idempotencyKey !== intent.key || !result.id)
    throw new Error('结果待核实')
  sessionStorage.removeItem(slot)
  return result
}`),
      '同源浏览器中调用 `submit(userId, accessToken, "TEA-01", 2)`。这里的 userId 只隔离本地存储，订单归属仍由服务端决定。首次成功后返回订单，断线后在同一标签页重新调用会复用键。非成功响应保留未决记录，界面应在用户查明结果、确认放弃上次意图后再清除。sessionStorage 不适合跨标签或设备恢复，生产可使用服务端保存的结算单。',
      table(['结果', '能否自动重试', '处理办法'],
        ['网络中断或响应丢失', '结果未知，保留原键', '有限次重放，仍未知时显示待确认并核对订单'],
        ['401', '同一账号刷新成功后一次', '避免多标签页同时刷新，禁止换账号后沿用原购买意图'],
        ['400 / 404 / 409', '先停止', '修正输入或重读价格库存，用户确认新的意图后换键'],
        ['429 / 503', '受时限和剩余尝试次数约束', '遵守 Retry-After，缺失时使用带随机抖动的指数退避']),
      '浏览器停止等待并不会撤销已经提交的事务。生产端需要规定幂等记录保留期，至少覆盖离线客户端与上游代理可能重试的窗口。清理历史订单时保留必要的请求指纹和结果关联，避免归档后旧键又变得可用。'
    ),
    part('事务发件箱与 BullMQ 消费者',
      '直接在数据库提交后发消息，进程可能在两步之间退出。把待投递事件与订单写在同一事务里，提交后由投递进程轮询。最老未入队事件的年龄反映投递积压。从事件创建到收到渠道回执的耗时才能反映通知链路的整体延迟。',
      fig('queue'),
      '下单接口只写 PostgreSQL。投递进程将事件放进 Redis 支撑的 BullMQ 队列，得到确认后填写 `sentAt`。这个时间只代表已交给队列。下面是单投递进程的批处理片段，调用方负责定时触发、错误日志和退避。',
      code('src/outbox/relay.ts', `import { Queue } from 'bullmq'
import type { PrismaClient } from '@prisma/client'
import IORedis from 'ioredis'

// 启动时创建一次，连接到独立的队列实例。调用 relay(db, queue)。
if (!process.env.REDIS_URL) throw new Error('需要 REDIS_URL')
export const producer = new IORedis(process.env.REDIS_URL, {
  enableOfflineQueue: false, maxRetriesPerRequest: 1,
  connectTimeout: 2000, commandTimeout: 2000
})
export const queue = new Queue('order-events', { connection: producer })
queue.on('error', err => console.error('queue_error', err.name))

export async function relay(db: PrismaClient, queue: Queue) {
  const rows = await db.outbox.findMany({
    where: { sentAt: null }, take: 50,
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }]
  })
  for (const event of rows) {
    await queue.add(event.kind, { eventId: event.id }, {
      jobId: event.id, attempts: 5,
      removeOnComplete: { age: 86400, count: 100_000 },
      backoff: { type: 'exponential', delay: 1000 }
    })
    await db.outbox.updateMany({
      where: { id: event.id, sentAt: null }, data: { sentAt: new Date() }
    })
  }
}`),
      code('src/notifications/consumer.ts', `import { Worker } from 'bullmq'
import IORedis from 'ioredis'

// 与生产者共享队列名 order-events。独立进程从运行环境读取配置。
if (!process.env.REDIS_URL) throw new Error('需要 REDIS_URL')
const connection = new IORedis(process.env.REDIS_URL, {
  maxRetriesPerRequest: null
})
const worker = new Worker<{ eventId: string }>('order-events', async job => {
  // delivery 是第 6 章注入的通知服务。抛出 Error 才能触发失败重试
  await delivery.deliver(job.data.eventId)
}, { connection, concurrency: 4 })
worker.on('error', err => logger.error({ name: err.name }, 'worker_error'))
worker.on('failed', job => logger.warn({ jobId: job?.id }, 'job_failed'))`),
      list('投递进程启动时先确认 Redis 可用，等待 queue.waitUntilReady() 成功再开始轮询。初始化失败由进程管理器退避重启。运行中按 [BullMQ 断线处理](https://docs.bullmq.io/patterns/failing-fast-when-redis-is-down) 关闭生产者的离线排队。连接与命令超时示例均为 2 秒，后台重连另计。投递失败保留待发状态，退避后再扫描，验证积压持续减少。',
        '入队成功但数据库标记失败时会重复投递。相同队列的 jobId 在任务仍存在时起去重作用。示例按 86,400 秒和 10 万条两个上限[清理已完成任务](https://docs.bullmq.io/guide/queues/auto-removal-of-jobs)，后续任务完成时触发清理。高流量下可能不到一天就移除。旧任务移除后能再次入队，消费者依然要按业务凭证去重。',
        '多投递进程可在短事务中使用 `FOR UPDATE SKIP LOCKED` 领取待发记录，设置租约持有者、到期时间，提交后再走网络。完成时核对租约，过期记录允许重新认领。',
        '只对临时失败执行自动重试。示例中 attempts 为 5，包含首次执行。永久失败由处理器或适配器抛出 [UnrecoverableError](https://docs.bullmq.io/patterns/stop-retrying-jobs) 跳过后续重试。永久失败或重试耗尽后保留失败任务、告警并人工核验，再按原业务凭证重放。定期对照渠道回执找出遗漏，已处理的失败任务按保留期归档清理。'),
      note('同一事件要发邮件，还要同步标签', '[同一队列的多个 Worker](https://docs.bullmq.io/guide/workers/concurrency) 分担任务。只加一个标签 Worker 会让两个处理器争抢同一任务。接入[第 16 章的标签同步](#s16-6)时，可为两种用途建独立队列，在订单事务里按 `(eventId, target)` 各建一条投递记录，分别确认入队和消费回执。两条都入队后才标记事件投递完成。只停标签消费者，验证邮件仍可送达。'),
      '让生产者和消费者各自持有连接。生产者对命令快速失败并由调度器退避，消费者阻塞连接则设置 `maxRetriesPerRequest: null`。关闭投递器时先停止轮询并等待本轮完成，再依次执行 `queue.close()` 和 `producer.quit()`。参见 [BullMQ 连接选项](https://docs.bullmq.io/guide/connections)、[作业标识](https://docs.bullmq.io/guide/jobs/job-ids)、[重试配置](https://docs.bullmq.io/guide/retrying-failing-jobs) 与 [PostgreSQL 跳过锁定行](https://www.postgresql.org/docs/17/sql-select.html)。'
    ),
    part('超时、降级与优雅关闭',
      '为每次请求设置总时限，数据库、HTTP 客户端与队列分别获得剩余预算。外层代理的等待时间要覆盖应用返回错误所需的时间。若三层各尝试 3 次（首次加两次重试），最多会放大为 27 次下游调用。应集中到一层重试，并设置总次数上限。',
      table(['故障', '怎样控制影响', '恢复信号'],
        ['推荐服务变慢', '在短超时后隐藏推荐，订单功能继续', '按滑动窗口计算失败率，熔断后只放少量半开探测'],
        ['通知渠道故障', '待发记录保留在库或队列，延后发送', '探测成功后逐步放量，关注积压年龄'],
        ['数据库无法写入', '停止接收新交易，向客户端返回暂不可用', '连接恢复且轻量读写探测成功后开始小流量验证'],
        ['实例即将退出', '先撤下就绪标记，再结束在途请求与后台工作', '确认进程在编排器强制终止前退出']),
      '以推荐接口为例演练熔断。正常时放行请求，在滚动窗口内只计入依赖超时和服务错误。达到最小样本量且失败率超标后打开熔断器，直接省略推荐。冷却期结束时进入半开状态，只放少量探测，连续成功后恢复，探测失败则重新打开。分别记录状态、被跳过的次数与用户下单成功率，避免把降级后的低延迟误判为依赖已恢复。',
      '存活探针回答进程还能否运转，就绪探针回答能否接收新流量。实验用读取订单表验证数据库连通性，无法证明可写。生产还需监测读写角色、写入失败率与排空状态，避免数据库短暂异常触发所有实例反复重启。第 11 章给出部署配置。启动时开启 `app.enableShutdownHooks()`，另为生产扩展增加排空状态和后台连接清理。',
      code('src/notifications/worker-lifecycle.ts · 类内片段', `// 将此方法放在已注册的 Nest provider 中，按连接所有权关闭
async beforeApplicationShutdown() {
  this.draining = true
  await this.worker.close()      // 停止领取新任务，等待当前任务结束
  await this.connection.quit()  // 关闭本服务独占的 ioredis 连接
}`),
      '按 [NestJS 生命周期](https://docs.nestjs.com/fundamentals/lifecycle-events)，先调用 onModuleDestroy，再调用 beforeApplicationShutdown，关闭服务连接后进入 onApplicationShutdown。数据库放在最后一步断开，让前面的在途请求和后台任务仍能写入结果。独立通知进程也要自行启用关停钩子。详见 [BullMQ 关闭流程](https://docs.bullmq.io/guide/workers/graceful-shutdown)。',
      '用长请求和正在运行的作业演练终止信号。网关摘除实例需要传播时间，生产可在停止前先进入排空状态并预留传播窗口。为任务自身设置截止时间，编排器宽限期要覆盖排空与连接清理。强制中断后重复执行也不能再发一笔付款。'
    )
  ]
}

const security = {
  id: 9, title: '生产环境安全设计',
  lead: '授权原则和配置见本章。要运行双账号实验或处理告警，可直接看[后端安全实战](#ch18)。让一次登录只授予需要的权限。即使客户端能修改请求内容，也不能指定成交价、替别人下单，或用已经撤销的刷新凭据长期续期。',
  sections: [
    part('HTTPS、浏览器与网关边界',
      '公网只允许 HTTPS 提交凭据，反向代理负责证书与自动续期。跨越不可信网络的内部调用继续使用 TLS，校验对端身份。限制应用端口只接受指定代理，代理统一改写转发头，应用只信任已知代理地址。第 11 章给出入口配置。',
      code('src/main.ts · 浏览器安全扩展', `import helmet from 'helmet'

// 注册在路由之前。替换为实际受控的前端来源
app.use(helmet())
app.enableCors({
  origin: ['https://shop.example.com'],
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token',
                   'Idempotency-Key'],
  exposedHeaders: ['X-Request-Id', 'Retry-After'],
  credentials: true
})`),
      table(['风险', '控制点', '验收结果'],
        ['跨源资源共享（CORS）配置过宽', '按协议、主机和端口精确列出允许来源，凭据请求禁用通配符', '未授权网页无法通过浏览器脚本读取响应，服务端仍独立鉴权'],
        ['跨站请求伪造（CSRF）', '使用 Cookie 的写接口检查 Origin 与绑定会话的 CSRF 令牌，SameSite 补充防护', '缺令牌、来源不符时 403，GET 不改变状态'],
        ['跨站脚本（XSS）', '展示商品名用 textContent，富文本经白名单净化，前端页面部署内容安全策略 CSP', '含 HTML 的商品名按文本显示，策略阻止未经批准的脚本'],
        ['敏感响应被缓存', '会话、个人订单和支付响应设置 Cache-Control: no-store，CDN 跳过相应路径', '切换账户时不会读到另一用户的私有响应']),
      '方法列表包含调价所需的 PATCH。实际调价还要核验当前管理员身份和资源范围。CORS 限制浏览器脚本读取跨源响应，无法代替服务端的身份校验和写入保护。登录前可通过预会话发放一次性 CSRF 令牌，登录成功后重新建立会话。参见 [NestJS 跨域配置](https://docs.nestjs.com/security/cors) 与 [OWASP CSRF 防护](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html)。'
    ),
    part('短期访问令牌与授权',
      'JWT（JSON Web Token）把身份声明与签名放在同一串令牌中。签名能验证来源和完整性，载荷仍可读取。只放必要标识，不放密码、手机号和收货地址。实验用 HS256 和 `JWT_SECRET`，签发与验证方共享密钥。需跨多个服务分发验证能力时，考虑由独立身份服务持有签名私钥。',
      code('src/auth/token.service.ts · 方法体片段', `// JwtModule 已装配从密钥管理服务取得的随机密钥
// 此处 session 是已复核未撤销的服务端会话，expiresAt 为绝对截止时间
const now = Math.floor(Date.now() / 1000)
const end = Math.floor(session.expiresAt.getTime() / 1000)
const expiresIn = Math.min(600, end - now)
if (!Number.isFinite(expiresIn) || expiresIn < 1) throw new UnauthorizedException()
const accessToken = await this.jwt.signAsync(
  { sub: user.id, role: user.role, sid: session.id, iat: now },
  { algorithm: 'HS256', issuer: 'shop-api', audience: 'shop-web',
    expiresIn }
)
// 仅通过 HTTPS 响应返回，浏览器保留在内存
return { accessToken, expiresIn }`),
      '10 分钟是有效期上限，按 JWT 秒级时间戳计算，不得晚于会话绝对到期时间。此方法需从 @nestjs/common 引入 UnauthorizedException。实验 Guard 验证签名、允许算法、签发方 `iss`、受众 `aud`、过期时间 `exp`，并核对主体 `sub` 的格式和用户是否存在。若有 `nbf` 还要验证生效时间。上面新增的会话标识 `sid` 用于高权限接口查询当前会话和角色。不能把实验的测试令牌当成带有效会话的管理员凭据。仅撤销刷新凭据时，已发访问令牌可能一直可用到过期。',
      '第 6 章用角色决定是否可调价，用所有权决定能读哪张订单。对外委托访问可采用 OAuth 2.0 授权码流程与 PKCE（授权码交换证明），登录身份使用 OpenID Connect 并验证身份令牌。回调地址严格匹配，关联并核验本次请求的 state 与 nonce。细节见 [OAuth 安全最佳实践](https://www.rfc-editor.org/rfc/rfc9700.html) 和 [OWASP REST 安全指南](https://cheatsheetseries.owasp.org/cheatsheets/REST_Security_Cheat_Sheet.html)。'
    ),
    part('刷新令牌轮换与注销',
      '访问令牌过期后，浏览器向 `POST /auth/refresh` 发送受保护的 Cookie 和 CSRF 请求头。为此路由采用[会话认证策略](#s6-1)，有效刷新会话应能在访问令牌过期后独立续期。缺少有效会话应返回 401，来源或 CSRF 校验失败返回 403，二者都不能签发新令牌。刷新令牌用高熵随机值生成，数据库只保存摘要、到期时间、已使用时间及所属会话。一次登录产生的多代刷新令牌属于同一个会话族。',
      fig('refresh'),
      '在控制器或守卫中限制请求来源，拒绝缺少 CSRF 令牌的请求。用刷新令牌摘要定位会话，确认 CSRF 令牌与该会话绑定后才能轮换。在事务中锁定会话行，重新读取令牌状态，核对账号可用性、会话撤销标记、绝对到期时间及令牌有效期。单次消费成功后替换 Cookie。若已使用过的令牌再次出现，提交会话撤销记录，随后返回 401。若在事务里抛出业务异常，撤销操作也会被回滚。',
      code('src/auth/refresh.service.ts', `import { createHash, randomBytes } from 'node:crypto'
import type { Response } from 'express'
import { UnauthorizedException } from '@nestjs/common'

const digest = (s: string) => createHash('sha256').update(s).digest('hex')

// 调用方已核对来源和 CSRF。SessionStore 和 TokenService 需按业务实现。
export async function refresh(current: string | undefined, res: Response,
                              sessions: SessionStore, tokens: TokenService) {
  if (!current || !/^[A-Za-z0-9_-]{43}$/.test(current))
    throw new UnauthorizedException()
  const next = randomBytes(32).toString('base64url')
  const result = await sessions.rotate(digest(current), digest(next))
  if (result.status !== 'rotated') throw new UnauthorizedException()
  res.cookie('__Host-refresh', next, {
    httpOnly: true, secure: true, sameSite: 'strict', path: '/',
    expires: result.expiresAt
  })
  res.setHeader('Cache-Control', 'no-store')
  return tokens.issue(result.user, result.session)
}`),
      '示例首次签发和后续轮换都使用 32 个随机字节，经无填充 base64url 编码得到 43 个字符。NestJS 控制器需启用 `@Res({ passthrough: true })`，将解析后的 Cookie 与 Express 响应传给此函数，返回其结果。刷新凭据不得越过会话的绝对截止时间。[短期访问令牌](#s9-2)的 600 秒是上限，实际签发时取它与会话截止秒减去当前秒的较小值。剩余秒数小于 1 时停止签发，并再次确认服务端会话仍然有效。',
      '示例项目默认在 Nest 控制器上要求访问令牌。接入登录、刷新与渠道回调时，为每个入口明确配置独立的认证策略，分别验证登录凭证、会话及 CSRF、渠道签名。刷新不应依赖已过期的访问令牌。不要复用健康检查的免登录标记。该方案假设前后端同站且全程 HTTPS，若同站跨源，浏览器请求登录和刷新接口时还需配置 `credentials: "include"`。`__Host-` 要求不指定 Domain、路径为根且启用 Secure。前端跨标签页协调只允许一个刷新请求在途。若响应丢失导致旧凭据再次发送，严格的重放检测会要求重新登录。注销时 `POST /auth/logout` 先撤销服务端会话，再以相同路径与安全属性清除 Cookie。参见 [MDN Cookie 属性](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie) 与 [RFC 9700 第 4.14 节](https://www.rfc-editor.org/rfc/rfc9700.html#section-4.14)。'
    ),
    part('输入校验、参数化查询与限流',
      '实验通过全局 ValidationPipe 配合 DTO（数据传输对象）校验 `sku` 和 `qty`。开启 `whitelist` 与 `forbidNonWhitelisted` 后，多传 `userId` 或 `totalCents` 将得到 400。查询条件仍需包含服务端身份和业务范围，避免将完整请求对象直接交给 ORM。',
      code('src/orders/list.service.ts · 方法体片段', `// 只允许固定排序方式，列名和方向由代码选择
const orderBy = sort === 'oldest' ? 'asc' : 'desc'
return this.db.order.findMany({
  where: { userId: actor.id },
  orderBy: [{ createdAt: orderBy }, { id: orderBy }],
  select: { id: true, status: true, totalCents: true },
  take: 20
})`),
      '用 Prisma 的结构化查询或参数化 SQL 传值。动态表名、列名和排序方向从受控映射选择，禁止拼接用户输入。查询页大小、文件上传体积和复杂筛选条件也都需要上限。参考 [NestJS 请求校验](https://docs.nestjs.com/techniques/validation)。',
      code('src/limits.module.ts · 限流扩展', `import { Module } from '@nestjs/common'
import { APP_GUARD } from '@nestjs/core'
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler'

@Module({
  imports: [ThrottlerModule.forRoot([{ ttl: 60_000, limit: 60 }])],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }]
})
export class LimitsModule {}`),
      '将 LimitsModule 导入根模块后，上例默认按来源 IP 和处理器限制 60 秒内 60 次，ttl 单位为毫秒。该阈值仅供本地观察 429。经过代理时，先确认代理覆写转发头，应用仅对可信代理地址启用 Express 的 trust proxy。用两个不同来源验证限流不会共享同一代理 IP，也不会由请求伪造来源。',
      '多副本部署使用共享计数存储，并为登录、短信等接口增加账号维度与全局预算。健康探针和渠道回调要独立设计规则，避免共享全局限额导致误摘除或回调丢失。详见 [NestJS 限流](https://docs.nestjs.com/security/rate-limiting)。'
    ),
    part('密钥、依赖与安全审计',
      '把数据库口令、JWT 密钥与支付回调密钥分别管理，按环境拆分访问权限。使用运行时注入或只读密钥卷，禁止写入镜像构建参数、源码、请求日志与前端构建产物。为每把密钥登记所有者、使用方、轮换与紧急失效流程。',
      code('ops/security-check.sh', `# 在受控 CI 环境中按锁文件还原并检查依赖
set -eu
npm ci
failed=0
npm audit --audit-level=high || failed=1
# 单独观察随应用部署的运行依赖
npm audit --omit=dev --audit-level=high || failed=1
exit "$failed"`, 'bash'),
      '[npm audit](https://docs.npmjs.com/cli/v11/commands/npm-audit/) 的级别控制命令失败阈值。依赖审计会向配置的 registry 提交包名及版本等元数据。在获准的仓库和隔离的 CI 作业中，从项目根目录运行 `bash examples/ops/security-check.sh`。第 12 章工作流已执行订单权限回归，审计脚本需按团队的 registry 与出网策略另行接入。结合依赖用途、可达性与修复版本排优先级，升级后做回归测试。CI 还应扫描镜像和意外提交的凭据，限制发布令牌权限。发现密钥外泄时优先吊销并更换，再核查使用记录。',
      check('已检查过期、错误受众和撤销会话。管理员降权后，旧访问令牌不能继续修改价格。',
        '已验证同一刷新凭据只能使用一次，再次使用后会话撤销结果仍然存在。',
        '已核对代理、应用、追踪与错误平台的采集字段，排除 Authorization、Cookie、敏感请求体和支付签名。',
        '审计登录失败、拒绝访问、角色变更、调价与密钥操作。仅记录必要身份标识、动作、结果、时间和请求 ID。',
        '已完成一次密钥轮换演练，验证新版本签发、旧版本过渡与紧急撤销路径。')
    )
  ]
}

export default [modules, storage, reliability, security]
