const table = (heads, ...rows) => ({type:'table',heads,rows})
const code = (lang,file,text) => ({type:'code',lang,file,text:text.trim()})
const note = (title,text,tone='tip') => ({type:'note',tone,title,text})
const fig = id => ({type:'fig',id})
const check = (...items) => ({type:'check',items})
const list = (...items) => ({type:'list',ordered:true,items})

// 发布工作流和独立 PR 工作流对就绪状态使用相同的验收条件。
export const ciReady=String.raw`          status=$(curl -fsS --retry 8 --retry-delay 1 --retry-connrefused \
            --max-time 3 -o "$RUNNER_TEMP/ready.json" -w '%{http_code}' \
            http://127.0.0.1:3000/health/ready)
          test "$status" = 200
          jq -e -s 'length == 1 and .[0].ok == true' "$RUNNER_TEMP/ready.json"`

const tests = {
  id:10, title:'测试与质量保障',
  lead:'把“不会多扣一件货”写成能反复运行的断言。先测业务规则，再把数据库、身份校验和真实网络逐层加回来。做性能回归时，可复用[第 20 章的双版本压测脚本](#s20-2)。',
  sections:[
  {title:'从订单风险倒推测试范围',blocks:[
    '买家点了两次下单，第一次响应在网络上丢失。用户只看到一次成功，后台却可能生成两张订单。只断言 HTTP 201 会漏掉这个错误。验收时还要比对订单 ID、库存变化和业务事件数量。',
    table(['层次','输入与依赖','通过条件'],
      ['单元测试','金额换算、状态转换，替换外部 I/O','2 件茶合计 5 000 分。非法数量、溢出必须失败。'],
      ['集成测试','订单服务 + 真实 PostgreSQL，库存设为 1','两个不同键并发竞争最后一件，只有一张订单提交，库存为 0。'],
      ['端到端测试（E2E）','运行中的 NestJS，走认证、参数校验和真实数据库','重复请求返回同一 ID。缺失令牌返回 401，非法数量返回 400。'],
      ['契约与故障测试','对照 OpenAPI，模拟消息服务短暂离线','响应字段类型未漂移。恢复后能补发事件，重复消费不重复通知。'],
      ['负载与压力测试','固定到达速率测延迟，逐步加压找极限','记录吞吐、尾延迟、错误率、瓶颈和停止加压后的恢复时间。']),
    note('先跑随附项目','按[第 3 章](#ch3)启动专用测试库和 API，先执行 `npm test` 做冒烟检查。下面的 Jest、Supertest 和 k6 是可选扩展，示例写入测试订单。每轮从独立数据库和固定初始库存开始，关闭真实支付、短信与邮件出口。','warn')
  ]},
  {title:'用 Jest 固定金额计算规则',blocks:[
    '在仓库根目录安装测试工具。将压缩包 `examples/` 中的 jest.config.cjs、src/amount.ts 和 test/ 下所需文件按相对路径复制到项目根目录。在 OrdersService 中导入 amountCents，并把创建订单时的乘法替换为 `amountCents(p.priceCents, qty)`，再重新编译启动。单价取自数据库，客户端只提交商品编码与数量。示例数据库使用 PostgreSQL 的 32 位整数保存分值，因此还要检查列的上限。',
    code('bash','终端 · shop-api',`npm install -D jest@29 ts-jest@29 @types/jest@29 supertest @types/supertest`),
    code('ts','src/amount.ts',`export function amountCents(price: number, qty: number) {
  const total = price * qty
  if (!Number.isSafeInteger(price) || price < 1 || price > 40_000_000 ||
      !Number.isSafeInteger(qty) || qty < 1 || qty > 50 ||
      !Number.isSafeInteger(total) || total > 2_147_483_647) {
    throw new RangeError('金额或数量超出范围')
  }
  return total
}`),
    code('ts','test/amount.spec.ts',`import { expect, test } from '@jest/globals'
import { amountCents } from '../src/amount'

test.each([[2500, 1, 2500], [2500, 2, 5000], [40_000_000, 50, 2_000_000_000]])(
  '按分计算单价 %i、数量 %i 的总额',
  (price, qty, total) => expect(amountCents(price, qty)).toBe(total)
)
test.each([[2500, 0], [2500, 51], [2500, 1.5], [-1, 2], [40_000_001, 1], [2_000_000_000, 2]])(
  '拒绝不合法的单价 %i 或数量 %f',
  (price, qty) => expect(() => amountCents(price, qty)).toThrow(RangeError)
)`),
    code('js','jest.config.cjs',`module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/src', '<rootDir>/test'],
  testMatch: ['**/test/**/*.spec.ts'],
  transform: { '^.+[.]tsx?$': ['ts-jest', {
    tsconfig: { rootDir: '.', module: 'CommonJS', esModuleInterop: true }
  }] },
  collectCoverageFrom: ['src/amount.ts'],
  coverageThreshold: { global: { lines: 90, branches: 75 } }
}`),
    '执行 `npx jest test/amount.spec.ts --coverage`，应有 9 个用例通过，含 3 组合法输入与 6 组拒绝路径。覆盖率门槛只针对提取的函数，是演示值。把计价公式故意改错一次，确认测试能发现，再恢复原实现。如果测试仍通过，先修正断言。参考 [Jest 配置](https://jestjs.io/docs/configuration)。'
  ]},
  {title:'用真实请求验证幂等与事务',blocks:[
    '这里让 Supertest 访问本机正在运行的服务，用同一个用户和同一个键同时下单。用 `npm run seed` 初始化实验用户。每次测试新建一个单价 2 500 分、库存 10 的规格，保留本轮订单便于复核。确保 API 与断言连接同一个独立本地库。',
    code('ts','test/orders.spec.ts',`import 'dotenv/config'
import '../scripts/local.cjs'
import { randomUUID } from 'node:crypto'
import { afterAll, expect, test } from '@jest/globals'
import { PrismaClient } from '@prisma/client'
import request from 'supertest'

const { PORT = '3000' } = process.env
const api = request('http://127.0.0.1:' + PORT)
const db = new PrismaClient()
const sku = 'JEST-' + randomUUID().slice(0, 12)
const stock = async () => (await db.product.findUniqueOrThrow({
  where: { sku }
})).stock
afterAll(() => db.$disconnect())

test('并发重放仅扣一次库存', async () => {
  const token = process.env.TEST_TOKEN
  if (!token) throw Error('缺少测试令牌')
  await db.product.create({ data: { sku, title: '测试茶', priceCents: 2500, stock: 10 } })
  const key = randomUUID()
  const post = (qty: number) => api.post('/orders')
    .set('Authorization', 'Bearer ' + token)
    .set('Idempotency-Key', key).redirects(0).timeout(4000).send({ sku, qty })
  const before = await stock()
  const [a, b] = await Promise.all([post(1), post(1)])
  expect([a.status, b.status]).toEqual([201, 201])
  expect(a.body.id).toBeTruthy()
  expect(b.body.id).toBe(a.body.id)
  expect(a.body.totalCents).toBe(2500)
  await post(2).expect(409) // 相同键不能改变订单内容
  expect(await stock()).toBe(before - 1)
  expect(await db.order.count({ where: { idempotencyKey: key } })).toBe(1)
  expect(await db.outbox.count({ where: { orderId: a.body.id } })).toBe(1)
}, 15000)`),
    code('bash','终端 B · Bash，服务已启动，沿用本地 .env',`(
  set -eu
  TEST_TOKEN="$(npm run token --silent)"
  export TEST_TOKEN
  npx jest test/orders.spec.ts --runInBand
)`),
    '再运行[第 15 章的并发实验](#s15-2)，用两个不同的键竞争最后一件商品，断言状态码排序后为 `[201, 409]`，并核对库存、订单和 Outbox 事件。如果数据库回滚后还产生了通知，检查事件是否在事务提交前发送。进程内测试也可以用 [Nest 测试模块](https://docs.nestjs.com/fundamentals/testing) 创建应用，记得复用启动时的验证管道并在结束时关闭应用。'
  ]},
  {title:'用 k6 区分重试负载与新单吞吐',blocks:[
    '模拟网络抖动导致的重放风暴。准备步骤只创建一张订单，所有虚拟用户随后用同一个键重试。下面的速率、时长和阈值用于演示验收方式，不能据此推断系统容量。',
    code('js','test/replay.k6.js',`import http from 'k6/http'
import { check } from 'k6'

const { TEST_PORT, TEST_SKU, TEST_TOKEN, TEST_KEY } = __ENV
if (!/^[1-9][0-9]{0,4}$/.test(TEST_PORT) || Number(TEST_PORT) > 65535 ||
    !TEST_TOKEN || !TEST_KEY || !/^K6-[a-f0-9-]{36}$/.test(TEST_SKU))
  throw Error('请从项目根目录运行 node scripts/replay.cjs')

export const options = {
  scenarios: { replay: {
    executor: 'constant-arrival-rate', rate: 10, timeUnit: '1s',
    duration: '30s', preAllocatedVUs: 5, maxVUs: 20
  } },
  thresholds: {
    http_req_failed: ['rate<0.01'], checks: ['rate==1'],
    http_req_duration: ['p(95)<300'], dropped_iterations: ['count==0']
  }
}
function send(key) {
  return http.post('http://127.0.0.1:' + TEST_PORT + '/orders',
    JSON.stringify({ sku: TEST_SKU, qty: 1 }), {
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + TEST_TOKEN,
        'Idempotency-Key': key
      }, timeout: '3s', redirects: 0
    })
}
export function setup() {
  const key = TEST_KEY
  const r = send(key)
  if (r.status !== 201 || !r.json('id')) throw Error('检查令牌和库存')
  return { key, id: r.json('id') }
}
export default function ({ key, id }) {
  check(send(key), { '同一订单': r => r.status === 201 && r.json('id') === id })
}`),
    '安装 k6 命令行工具，确认 `k6 version` 正常。把 `examples/test/replay.k6.js` 和 `examples/scripts/replay.cjs` 分别复制到项目的 test 和 scripts 目录。保持 API 运行，在项目根执行 `node scripts/replay.cjs`。脚本读取本地端口，创建独立商品，给子进程传入一次实验所需的[环境变量](https://grafana.com/docs/k6/latest/using-k6/environment-variables/)。HTTP 请求只发往本机，并[禁止跟随重定向](https://grafana.com/docs/k6/latest/javascript-api/k6-http/params/)。',
    code('js','scripts/replay.cjs',`require('./local.cjs')
const token = require('./token.cjs')
const { randomUUID } = require('node:crypto')
const { spawnSync } = require('node:child_process')
const assert = require('node:assert/strict')
const db = new (require('@prisma/client').PrismaClient)()
const sku = 'K6-' + randomUUID(), key = randomUUID()

async function run() {
  await db.product.create({ data: { sku, title: '重放实验', priceCents: 2500, stock: 1 } })
  const result = spawnSync('k6', ['run', '--quiet', '--no-usage-report', 'test/replay.k6.js'], {
    stdio: 'inherit', windowsHide: true, timeout: 90000,
    env: {
      PATH: process.env.PATH, SystemRoot: process.env.SystemRoot,
      HOME: process.env.HOME, USERPROFILE: process.env.USERPROFILE,
      TEST_PORT: process.env.PORT || '3000', TEST_SKU: sku,
      TEST_TOKEN: token, TEST_KEY: key
    }
  })
  if (result.error) throw result.error
  assert.equal(result.status, 0, 'k6 执行失败，请检查输出和阈值')
  const product = await db.product.findUniqueOrThrow({ where: { sku } })
  const orders = await db.order.findMany({ where: { sku }, include: { events: true } })
  assert.equal(product.stock, 0)
  assert.equal(orders.length, 1)
  assert.equal(orders[0].idempotencyKey, key)
  assert.deepEqual(orders[0].events.map(e => e.kind), ['OrderCreated'])
  console.log(sku, '库存 0，订单 1，创建事件 1')
}
run().finally(() => db.$disconnect())`),
    '按每秒 10 次持续 30 秒，目标约 300 次重放，另有 setup 的一次下单。核对实际迭代数、丢弃数、订单 ID 和最后的数据库断言。令牌失效、返回其他订单或未达到 [k6 阈值](https://grafana.com/docs/k6/latest/using-k6/thresholds/) 均应让演练失败。若进程中断，按测试商品前缀 K6- 核查本轮残留数据。',
    note('本机回放结果','本次用 Windows、Node.js 24、PostgreSQL 17 和 k6 2.4.0 运行随包示例。首次下单后实际重放 301 次，订单 ID 全部相同。总计 302 个请求，失败和丢弃迭代均为 0，HTTP 耗时 P95 为 6.08 ms。另一轮记录了 300 次重放，固定到达率下以实际迭代数为准。两个独立商品都只生成一张订单、一条创建事件。这里测的是本机同键重放，不能用来估算公网新单延迟。'),
    '测新单写入时，改用每次迭代唯一的键、多用户和多种商品，预置足量库存。分别记录热销单品和均匀流量两组结果。逐级加压时，一旦触及约定错误预算或资源上限就停，记录恢复时间和未完成请求数。'
  ]},
  {title:'代码评审与上线准入',blocks:[
    '准备评审一笔具体变更时，可先做[两件商品的漏检实验](#s19-1)，再逐项核对[人工评审清单](#s19-3)。[AI 评审提示词](#s19-4)和[合并门禁模板](#s19-8)可以直接复制。',
    check('评审者能从需求追到测试断言，越权、重复提交和库存不足均有反例。','数据库约束已在真实 PostgreSQL 验证，旧服务仍能读写迁移后的表。','在干净环境重建依赖并通过类型检查、构建、冒烟和本次变更相关的回归测试。','压测报告注明机器规格、数据量、预热过程、错误率、P95 与 P99，附上一版本对照。','已指定发布值守人，写明触发回滚的条件和回滚后的复验方法。')
  ]}]
}

const deploy = {
  id:11,title:'容器化与服务器部署',
  lead:'先在一台 Linux 主机上说清每个端口、密钥和数据卷归谁管理，再决定是否引入集群。两条部署路线复用同一份应用镜像。',
  sections:[
  {title:'划分公网入口与数据网络',blocks:[
    fig('docker'),
    '客户端只连接宿主机的 Nginx。Nginx 终止 HTTPS，加上可信的转发头，代理到仅绑定回环地址的 API。容器内部用服务名访问数据库和 Redis，网络变化时无需写死容器 IP。迁移进程完成后退出，扩展队列时再单独部署 Worker。',
    table(['边界','允许的流量','检查方式'],
      ['公网 → Nginx','443 提供业务，80 只做跳转或证书验证','从外部检查 HTTPS、证书链和域名，不允许直接访问 3000。'],
      ['运维入口','SSH 只接受经授权的管理网或堡垒机','使用非 root 管理账户、密钥认证和会话审计。'],
      ['宿主机 → API','127.0.0.1:3000，容器监听 0.0.0.0:3000','宿主机访问 /health/ready，未就绪时应返回非 2xx。'],
      ['应用网络','PostgreSQL 5432、Redis 6379 不发布到宿主机','核对实际端口绑定。敏感业务使用私网、传输加密和分权账户。']),
    '以下示例适合单机演练。在受支持的 Linux 主机更新安全补丁，开启时间同步，按 [Docker Engine 安装指南](https://docs.docker.com/engine/install/) 安装引擎和 Compose v2 插件，另装 Nginx、OpenSSL 和 curl。预先配置日志轮转与磁盘告警，验证安全组和主机防火墙的实际生效范围。容器管理权限只授予受信任的运维人员。',
    code('bash','终端 · 主机预检',`docker version
docker compose version
nginx -v
timedatectl status
df -h
ss -lnt`),
    note('进程由谁拉起','直接运行在虚拟机上的 Node 服务可由 systemd 或 PM2 托管，PM2 的 cluster 模式可扩展进程。容器示例让 Node 直接接收终止信号，由 Compose 或 Kubernetes 管理重启和副本。多进程会分别占用数据库连接，扩容前要重算总数。')
  ]},
  {title:'从一份 Dockerfile 构建应用与迁移镜像',blocks:[
    '压缩包把部署模板放在 `examples/`，避免误触发正式部署。使用一份新解压的项目副本，从该目录把 `Dockerfile`、`.dockerignore` 和 `compose.deploy.yaml` 复制到 shop-api 根目录。不要用 `examples/` 作为构建目录。保留与 package.json 匹配的 package-lock.json。构建上下文采用白名单，避免密钥和开发机依赖进入镜像。生成和运行 Prisma 客户端使用同一 Debian 基底，避免原生引擎平台不匹配。',
    code('text','.dockerignore',`*
!Dockerfile
!package.json
!package-lock.json
!tsconfig.json
!prisma/
!prisma/**
!src/
!src/**`),
    code('dockerfile','Dockerfile',`FROM node:24-bookworm-slim AS base
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*

FROM base AS deps
COPY package*.json ./
COPY prisma ./prisma
# 只为解析 Schema 提供占位地址，生成客户端不需要连接真实数据库
RUN export DATABASE_URL=postgresql://localhost:5432/build_only HUSKY=0 && \\
    npm ci && ./node_modules/.bin/prisma generate

# 一次性迁移镜像保留 Prisma CLI
FROM deps AS migrate
USER node
CMD ["./node_modules/.bin/prisma", "migrate", "deploy"]

FROM deps AS build
COPY tsconfig.json ./
COPY src ./src
RUN npm run build && npm prune --omit=dev --ignore-scripts

# 运行镜像不复制测试脚本和迁移文件，只启动 API
FROM base AS runtime
ARG APP_REVISION=local
ENV NODE_ENV=production PORT=3000 HOST=0.0.0.0 APP_REVISION=$APP_REVISION
COPY --from=build /app/node_modules ./node_modules
COPY --from=deps /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=build /app/dist ./dist
COPY package.json ./
USER node
RUN node -e "new (require('@prisma/client').PrismaClient)()"
EXPOSE 3000
CMD ["node", "dist/main.js"]`),
    '按 [Docker 多阶段构建](https://docs.docker.com/build/building/multi-stage/) 分别指定 `--target runtime` 和 `--target migrate`。应用镜像单独复制 [Prisma 6 默认生成目录](https://www.prisma.io/docs/orm/v6/prisma-client/setup-and-configuration/generating-prisma-client)，在最终用户身份下检查能否实例化客户端。迁移镜像保留迁移历史与 CLI。真实连接串只在运行时注入。生产构建应固定经审核的基础镜像摘要、扫描依赖和镜像，并定期更新。`npm prune --omit=dev` 仍可能保留满足运行依赖的工具包，按最终镜像清单核对。'
  ]},
  {title:'Compose 编排与持久化',blocks:[
    '这套 Compose 文件以全新数据卷为前提。API 在数据库就绪、迁移成功且 Redis 可用后才启动。依赖的健康条件仅协调启动顺序，运行中仍需由应用处理连接中断。参见 [Compose 依赖条件](https://docs.docker.com/compose/how-tos/startup-order/)。',
    code('yaml','compose.deploy.yaml',`name: shop-demo
x-db-url: &db-url "postgresql://shop:\${PG_PASSWORD:?set PG_PASSWORD}@db:5432/shop?schema=public&connection_limit=5"
services:
  db:
    image: postgres:17-bookworm
    environment:
      POSTGRES_USER: shop
      POSTGRES_DB: shop
      POSTGRES_PASSWORD: "\${PG_PASSWORD:?set PG_PASSWORD}"
    volumes: ["pgdata:/var/lib/postgresql/data"]
    restart: unless-stopped
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -h 127.0.0.1 -U shop -d shop"]
      interval: 5s
      timeout: 3s
      retries: 12
  redis:
    image: redis:7-alpine
    command: ["redis-server", "--appendonly", "yes", "--maxmemory-policy", "noeviction"]
    volumes: ["redisdata:/data"]
    restart: unless-stopped
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 5s
      timeout: 3s
      retries: 12
  migrate:
    build: { context: ., target: migrate }
    environment:
      DATABASE_URL: *db-url
    depends_on:
      db: { condition: service_healthy }
    restart: "no"
  api:
    build: { context: ., target: runtime }
    environment:
      DATABASE_URL: *db-url
      REDIS_URL: redis://redis:6379
      JWT_SECRET: "\${JWT_SECRET:?set JWT_SECRET}"
    ports: ["127.0.0.1:3000:3000"]
    depends_on:
      migrate: { condition: service_completed_successfully }
      redis: { condition: service_healthy }
    restart: unless-stopped
    stop_grace_period: 30s
    healthcheck:
      test: ["CMD", "node", "-e", "fetch('http://127.0.0.1:3000/health/ready').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
      interval: 10s
      timeout: 4s
      retries: 4
volumes:
  pgdata: {}
  redisdata: {}`),
    '如果已在本机运行开发版 API，先停止它，避免 3000 端口冲突。Shell 中已导出的变量会覆盖 [Compose 环境文件](https://docs.docker.com/compose/how-tos/environment-variables/variable-interpolation/)，所以下面只在子 Shell 中清除这两个同名变量。不要将完整的配置展开到共享日志。',
    code('bash','终端 · Linux 主机首次演练',`(
set -eu
unset PG_PASSWORD JWT_SECRET
# 在非版本库路径首次生成，后续部署保留原值
umask 077
conf="$HOME/.shop-demo.env"
if [ ! -e "$conf" ]; then
  pw="$(openssl rand -hex 32)"
  secret="$(openssl rand -hex 32)"
  printf 'PG_PASSWORD=%s\\nJWT_SECRET=%s\\n' "$pw" "$secret" > "$conf"
fi
shopcompose() { docker compose --env-file "$conf" -f compose.deploy.yaml "$@"; }
shopcompose config --quiet
shopcompose up -d --build || { shopcompose logs --tail 40 migrate api; exit 1; }
shopcompose ps -a
shopcompose logs --tail 40 migrate api
curl --fail --retry 8 --retry-delay 2 --retry-connrefused --max-time 5 http://127.0.0.1:3000/health/ready
)`),
    '预期迁移服务状态为 Exited (0)，API 随后变为 healthy。这里验证启动链路，生产模式不会生成测试账号或签发测试令牌。数据卷随容器替换保留，主机故障仍可能丢数据。对数据库做异机加密备份并定期在隔离环境恢复，验证订单数、约束和恢复用时。已有数据卷改环境变量不会自动轮换库内密码。',
    note('演练与生产的权限差异','此单机示例共享了数据库初始化账户，并依赖单独的 Docker 网络隔离 Redis。生产环境应拆分只执行迁移的账户与只读写业务表的账户，启用 Redis ACL 和传输加密，通过密钥管理服务注入凭据。BullMQ 队列与可淘汰缓存分实例，并监控队列内存上限。','warn')
  ]},
  {title:'Nginx 反向代理与 TLS 验收',blocks:[
    '将 api.example.com 替换为自己的已解析域名。先用证书管理工具完成域名验证，准备包含中间证书的 fullchain.pem 和仅服务账户可读取的私钥。示例文件由主配置的 http 块加载。直连用户时覆盖来访者自带的转发头，前置 CDN 时只信任明确允许的代理网段。',
    code('nginx','/etc/nginx/conf.d/shop.conf',`log_format shop_min 'time=$time_iso8601 method=$request_method status=$status '
                    'gateway_id=$request_id app_id=$upstream_http_x_request_id '
                    'duration_s=$request_time upstream_s="$upstream_response_time"';
upstream shop_api {
    server 127.0.0.1:3000;
    keepalive 16;
}
server {
    listen 80;
    server_name api.example.com;
    access_log /var/log/nginx/shop-access.log shop_min;
    return 308 https://api.example.com$request_uri;
}
server {
    listen 443 ssl;
    server_name api.example.com;
    access_log /var/log/nginx/shop-access.log shop_min;
    ssl_certificate     /etc/letsencrypt/live/api.example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/api.example.com/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    client_max_body_size 1m;

    # 公网只转发下单与订单详情。健康检查与监控从受限内网访问。
    location / { return 404; }
    location ~ ^/orders(?:/[a-zA-Z0-9_-]+)?/?$ {
        proxy_pass http://shop_api;
        proxy_http_version 1.1;
        proxy_set_header Connection "";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $remote_addr;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_connect_timeout 2s;
        proxy_read_timeout 10s;
        proxy_send_timeout 10s;
    }
}`),
    code('bash','终端 · 检查后平滑重载',`sudo nginx -t && sudo systemctl reload nginx
curl -sS -I http://api.example.com/orders
curl -fsS http://127.0.0.1:3000/health/ready
curl -sS -o /dev/null -w '%{http_code}\\n' -X POST https://api.example.com/orders
for endpoint in health/live health/ready metrics docs docs-json docs-yaml; do
  curl -sS -o /dev/null -w "$endpoint %{http_code}\\n" "https://api.example.com/$endpoint"
done`),
    '在代理主机使用 Bash 验收。HTTP 应返回 308，本机就绪检查返回 ok。公网 HTTPS 证书校验应通过，未登录下单返回 401，内部路径均应返回 404。该 [location](https://nginx.org/en/docs/http/ngx_http_core_module.html#location) 仅覆盖示例订单路径，新增业务路由要单独评审。客户端从首次请求起使用 HTTPS，避免向重定向入口提交敏感信息。访问日志用 gateway_id 标识一次入口请求，app_id 取自上游 X-Request-Id。未收到上游响应时仍保留入口记录，app_id 可能为短横线。duration_s 为秒，换算成[慢接口案例](#s17-3)的 edgeMs 时需乘 1000。`upstream_s` 是[上游耗时](https://nginx.org/en/docs/http/ngx_http_upstream_module.html#var_upstream_response_time)，多次尝试时可包含多个值。当前模板只记录最终上游的响应 ID，逐跳关联需补追踪。另检查错误日志与上游采集的脱敏。设置证书续期后的配置检查和重载钩子，监控证书到期时间。[proxy_read_timeout](https://nginx.org/en/docs/http/ngx_http_proxy_module.html#proxy_read_timeout) 限制两次读取之间的等待。若要控制总耗时，还需设置应用截止时间和更短的数据库、外部服务超时。'
  ]},
  {title:'Kubernetes 就绪、滚动替换与退出',blocks:[
    '需要跨主机调度和滚动替换时，可沿用镜像并改用 Kubernetes。示例假定已有私有镜像拉取权限、独立数据库和 Redis。分别在 staging 与 production 命名空间创建 shop-api-env Secret，提供 DATABASE_URL、JWT_SECRET 和 REDIS_URL，另建 shop-migrate-env 只放迁移账户的 DATABASE_URL。用集群密钥管理流程创建，避免将凭据提交到清单。',
    code('yaml','ops/shop.yaml',`apiVersion: apps/v1
kind: Deployment
metadata: { name: shop-api, labels: { app: shop-api } }
spec:
  replicas: 2
  revisionHistoryLimit: 5
  strategy:
    type: RollingUpdate
    rollingUpdate: { maxSurge: 1, maxUnavailable: 0 }
  selector:
    matchLabels: { app: shop-api }
  template:
    metadata:
      labels: { app: shop-api }
    spec:
      automountServiceAccountToken: false
      terminationGracePeriodSeconds: 30
      containers:
        - name: api
          image: ghcr.io/example/shop-api:bootstrap
          ports: [{ name: http, containerPort: 3000 }]
          envFrom: [{ secretRef: { name: shop-api-env } }]
          resources:
            requests: { cpu: 100m, memory: 192Mi }
            limits: { cpu: "1", memory: 512Mi }
          securityContext:
            runAsNonRoot: true
            runAsUser: 1000
            allowPrivilegeEscalation: false
            capabilities: { drop: ["ALL"] }
          startupProbe:
            httpGet: { path: /health/live, port: http }
            periodSeconds: 2
            failureThreshold: 30
          readinessProbe:
            httpGet: { path: /health/ready, port: http }
            periodSeconds: 5
            timeoutSeconds: 2
          livenessProbe:
            httpGet: { path: /health/live, port: http }
            periodSeconds: 10
            timeoutSeconds: 2
---
apiVersion: v1
kind: Service
metadata: { name: shop-api, labels: { app: shop-api } }
spec:
  selector: { app: shop-api }
  ports: [{ port: 80, targetPort: http }]`),
    '首次部署先用迁移镜像执行一次迁移，再把清单的 bootstrap 地址换成已推送的应用镜像摘要。[首次部署步骤](#s12-2)给出命令。通过 Ingress 或网关添加域名和 TLS，公网业务入口禁止探针、文档和监控端点。注入方式为 envFrom，更新 [Secret](https://kubernetes.io/docs/tasks/inject-data-application/distribute-credentials-secure/) 后要受控替换容器并逐个确认新版本生效。资源值只是演练起点。副本上线时要为临时增加的 Pod 预留 CPU、内存与数据库连接。',
    '启动探针给冷启动留时间。就绪探针判断实例能否接收订单，数据库不可用时可返回 503。存活探针只检查进程，避免依赖故障造成所有 Pod 重启。Nest 应启用 `app.enableShutdownHooks()`，收到 SIGTERM 后停止取新任务、等待在途请求，再关闭队列和数据库连接。用持续请求验证整个退出过程。参考 [Kubernetes 探针](https://kubernetes.io/docs/concepts/workloads/pods/probes/) 与 [Nest 生命周期](https://docs.nestjs.com/fundamentals/lifecycle-events)。',
    table(['发布方案','如何切流','出错时如何恢复'],
      ['滚动','按批次增加新副本、减少旧副本，期间两版并存。','恢复上一镜像，检查新旧代码是否都能使用当前表结构。'],
      ['蓝绿','准备两套完整环境，验收后切换服务指向。','把流量切回保留的旧环境，核对切换期间写入的数据。'],
      ['灰度','按用户分组或权重逐级放量，对照新旧两组。','暂停放量并将新版本权重调至零，继续追踪已产生的异步任务。'])
  ]}]
}
// chapter 12
const delivery = {
  id:12,title:'CI/CD 自动化发布',
  lead:'一笔订单的行为应在合并前得到验证。合并后只构建一次镜像，把通过预发布验收的同一个摘要交给生产环境。',
  sections:[
  {title:'从提交到可回退的发布',blocks:[
    fig('cicd'),
    '示例在创建或更新拉取请求、推送到 main 时触发持续集成（CI），运行静态检查、构建与测试。持续交付（CD）把主分支提交变成带 SHA-256 摘要的镜像。预发布验证通过后，审批人核对变更、数据库兼容性与告警，再放行生产。测试失败就停止，避免用后续操作掩盖错误。',
    table(['关口','证据','失败时的处理'],
      ['本地提交与 PR','小步提交，说明受影响的接口、迁移和回退方式。','分支保护要求评审和 CI 通过，测试环境禁用线上凭据。'],
      ['制品入库','记录 Git 提交、应用镜像摘要和迁移镜像摘要。','构建或扫描失败时禁止晋级，禁止用 latest 猜测版本。'],
      ['预发布','迁移记录、健康状态、匿名访问订单接口返回 401、代表性订单验收记录。','停在预发布。核对环境、权限和数据，不绕过失败步骤。'],
      ['生产','确认镜像摘要、看板基线、值守人和回退窗口。','验证失败恢复旧镜像。数据库变更单独评估。']),
    '下面的配置分成工作流和发布脚本两个文件。最小项目提供类型检查、编译、Node 冒烟测试与[双账号权限回归](#s18-3)。测试章的 Jest 文件齐备时也运行 Jest。持续性能测试、镜像漏洞扫描和带身份的预发布交易还需接入团队自己的测试环境。'
  ]},
  {title:'先配置环境、权限与首次部署',blocks:[
    list(
      '在独立的示例仓库准备 Dockerfile、.dockerignore、ops/shop.yaml 和 ops/release.sh，文件内容可从 `examples/` 按相对路径复制。Shell 文件使用 LF 换行。首次部署完成前，工作流保留在 examples 下。允许 Actions 发布至 GitHub Container Registry（GHCR），确保集群可拉取两个镜像。',
      '在 GitHub 创建 staging 和 production 两个 Environment，限制部署分支为 main。为 production 配置必需审核者并禁止自审。仅声明 environment 字段不能自动建立审批流程，先确认仓库套餐支持该保护规则。',
      '每个环境设置变量 API_URL，值为发布执行器可达的受限 HTTPS 验收入口，不带末尾斜杠。该入口只允许受信执行器检查 `/health/ready` 和 `/orders`，须先配置专用网络连接与访问控制。下方 ubuntu-24.04 执行器需预先具备私网连接，否则将发布作业改在具备相应网络及工具的受控执行器上运行。第 11 章的公网入口会拒绝探针路径，不能直接用作这里的 API_URL。优先使用 OpenID Connect（OIDC）换取短期部署凭据。下方示例为兼容已有集群，使用环境级 Secret KUBE_CONFIG_B64 保存经 Base64 编码的专用 kubeconfig。Base64 不提供保密性。只授予目标命名空间所需操作，包括读取和观察 Deployment、更新指定 Deployment、创建和读取迁移 Job。创建工作负载可能间接获得同一命名空间的 Secret，按[集群授权建议](https://kubernetes.io/docs/concepts/security/rbac-good-practices/)隔离环境并限制允许的镜像与凭据挂载。',
      '本例要求 Linux 执行器拥有 docker buildx、jq、curl、kubectl 和访问对应集群的网络。私有集群应采用隔离的专用部署执行器。不要在有生产权限的执行器上运行外部 PR。',
      '先在独立测试库通过第 10 章回归检查。首次发布由具备相应权限的维护者准备目标命名空间、Secret、拉取权限和入口。以下示例使用 Linux Bash、已登录 GHCR 的 Docker 和已核对目标的 kubectl。'),
    code('bash','终端 · 首次构建，在干净的 Git 工作区执行',`# 将 OWNER_REPO 设置为真实的小写 owner/repository，先校验登录账户
(
  set -euo pipefail
  test -z "$(git status --porcelain)"
  rev="$(git rev-parse HEAD)"
  out="$(mktemp)"
  trap 'rm -f "$out"' EXIT
  for target in runtime migrate; do
    repo="ghcr.io/\${OWNER_REPO:?set OWNER_REPO}-$target"
    docker buildx build --platform linux/amd64 --target "$target" \\
      --build-arg APP_REVISION="$rev" --tag "$repo:$rev" --push --metadata-file "$out" .
    digest="$(jq -er '."containerimage.digest"' "$out")"
    echo "$target  $repo@$digest"
  done
)`),
    '在当前终端分别把上面两行完整的镜像地址（含 @sha256 摘要）导出为 `IMAGE` 和 `MIGRATION`。先运行 `kubectl config current-context`，确认目标集群和命名空间。首次迁移使用当前运维身份，只对尚无 Deployment 的新环境执行。',
    code('bash','终端 · 先初始化 staging',`(
  set -euo pipefail
  ns=staging
  [[ "$IMAGE" =~ ^ghcr[.]io/[a-z0-9._/-]+@sha256:[a-f0-9]{64}$ ]]
  bash ops/release.sh "$ns" init
)`),
    '迁移成功后、启动首个副本前，检查运行账户的[数据库授权](https://www.postgresql.org/docs/17/sql-grant.html)。假设业务角色 shop_api 已创建并能连接目标数据库，迁移角色是表的所有者，Prisma 使用 public 模式。在对应库以对象所有者身份执行下列示例。已有授权不会被 GRANT 收回，须另查角色继承和公共权限。CI 的单账户测试无法验证这一点。',
    code('sql','ops/grant-api.sql',`-- 对应本书最小下单 API。不向应用开放建表、删表、密码摘要或事件投递权限。
GRANT USAGE ON SCHEMA public TO shop_api;
GRANT SELECT (id) ON TABLE public."User" TO shop_api;
GRANT SELECT, UPDATE (stock) ON TABLE public."Product" TO shop_api;
GRANT SELECT, INSERT ON TABLE public."Order", public."Outbox" TO shop_api;`),
    '每次新增表或字段都要检查两版应用的权限。后续发布可由经审查的迁移或授权步骤先补齐所需权限，再滚动变更。就绪检查只读 Order 表，必须另用业务身份在预发布验证下单和重放。投递器需要独立授权。确认仍处于同一目标上下文，再应用首版清单。',
    code('bash','终端 · 授权后启动 staging 首版',`(
  set -euo pipefail
  ns=staging
  [[ "$IMAGE" =~ ^ghcr[.]io/[a-z0-9._/-]+@sha256:[a-f0-9]{64}$ ]]
  sed "s|ghcr.io/example/shop-api:bootstrap|$IMAGE|" ops/shop.yaml |
    kubectl -n "$ns" apply -f -
  kubectl -n "$ns" rollout status deployment/shop-api --timeout=180s
  kubectl -n "$ns" get svc shop-api
)`),
    '核对入口、TLS、就绪和授权，并在 staging 验收测试订单。经生产审批后，在已核对的生产上下文中用同一对摘要执行一次迁移、业务授权和首次部署。两段命令都要将 ns 改为 production。两个环境均有可用版本后，再将 `examples/.github/workflows/release.yml` 复制到仓库根下的 `.github/workflows/release.yml` 并提交。后续发布只更新镜像，资源、探针和 Service 变更需要另行评审应用，切勿直接应用保留 bootstrap 占位符的文件。',
    '配置依据可查阅 [GitHub 环境保护](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments) 和 [镜像发布指南](https://docs.github.com/en/actions/how-tos/use-cases-and-examples/publishing-packages/publishing-docker-images)。'
  ]},
  {title:'GitHub Actions 完整工作流',blocks:[
    '如果暂时只做 PR 检查，可选用[第 19 章的独立工作流](#s19-8)。它要求先配置 lint 和格式检查，不含镜像推送或部署任务。',
    '示例假定 main 为发布分支，执行器与目标均使用 Linux amd64。PR 任务的仓库令牌只授予读取内容的权限。主分支的发布工作流串行执行，[默认并发策略](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-workflow-concurrency)可能由更新的提交替换仍在排队的任务。临时数据库服务使用一次性测试参数，真实环境的连接串由集群保管。',
    code('yaml','.github/workflows/release.yml',`name: shop-api
on:
  pull_request:
  merge_group:
  push:
    branches: [main]
permissions:
  contents: read
concurrency:
  group: shop-\${{ github.ref }}
  cancel-in-progress: \${{ github.event_name == 'pull_request' }}

jobs:
  verify:
    runs-on: ubuntu-24.04
    timeout-minutes: 15
    services:
      postgres:
        image: postgres:17
        env:
          POSTGRES_USER: ci
          POSTGRES_DB: shop_test
          POSTGRES_PASSWORD: ci_only
        ports: ["5432:5432"]
        options: >-
          --health-cmd "pg_isready -h 127.0.0.1 -U ci -d shop_test"
          --health-interval 5s --health-timeout 3s --health-retries 12
    env:
      NODE_ENV: test
      HUSKY: "0"
      HOST: 127.0.0.1
      DATABASE_URL: postgresql://ci:ci_only@127.0.0.1:5432/shop_test
    steps:
      - uses: actions/checkout@v6
      - uses: actions/setup-node@v6
        with:
          node-version: 24
          cache: npm
      - name: 安装、静态检查与编译
        run: |
          npm ci
          npx prisma generate
          npm run lint --if-present
          npm run typecheck
          npm run build
      - name: 独立数据库与订单回归
        run: |
          set -euo pipefail
          JWT_SECRET="$(openssl rand -hex 32)"
          export JWT_SECRET
          npx prisma migrate deploy
          npm run seed
          node dist/main.js &
          pid=$!
          trap 'kill "$pid" 2>/dev/null || true' EXIT
${ciReady}
          npm test
          npm run test:security
          node scripts/race.mjs
          if test -f jest.config.cjs; then
            TEST_TOKEN="$(npm run token --silent)"
            export TEST_TOKEN
            npx jest --runInBand --coverage
          fi

  publish:
    needs: verify
    if: github.event_name == 'push' && github.ref == 'refs/heads/main'
    runs-on: ubuntu-24.04
    permissions: { contents: read, packages: write }
    outputs:
      runtime: \${{ steps.build.outputs.runtime }}
      migrate: \${{ steps.build.outputs.migrate }}
    steps:
      - uses: actions/checkout@v6
      - id: build
        env:
          GH_TOKEN: \${{ secrets.GITHUB_TOKEN }}
        run: |
          set -euo pipefail
          echo "$GH_TOKEN" | docker login ghcr.io -u "$GITHUB_ACTOR" --password-stdin
          docker buildx create --driver docker-container --use
          out="$(mktemp)"
          trap 'rm -f "$out"' EXIT
          for target in runtime migrate; do
            repo="ghcr.io/\${GITHUB_REPOSITORY,,}-$target"
            docker buildx build --target "$target" --platform linux/amd64 \\
              --build-arg APP_REVISION="$GITHUB_SHA" --push --tag "$repo:$GITHUB_SHA" --metadata-file "$out" .
            digest=$(jq -er '."containerimage.digest"' "$out")
            echo "$target=$repo@$digest" >> "$GITHUB_OUTPUT"
            echo "$target $repo@$digest" >> "$GITHUB_STEP_SUMMARY"
          done

  staging:
    needs: publish
    environment: staging
    runs-on: ubuntu-24.04
    timeout-minutes: 20
    steps:
      - uses: actions/checkout@v6
      - run: bash ops/release.sh staging
        env:
          API_URL: \${{ vars.API_URL }}
          KUBE_CONFIG_B64: \${{ secrets.KUBE_CONFIG_B64 }}
          IMAGE: \${{ needs.publish.outputs.runtime }}
          MIGRATION: \${{ needs.publish.outputs.migrate }}

  production:
    needs: [publish, staging]
    environment: production
    runs-on: ubuntu-24.04
    timeout-minutes: 20
    steps:
      - uses: actions/checkout@v6
      - run: bash ops/release.sh production
        env:
          API_URL: \${{ vars.API_URL }}
          KUBE_CONFIG_B64: \${{ secrets.KUBE_CONFIG_B64 }}
          IMAGE: \${{ needs.publish.outputs.runtime }}
          MIGRATION: \${{ needs.publish.outputs.migrate }}`),
    '最小项目直接写 Outbox，无 Redis 依赖。接入 BullMQ 后，在 CI 同步添加独立 Redis 服务，断言任务失败、重试和重复消费。进入生产前，把示例中的第三方 Action 版本标签替换为团队审查过的完整提交 SHA，并维护更新清单。'
  ]},
  {title:'一次迁移、滚动更新与自动恢复',blocks:[
    '首次使用 init 模式只在空环境迁移。工作流走默认的 release 模式，先确认旧实例稳定并记下旧镜像，再以单独的 Kubernetes Job 执行 [Prisma 迁移](https://www.prisma.io/docs/orm/v6/prisma-migrate/workflows/development-and-production)。只有迁移完成才更新 Deployment。若迁移失败，停止更新应用，检查并处理数据库状态后再推进。',
    code('bash','ops/release.sh',`#!/usr/bin/env bash
set -euo pipefail
ns="$1"
[[ "$ns" == staging || "$ns" == production ]]
mode="\${2:-release}"
digest='^ghcr[.]io/[a-z0-9._/-]+@sha256:[a-f0-9]{64}$'
[[ "$MIGRATION" =~ $digest ]]
umask 077
k() { kubectl --request-timeout=20s -n "$ns" "$@"; }
current_image() {
  k get deployment shop-api -o jsonpath='{.spec.template.spec.containers[?(@.name=="api")].image}'
}
if [[ "$mode" == init ]]; then
  existing=$(k get deployment shop-api --ignore-not-found -o name)
  [[ -z "$existing" ]] || { echo '已有 Deployment，停止初始化'; exit 1; }
  job="shop-init-$(date +%s)"
else
  [[ "$mode" == release && "$IMAGE" =~ $digest ]]
  [[ "$API_URL" =~ ^https://[a-zA-Z0-9.-]+(:[0-9]+)?$ ]]
  KUBECONFIG="$(mktemp)"
  export KUBECONFIG
  trap 'rm -f "$KUBECONFIG"' EXIT
  probe_body="$(mktemp)"
  trap 'rm -f "$KUBECONFIG" "$probe_body"' EXIT
  printf %s "$KUBE_CONFIG_B64" | base64 --decode > "$KUBECONFIG"
  unset KUBE_CONFIG_B64
  kubectl -n "$ns" rollout status deployment/shop-api --timeout=90s
  old=$(current_image)
  [[ "$old" =~ $digest ]] || { echo '先确认可回退的旧镜像摘要'; exit 1; }
  job="shop-migrate-$GITHUB_RUN_ID-$GITHUB_RUN_ATTEMPT"
fi
k create -f - <<EOF
apiVersion: batch/v1
kind: Job
metadata: { name: $job }
spec:
  backoffLimit: 0
  activeDeadlineSeconds: 240
  ttlSecondsAfterFinished: 3600
  template:
    spec:
      restartPolicy: Never
      automountServiceAccountToken: false
      containers:
        - name: migrate
          image: $MIGRATION
          securityContext:
            runAsNonRoot: true
            runAsUser: 1000
            allowPrivilegeEscalation: false
            capabilities: { drop: ["ALL"] }
          envFrom: [{ secretRef: { name: shop-migrate-env } }]
EOF
# 同时观察完成和失败，避免失败后仍等待整个超时窗口。
deadline=$((SECONDS + 270))
while true; do
  state=$(k get job "$job" -o json |
    jq -r '.status.conditions[]? | select(.status == "True") | .type')
  if grep -qx Failed <<< "$state"; then
    echo "迁移失败，请核对 $ns 的 $job"; exit 1
  fi
  if grep -qx Complete <<< "$state"; then break; fi
  (( SECONDS < deadline )) || { echo '迁移超时，先检查实际状态'; exit 1; }
  sleep 3
done
if [[ "$mode" == init ]]; then exit 0; fi

# JSON Patch 将旧值校验与替换放入同一个请求，避免覆盖其他发布者。
replace_image() {
  local patch
  patch=$(jq -cn --arg old "$1" --arg new "$2" '
    "/spec/template/spec/containers/0" as $c |
    [{op:"test", path:($c+"/name"), value:"api"},
     {op:"test", path:($c+"/image"), value:$old},
     {op:"replace", path:($c+"/image"), value:$new}]')
  k patch deployment shop-api --type=json -p "$patch"
}
verify() {
  local code actual
  kubectl -n "$ns" rollout status deployment/shop-api --timeout=180s &&
    actual=$(current_image) && [[ "$actual" == "$1" ]] &&
    code=$(curl -sS --max-time 6 -o "$probe_body" -w '%{http_code}' "$API_URL/health/ready") &&
    [[ "$code" == 200 ]] &&
    jq -e -s 'length == 1 and .[0].ok == true' "$probe_body" >/dev/null &&
    code=$(curl -sS --max-time 6 -X POST -o /dev/null -w '%{http_code}' "$API_URL/orders") &&
    [[ "$code" == 401 ]] &&
    actual=$(current_image) && [[ "$actual" == "$1" ]]
}
replace_image "$old" "$IMAGE"
if ! verify "$IMAGE"; then
  echo "::error::发布未通过，请检查集群、网关与业务指标"
  if [[ "$old" != "$IMAGE" ]]; then
    replace_image "$IMAGE" "$old"
    verify "$old" || { echo "::error::恢复未通过，立即人工接管"; exit 2; }
  fi
  exit 1
fi`),
    '先检查 [curl](https://curl.se/docs/manpage.html) 的退出状态，再判断 HTTP 状态。就绪必须返回 200 且正文为一个 ok 为 true 的 JSON 对象。匿名下单必须完整返回 401。两次读取部署镜像都要成功并匹配目标摘要。连接中断、重定向或返回空正文均不能代替就绪成功。脚本按示例清单约定 api 为第一个容器。若目标已变更，[带条件的 JSON Patch](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_patch/) 会失败，先人工核实集群现状。网络断开时命令失败也可能已经生效。回退应用镜像无法撤销已提交的业务数据或删列。采用“扩展 → 迁移数据 → 收缩”的方式，先加可空列，发布读写兼容版本，分批回填并核对，等旧版退出和回退窗口结束后再删除旧列。迁移失败应先检查 Job 日志与数据库状态，不能盲目重跑。'
  ]},
  {title:'发布后的复验与人工回退',blocks:[
    'HTTP 就绪与匿名拒绝只覆盖两个入口条件。预发布还需由测试人员使用专用账号创建和重放一笔测试订单，核实库存只扣一次、仅有一条 OrderCreated。另经已审批的查单入口确认本人 200、其他账号和不存在均为 404。部署投递器和 Worker 后还要确认队列消费及回执。全部适用项通过后再放行生产。生产观察窗口内，把 5xx 比例、下单成功率、P95 和队列年龄与上一版本和同期基线比较。按事先约定的阈值暂停放量。',
    code('bash','终端 · 先确认集群、命名空间与目标版本',`kubectl config current-context
kubectl -n production rollout history deployment/shop-api
kubectl -n production get pods -l app=shop-api
# 经值守人员确认并设置 REVISION 为已验证的兼容版本号后执行
kubectl -n production rollout undo deployment/shop-api --to-revision="\${REVISION:?set REVISION}"
kubectl -n production rollout status deployment/shop-api --timeout=180s`),
    note('保留回退记录','如果同一环境还有其他发布控制器，先暂停它们再操作。恢复后重新核对入口、数据库和订单对账，记录影响时段、镜像摘要、失败证据和下一次修复的负责人。参见 [Deployment 版本回退](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/)。','warn')
  ]}]
}
// chapter 13
const observe = {
  id:13,title:'日志、监控与故障排查',
  lead:'用户说“支付成功了，订单还没动”。用一次请求的记录定位受影响的服务，再沿着订单、事件和消费者找到停住的那一步。',
  sections:[
  {title:'把一笔请求连成可追踪的记录',blocks:[
    fig('monitor'),
    '日志回答一笔请求发生了什么，指标衡量影响了多少人，追踪展示时间花在哪一跳。应用向标准输出写结构化 JSON，由采集代理汇入 Elasticsearch，再通过 Kibana 搜索。Prometheus 抓取时间序列，Grafana 展示趋势。追踪数据可经 OpenTelemetry Collector 汇入 Tempo 或 Jaeger。',
    'Request ID 标识一次 HTTP 交互，Trace ID 关联跨服务跨度（Span）。同一幂等键的重试可能产生新的 Request ID。异步任务另带业务事件 ID，转发合规的追踪上下文或使用 Span Link。订单号可进入受限日志，不要作为监控标签，避免为每笔订单生成一组时间序列。',
    table(['级别','适用场景','建议记录'],
      ['debug','短时间诊断某个版本的缓存行为','采样率、路由模板、命中情况。定时关闭。'],
      ['info','请求完成或订单状态发生变化','服务、版本、请求 ID、状态码、耗时。'],
      ['warn','下游重试、限流或部分功能降级','依赖名称、重试次数、降级结果。'],
      ['error','业务处理失败且当前请求无法恢复','异常类别、已脱敏原因和关联追踪 ID。'],
      ['fatal','启动时配置缺失或进程无法继续','缺少的配置名和版本，确保日志写出后退出。']),
    note('从入口开始最小化采集','使用字段白名单，避免记录 Authorization、Cookie、支付凭证、原始请求体与含查询串的 URL。限制检索权限和保留周期，对导出操作做审计。')
  ]},
  {title:'把 Pino 与 Prometheus 接到 NestJS',blocks:[
    '运行 `npm install pino @prometheus-io/client @opentelemetry/api`。将 `examples/src/telemetry.ts` 复制到 `src/`。用以下中间件替换示例项目现有请求日志。第 12 章两条镜像构建路径均通过 `APP_REVISION` 写入提交版本。本机未设置时显示 local，生产日志应另由采集器补上环境、实例与镜像摘要。构建参数仅用于非敏感版本标识。用固定路由模板统计耗时，并单独记录客户端提前断开。这里的 `/metrics` 直接注册在 HTTP 适配器上，不经过 Nest 控制器的全局认证守卫。只对受信采集器开放，参见[隔离边界](#s18-1)。先在本机回环环境演练。',
    code('ts','src/telemetry.ts',`import { randomUUID } from 'node:crypto'
import type { Request, Response, NextFunction } from 'express'
import { trace } from '@opentelemetry/api'
import { Histogram, collectDefaultMetrics, register } from '@prometheus-io/client'
import pino from 'pino'

const log = pino({ base: { service: 'shop-api', version: process.env.APP_REVISION || 'local' } })
collectDefaultMetrics()
const latency = new Histogram({
  name: 'shop_http_duration_seconds',
  help: 'HTTP latency in seconds',
  labelNames: ['route', 'method', 'status'] as const,
  buckets: [0.01, 0.025, 0.05, 0.1, 0.2, 0.3, 0.5, 1, 2, 5, 10]
})
// 仅在初始化时为已知的下单结果导出零值，不虚构一次耗时观测。
for (const status of ['201', '400', '401', '404', '409', '413', '429',
                      '500', '502', '503', '504', 'aborted']) {
  latency.zero({ route: '/orders', method: 'POST', status })
}
export function observe(req: Request, res: Response, next: NextFunction) {
  const requestId = randomUUID()
  const traceId = trace.getActiveSpan()?.spanContext().traceId
  const start = performance.now()
  res.setHeader('X-Request-Id', requestId)
  res.once('close', () => {
    const path = (req.route as { path?: unknown } | undefined)?.path
    const route = typeof path === 'string' ? path : 'unknown'
    const status = res.writableFinished ? String(res.statusCode) : 'aborted'
    const seconds = (performance.now() - start) / 1000
    const fields = { route, method: req.method, status }
    latency.observe(fields, seconds)
    const data = { ...fields, requestId, traceId, durationMs: Math.round(seconds * 1000) }
    if (status.startsWith('5')) log.error(data, '请求失败')
    else if (status === 'aborted') log.warn(data, '连接提前关闭')
    else log.info(data, '请求结束')
  })
  next()
}
export async function metrics(_req: Request, res: Response) {
  res.set('Content-Type', register.contentType).send(await register.metrics())
}`),
    code('ts','src/main.ts · 在文件顶部导入并于 bootstrap 中注册',`import { metrics, observe } from './telemetry'

// 创建 app 后，在注册其他业务路由前调用
app.use(observe)
app.getHttpAdapter().get('/metrics', metrics)`),
    '保留订单路径上设置 no-store 的中间件以及 Request、Response、NextFunction 类型，只替换原请求日志中间件，删除 main.ts 中不再使用的 randomUUID 导入。先停旧 API，执行 `npm run build` 和 `npm start`。在另一窗口用 `curl -fsS http://127.0.0.1:3000/metrics` 查找 POST /orders、status="201" 的 `shop_http_duration_seconds_count` 和 `le="0.3"` 桶，未下单时两者都应为 0。启动下节的 Prometheus，等首次抓取成功后用不同幂等键完成两次下单，确认同一实例的 201 计数增加 2，达标桶增量不超过 2。',
    '为什么先抓零值？[预先导出已知序列](https://prometheus.io/docs/practices/instrumentation/#avoid-missing-metrics)能给首次错误提供比较基线。rate 和 increase 至少需要两个采样点。首次抓取之前、进程重启的采集间隙或新状态码首次出现时仍可能漏计。新增返回码时同步更新初始化清单。路由匹配前就失败或中断的请求会归入 unknown 等非业务路由，入口流量需从网关独立核对。',
    '若要追踪，在应用启动前初始化 SDK，才能自动拦截模块加载和入站 HTTP。安装 `npm install @opentelemetry/auto-instrumentations-node`。以下 [自动插桩](https://opentelemetry.io/docs/zero-code/js/) 方式要求本机已有兼容 OTLP/HTTP 的 Collector，远端采集时使用受保护的连接。不要与已运行的 API 共用同一个监听端口。',
    code('bash','终端 · 扩展项目的追踪启动方式',`npm run build
export OTEL_SERVICE_NAME=shop-api
export OTEL_TRACES_EXPORTER=otlp
export OTEL_EXPORTER_OTLP_PROTOCOL=http/protobuf
export OTEL_EXPORTER_OTLP_ENDPOINT=http://127.0.0.1:4318
export OTEL_METRICS_EXPORTER=none
export OTEL_LOGS_EXPORTER=none
node --require @opentelemetry/auto-instrumentations-node/register dist/main.js`),
    '访问订单接口后，从响应头取回请求 ID，在日志找到 traceId，再去追踪系统核对 HTTP 跨度。没有配置追踪时 traceId 可以为空。ORM 与队列可能需要额外的埋点插件，先确认确实导出对应跨度。参考 [OpenTelemetry Node.js](https://opentelemetry.io/docs/languages/js/getting-started/nodejs/) 和 [@prometheus-io/client](https://github.com/prometheus/client_js)。'
  ]},
  {title:'读懂监控看板与尾延迟',blocks:[
    fig('dashboard'),
    '图中只看下单。折线表示 09:50 到 10:05 的模拟趋势，各面板纵轴单独缩放。右上角是最后 5 分钟的统计值。此时全站每秒 120 次请求，下单占 24 次。连接池等待需另行埋点，不能用 HTTP 耗时推算。可跟着[第 16 章的故障时间线](#s16-5)判断这组模拟读数。先框选同一时段、环境、接口和版本，确认请求量是否足够，再比较延迟与错误。QPS 表示每秒请求数。P95 为第 95 百分位，约 95% 的样本耗时不高于它。若中位数稳定但 P99 抬升，优先寻找慢请求集中的实例、商品或依赖。',
    '**先确定采集范围。** 从压缩包的 `examples/ops/` 把下列文件按原名复制到项目的 `ops/` 目录。假设 API、Prometheus、Alertmanager 与本地接收器直接运行在同一台实验主机。若使用容器，127.0.0.1 指向容器自身，应改为可达的内部地址。独立部署的每个实例都需单独采集。确保 9090、9093 和 9394 端口没有被其他程序占用。',
    code('yaml','ops/prometheus.yml',`global:
  scrape_interval: 15s
  evaluation_interval: 15s
rule_files: [shop-alerts.yml]
scrape_configs:
  - job_name: shop-api
    static_configs:
      - targets: ["127.0.0.1:3000"]
alerting:
  alertmanagers:
    - static_configs:
        - targets: ["127.0.0.1:9093"]`),
    '监控客户端在每次请求结束时记录路由模板、方法和状态。Prometheus 抓取时补上 `job="shop-api"` 和 instance。下面的规则只汇总当前实验环境的 `POST /orders`。如同一套采集系统服务多个环境，还要给每个目标标上环境，并在所有查询的筛选、聚合、向量匹配和告警路由中保持一致。',
    table(['诊断告警','触发条件','收到后先做什么'],
      ['ShopApiScrapeMissing','实例 up=0 或整个任务缺失，持续 2 分钟。','检查采集目标、网络和 /metrics，再从用户入口发起独立探测。'],
      ['ShopOrdersMetricsMissing','可抓取的实例持续 2 分钟缺少 201 计数或 300 毫秒桶。','比对各副本的标签、桶边界、初始化和抓取过滤器，修复后重新观察完整窗口。'],
      ['ShopOrdersHigh5xx','过去 5 分钟完成的 HTTP 响应估算数 ≥ 100，且其中 5xx 占比 > 1%，连续 2 分钟。','按版本和实例分组，先看最近发布、数据库连接与下游失败。'],
      ['ShopOrdersSlow201','过去 5 分钟 201 响应估算数 ≥ 100，且耗时超过 300 毫秒的占比 > 5%，连续 2 分钟。','关联慢请求追踪，分别检查连接池等待、SQL 和事件循环延迟。']),
    '规则按每条时间序列计算 [increase](https://prometheus.io/docs/prometheus/latest/querying/functions/#increase)，再按 job 相加，以便识别各进程的计数器重置。increase 根据采样点推算窗口增量，可能出现小数。`le="0.3"` 是耗时**小于或等于** 300 毫秒的累积桶，因此对达标率用严格小于 95% 的比较。某个副本漏桶会让汇总分子偏小。用 [unless](https://prometheus.io/docs/prometheus/latest/querying/operators/#logicalset-binary-operators) 逐实例检查，并在缺失期间及其后的 5 分钟窗口内暂停该任务的慢响应告警。所有副本应使用相同分桶。',
    code('yaml','ops/shop-alerts.yml',`groups:
  - name: shop-api
    rules:
      - alert: ShopApiScrapeMissing
        expr: up{job="shop-api"} == 0 or absent(up{job="shop-api"})
        for: 2m
        labels: { severity: warning }
        annotations:
          summary: "订单 API 的监控采集持续失败或目标缺失"

      # 抓取成功但指标不全。只为异常实例输出值 1。
      - record: instance:shop_orders_201_metrics_missing
        expr: |
          (up{job="shop-api"} == 1)
          unless on (job, instance) (
            shop_http_duration_seconds_count{
              job="shop-api",route="/orders",method="POST",status="201"
            }
            and on (job, instance) shop_http_duration_seconds_bucket{
              job="shop-api",route="/orders",method="POST",status="201",le="0.3"
            }
          )
      - alert: ShopOrdersMetricsMissing
        expr: instance:shop_orders_201_metrics_missing == 1
        for: 2m
        labels: { severity: warning }
        annotations:
          summary: "下单 201 计数或 300 毫秒桶缺失"

      # 同一规则组从上到下求值。分别保留全部响应和 201 两个分母。
      - record: job:shop_orders_completed:increase5m
        expr: |
          sum by (job) (increase(shop_http_duration_seconds_count{
            job="shop-api",route="/orders",method="POST",status=~"[1-5].."
          }[5m]))
      - record: job:shop_orders_created:increase5m
        expr: |
          sum by (job) (increase(shop_http_duration_seconds_count{
            job="shop-api",route="/orders",method="POST",status="201"
          }[5m]))

      - alert: ShopOrdersHigh5xx
        expr: |
          (
            sum by (job) (increase(shop_http_duration_seconds_count{
              job="shop-api",route="/orders",method="POST",status=~"5.."
            }[5m]))
            / job:shop_orders_completed:increase5m > 0.01
          )
          and job:shop_orders_completed:increase5m >= 100
        for: 2m
        labels: { severity: warning }
        annotations:
          summary: "下单 5xx 占比超过 1%"

      - alert: ShopOrdersSlow201
        expr: |
          (
            sum by (job) (increase(shop_http_duration_seconds_bucket{
              job="shop-api",route="/orders",method="POST",status="201",le="0.3"
            }[5m]))
            / job:shop_orders_created:increase5m < 0.95
          )
          and job:shop_orders_created:increase5m >= 100
          unless on (job) max_over_time(instance:shop_orders_201_metrics_missing[5m])
        for: 2m
        labels: { severity: warning }
        annotations:
          summary: "下单 201 中超过 300 毫秒的响应占比超过 5%"`),
    note('告警范围','这是应用侧定位问题的示例阈值。4xx 属于已完成响应，单独关注 401、409、429 的原因。aborted 是提前断开，不计入上述任一分母。201 也包括幂等重放。低流量、网关拦截、采集缺失或系统彻底无响应时，这两条比例告警都可能不触发。结合入口成功率、外部探测与真实订单对账判断影响，参见[第 16 章](#ch16)。','warn'),
    '目标仍被发现但抓取失败时 up 为 0。任务所有目标都消失、旧序列失效后，absent 才会匹配。若多副本中只有一个被移出服务发现，剩余实例的 up 仍可全部为 1。生产中另将已发现目标与编排系统期望的副本逐个比对，结合就绪数、扩缩容和发布记录判断是否缺采。漏桶规则只查关键的 201 计数与 300 毫秒桶，上线前仍需检查每类状态、各桶和标签。',
    '**用合成数据校验触发和恢复。** 这些测试不启动 API 或告警服务。时间从第一个样本开始，`0+10x48` 表示从 0 开始再递增 48 次，每次增加 10。第一组在第 6 分钟后停止新增错误和慢响应，等坏样本退出 5 分钟窗口后应恢复。第二组加入大量提前断开和无关接口错误，验证它们不能把低流量请求推过门槛。后面的用例分别覆盖比例与样本量边界、目标失联、两个分母不一致和某个副本漏桶。',
    code('yaml','ops/shop-alerts.test.yml',`rule_files: [shop-alerts.yml]
evaluation_interval: 15s
tests:
  - name: 下单异常持续后恢复
    interval: 15s
    input_series:
      - series: 'up{job="shop-api",instance="api-a"}'
        values: '1+0x48'
      - series: 'shop_http_duration_seconds_count{job="shop-api",instance="api-a",route="/orders",method="POST",status="201"}'
        values: '0+10x48'
      - series: 'shop_http_duration_seconds_count{job="shop-api",instance="api-a",route="/orders",method="POST",status="503"}'
        values: '0+1x24 24+0x23'
      - series: 'shop_http_duration_seconds_bucket{job="shop-api",instance="api-a",route="/orders",method="POST",status="201",le="0.3"}'
        values: '0+9x24 226+10x23'
    alert_rule_test:
      - { eval_time: 3m, alertname: ShopOrdersHigh5xx, exp_alerts: [] }
      - { eval_time: 3m, alertname: ShopOrdersSlow201, exp_alerts: [] }
      - eval_time: 6m
        alertname: ShopOrdersHigh5xx
        exp_alerts:
          - exp_labels: { job: shop-api, severity: warning }
            exp_annotations: { summary: "下单 5xx 占比超过 1%" }
      - eval_time: 6m
        alertname: ShopOrdersSlow201
        exp_alerts:
          - exp_labels: { job: shop-api, severity: warning }
            exp_annotations: { summary: "下单 201 中超过 300 毫秒的响应占比超过 5%" }
      - { eval_time: 12m, alertname: ShopOrdersHigh5xx, exp_alerts: [] }
      - { eval_time: 12m, alertname: ShopOrdersSlow201, exp_alerts: [] }

  - name: 有明显异常但有效样本不足
    interval: 15s
    input_series:
      - series: 'up{job="shop-api",instance="api-a"}'
        values: '1+0x32'
      - series: 'shop_http_duration_seconds_count{job="shop-api",instance="api-a",route="/orders",method="POST",status="201"}'
        values: '0+1x32'
      - series: 'shop_http_duration_seconds_count{job="shop-api",instance="api-a",route="/orders",method="POST",status="500"}'
        values: '0+1x32'
      - series: 'shop_http_duration_seconds_bucket{job="shop-api",instance="api-a",route="/orders",method="POST",status="201",le="0.3"}'
        values: '0+0x32'
      - series: 'shop_http_duration_seconds_count{job="shop-api",instance="api-a",route="/orders",method="POST",status="aborted"}'
        values: '0+10x32'
      - series: 'shop_http_duration_seconds_count{job="shop-api",instance="api-a",route="/catalog",method="GET",status="500"}'
        values: '0+10x32'
    alert_rule_test:
      - { eval_time: 8m, alertname: ShopOrdersHigh5xx, exp_alerts: [] }
      - { eval_time: 8m, alertname: ShopOrdersSlow201, exp_alerts: [] }

  - name: 采集失联满两分钟后恢复
    interval: 15s
    input_series:
      - series: 'up{job="shop-api",instance="api-a"}'
        values: '0+0x10 1+0x8'
    alert_rule_test:
      - { eval_time: 1m45s, alertname: ShopApiScrapeMissing, exp_alerts: [] }
      - eval_time: 2m
        alertname: ShopApiScrapeMissing
        exp_alerts:
          - exp_labels: { job: shop-api, instance: api-a, severity: warning }
            exp_annotations: { summary: "订单 API 的监控采集持续失败或目标缺失" }
      - { eval_time: 3m, alertname: ShopApiScrapeMissing, exp_alerts: [] }

  - name: 错误正好 1% 且 201 慢响应正好 5% 时不触发
    interval: 15s
    input_series:
      - series: 'up{job="shop-api",instance="api-a"}'
        values: '1+0x32'
      - series: 'shop_http_duration_seconds_count{job="shop-api",instance="api-a",route="/orders",method="POST",status="201"}'
        values: '0+100x32'
      - series: 'shop_http_duration_seconds_count{job="shop-api",instance="api-a",route="/orders",method="POST",status="409"}'
        values: '0+98x32'
      - series: 'shop_http_duration_seconds_count{job="shop-api",instance="api-a",route="/orders",method="POST",status="500"}'
        values: '0+2x32'
      - series: 'shop_http_duration_seconds_bucket{job="shop-api",instance="api-a",route="/orders",method="POST",status="201",le="0.3"}'
        values: '0+95x32'
    alert_rule_test:
      - { eval_time: 8m, alertname: ShopOrdersHigh5xx, exp_alerts: [] }
      - { eval_time: 8m, alertname: ShopOrdersSlow201, exp_alerts: [] }

  - name: 整个任务从采集目标中消失
    interval: 15s
    input_series:
      - series: 'up{job="another-service"}'
        values: '1+0x12'
    alert_rule_test:
      - eval_time: 3m
        alertname: ShopApiScrapeMissing
        exp_alerts:
          - exp_labels: { job: shop-api, severity: warning }
            exp_annotations: { summary: "订单 API 的监控采集持续失败或目标缺失" }

  - name: 总量足够触发错误告警但 201 样本不足以判断延迟
    interval: 15s
    input_series:
      - series: 'up{job="shop-api",instance="api-a"}'
        values: '1+0x32'
      - series: 'shop_http_duration_seconds_count{job="shop-api",instance="api-a",route="/orders",method="POST",status="201"}'
        values: '0+1x32'
      - series: 'shop_http_duration_seconds_count{job="shop-api",instance="api-a",route="/orders",method="POST",status="500"}'
        values: '0+9x32'
      - series: 'shop_http_duration_seconds_bucket{job="shop-api",instance="api-a",route="/orders",method="POST",status="201",le="0.3"}'
        values: '0+0x32'
    alert_rule_test:
      - eval_time: 8m
        alertname: ShopOrdersHigh5xx
        exp_alerts:
          - exp_labels: { job: shop-api, severity: warning }
            exp_annotations: { summary: "下单 5xx 占比超过 1%" }
      - { eval_time: 8m, alertname: ShopOrdersSlow201, exp_alerts: [] }

  - name: 窗口恰好 100 次成功且 20% 慢响应
    interval: 15s
    input_series:
      - series: 'up{job="shop-api",instance="api-a"}'
        values: '1+0x32'
      - series: 'shop_http_duration_seconds_count{job="shop-api",instance="api-a",route="/orders",method="POST",status="201"}'
        values: '0+5x32'
      - series: 'shop_http_duration_seconds_bucket{job="shop-api",instance="api-a",route="/orders",method="POST",status="201",le="0.3"}'
        values: '0+4x32'
    alert_rule_test:
      - eval_time: 8m
        alertname: ShopOrdersSlow201
        exp_alerts:
          - exp_labels: { job: shop-api, severity: warning }
            exp_annotations: { summary: "下单 201 中超过 300 毫秒的响应占比超过 5%" }
      - { eval_time: 8m, alertname: ShopOrdersMetricsMissing, exp_alerts: [] }

  - name: 双副本中一个漏桶又恢复，期间不能把漏桶当成慢请求
    interval: 15s
    input_series:
      - series: 'up{job="shop-api",instance="api-a"}'
        values: '1+0x60'
      - series: 'up{job="shop-api",instance="api-b"}'
        values: '1+0x60'
      - series: 'shop_http_duration_seconds_count{job="shop-api",instance="api-a",route="/orders",method="POST",status="201"}'
        values: '0+10x60'
      - series: 'shop_http_duration_seconds_count{job="shop-api",instance="api-b",route="/orders",method="POST",status="201"}'
        values: '0+10x60'
      - series: 'shop_http_duration_seconds_bucket{job="shop-api",instance="api-a",route="/orders",method="POST",status="201",le="0.3"}'
        values: '0+10x60'
      - series: 'shop_http_duration_seconds_bucket{job="shop-api",instance="api-b",route="/orders",method="POST",status="201",le="0.3"}'
        values: '_x32 320+10x28'
    alert_rule_test:
      - eval_time: 7m
        alertname: ShopOrdersMetricsMissing
        exp_alerts:
          - exp_labels: { job: shop-api, instance: api-b, severity: warning }
            exp_annotations: { summary: "下单 201 计数或 300 毫秒桶缺失" }
      - { eval_time: 7m, alertname: ShopOrdersSlow201, exp_alerts: [] }
      - { eval_time: 9m, alertname: ShopOrdersMetricsMissing, exp_alerts: [] }
      - { eval_time: 11m, alertname: ShopOrdersSlow201, exp_alerts: [] }
      - { eval_time: 15m, alertname: ShopOrdersSlow201, exp_alerts: [] }`),
    code('bash','终端 · 项目根目录，离线检查',`promtool check config ops/prometheus.yml
promtool check rules ops/shop-alerts.yml
promtool test rules ops/shop-alerts.test.yml`),
    '从 [Prometheus 官方下载页](https://prometheus.io/download/)获取与目标版本匹配的命令行工具。三条命令都应返回退出码 0。若失败，先检查文件相对位置、标签、时间窗口与预期注释，详见[规则单测格式](https://prometheus.io/docs/prometheus/latest/configuration/unit_testing_rules/)。',
    '**验证通知真的送达。** 仅在隔离环境使用下面的回环接收器，不填写真实群组、邮箱或生产 Webhook。Alertmanager 按告警名和服务分组，等待 5 秒合并首批消息，后续按 15 秒分组间隔送出变更。持续告警的重复通知间隔是 30 分钟。`send_resolved: true` 开启恢复通知。若在首次分组等待结束前就恢复，可能不会发出通知。',
    code('yaml','ops/alertmanager.local.yml',`route:
  receiver: local-only
  group_by: [alertname, job]
  group_wait: 5s
  group_interval: 15s
  repeat_interval: 30m
receivers:
  - name: local-only
    webhook_configs:
      - url: http://127.0.0.1:9394/alerts
        send_resolved: true`),
    code('js','ops/receiver.cjs',`// 仅供本机演练，记录状态和合成标签，不转发消息。
const { createServer } = require('node:http')
createServer(async (req, res) => {
  if (req.method !== 'POST' || req.url !== '/alerts') {
    res.writeHead(404).end()
    return
  }
  try {
    let body = ''
    req.setEncoding('utf8')
    for await (const chunk of req) {
      body += chunk
      if (body.length > 65536) throw Error('body too large')
    }
    const { alerts } = JSON.parse(body)
    for (const a of alerts) {
      console.log(new Date().toISOString(), a.status, a.labels.alertname,
        a.labels.instance, a.fingerprint)
    }
    res.writeHead(200).end('ok')
  } catch { res.writeHead(400).end() }
}).listen(9394, '127.0.0.1')`),
    code('bash','终端 · 按注释在三个独立窗口中运行',`# A · 先启动本地接收器
node ops/receiver.cjs

# B · 校验后启动单机 Alertmanager，关闭集群监听
amtool check-config ops/alertmanager.local.yml
alertmanager --config.file=ops/alertmanager.local.yml --web.listen-address=127.0.0.1:9093 --cluster.listen-address= --storage.path=.am-lab

# C · 启动独立的本地 Prometheus
prometheus --config.file=ops/prometheus.yml --web.listen-address=127.0.0.1:9090 --storage.tsdb.path=.prom-lab`),
    list(
      '使用全新的本地实验目录，数据目录不要提交。先启动带指标的实验 API，按 A、B、C 顺序启动本地进程。在 [Prometheus](http://127.0.0.1:9090/) 查询 `up{job="shop-api"}` 为 1。在 [告警管理器列表](http://127.0.0.1:9090/api/v1/alertmanagers) 确认 activeAlertmanagers 指向回环地址，并确认 [Alertmanager](http://127.0.0.1:9093/) 可达。',
      '只停止实验 API。等 Prometheus 抓取失败，在 Alerts 页观察 Pending 状态。首次满足条件后持续 2 分钟进入 Firing。等待分组通知，窗口 A 应打印 firing、ShopApiScrapeMissing、实例和指纹。',
      '接收器返回 200 只代表投递成功。安排演练值班人主动认领，记录告警指纹、收到时间、负责人和下一次通报时间。超过团队约定无人确认时升级到备班。静默会压制通知，不能代替认领。',
      '等收到 firing 再重启实验 API，确认 up 恢复为 1，规则回到 Inactive。等窗口 A 打印同一指纹的 resolved，再复核一笔下单和库存。若没有通知，依次检查规则状态、告警路由、静默与抑制、Webhook 可达性和接收器返回码。演练后分别按 Ctrl+C 停止本地进程。'),
    '按 job 聚合的比例告警和整个任务缺失的告警没有 instance 标签，接收器会在该列输出 undefined。额外演练漏桶时，可仅在隔离副本的 buckets 数组中移除 0.3，重新编译并启动。确认 up 仍为 1，等待 ShopOrdersMetricsMissing 通知，再恢复原数组、编译并重启。缺失告警解除后，需让旧的缺失样本退出 5 分钟窗口，才能重新判断慢响应。规则恢复也可能源于流量不足或数据丢失，不能据此单独宣布故障结束。',
    '正式环境按[告警规则说明](https://prometheus.io/docs/prometheus/latest/configuration/alerting_rules/)和 [Alertmanager 配置](https://prometheus.io/docs/alerting/latest/configuration/)设置受控接收渠道。告警中附环境、看板和操作手册，避免写入顾客信息。另监控采集系统本身，Prometheus 停机时无法靠自己发出告警。',
    '**把查询接到看板。** 可以直接在 Prometheus 的查询页执行下面的表达式。若要用 Grafana，在演练结束前给它分配独立的本机端口，例如 3001，避免与 API 的 3000 冲突。按[数据源说明](https://grafana.com/docs/grafana/latest/datasources/prometheus/configure/)添加 Prometheus。同机直接运行时 URL 填 `http://127.0.0.1:9090`，抓取间隔设为 15 秒，保存并测试。先用 up 查询确认目标，再分别建立四个面板。看板读取 Prometheus，告警由 Prometheus 直接发给 Alertmanager，停掉 Grafana 不会中断本例的通知。',
    code('promql','Grafana · 每条查询放入独立面板',`# 下单 QPS，按已采集的结束事件统计，含中途断开
sum(rate(shop_http_duration_seconds_count{job="shop-api",route="/orders",method="POST"}[5m]))

# 已返回响应中的 5xx 占比，显示格式选择 0～1 百分比
sum(rate(shop_http_duration_seconds_count{job="shop-api",route="/orders",method="POST",status=~"5.."}[5m]))
/
(sum(rate(shop_http_duration_seconds_count{job="shop-api",route="/orders",method="POST",status=~"[1-5].."}[5m])) > 0)

# 成功下单请求跨副本 P95，单位为秒。P99 改用 0.99
histogram_quantile(0.95, sum by (le) (
  rate(shop_http_duration_seconds_bucket{job="shop-api",route="/orders",method="POST",status="201"}[5m])
))

# 每秒 4xx 与提前断开次数，按具体状态分别展示
sum by (status) (rate(shop_http_duration_seconds_count{
  job="shop-api",route="/orders",method="POST",status=~"4..|aborted"
}[5m]))`),
    '示例假定只抓取单一环境。共享 Prometheus 时为分子与分母添加相同的环境和 job 筛选。正常的零错误来自应用初始化的 5xx 序列。分母使用 `> 0` 过滤且不加 bool，保留原始正值。无有效响应或整组错误指标缺失时保留无数据状态，避免看板误报 0% 错误。将网关超时与应用侧 status="aborted" 单列，断开仅说明连接提前结束，无法断定客户端超时或事务回滚。',
    '201 包含成功重放，衡量[第 2 章的新单目标](#ch2)时用不重复的键、对齐测量窗口并以压测端到端结果为准。[经典直方图](https://prometheus.io/docs/practices/histograms/) 要按 le 聚合桶后计算分位数，不能直接平均各实例的 P95。桶内分位数经过插值，最慢请求落入 +Inf 桶时，估计值可能停在最大有限边界。对照原始耗时和采集完整性再判断。',
    table(['观察对象','指标组合','如何解释'],
      ['主机与容器','CPU 使用与限额节流、内存 RSS、堆、重启次数','CPU 已被限额限制时，宿主机仍可能有大量空闲核心。'],
      ['磁盘与网络','剩余空间、写延迟、连接重传、带宽','日志突增或网络抖动都可能拖慢依赖调用。'],
      ['PostgreSQL','连接池等待、活跃事务、锁等待、慢查询','等待连接与 SQL 执行耗时需分别计时。'],
      ['Redis','窗口命中数 ÷（命中数 + 未命中数）、淘汰、延迟','只对缓存实例计算命中率，分母为零时不作判断。'],
      ['业务与队列','创建成功率、Outbox 最老未发送时间、任务年龄、失败率','API 正常仍可能积压通知。比较生产速率和完成速率。']),
    '接入异步交付后，还要为最老待发事件、队列超时和库存对账失败采集指标。若 HTTP 成功率正常但任务年龄持续上升，先检查投递器、消费者和通知渠道，围绕受影响的订单逐批核对。'
  ]},
  {title:'区分事件循环阻塞和数据库等待',blocks:[
    '若订单延迟升高而数据库查询仍快，检查事件循环延迟。定时器只能在主线程可调度时执行，长时间同步计算、垃圾回收或 CPU 被限额都可能增加延迟。下面的诊断片段每 30 秒清空样本，避免旧峰值一直影响当前判断。',
    code('ts','src/loop-delay.ts · 启动时导入一次',`import { monitorEventLoopDelay } from 'node:perf_hooks'
const lag = monitorEventLoopDelay({ resolution: 10 })
lag.enable()
setInterval(() => {
  if (lag.count) console.log(JSON.stringify({
    metric: 'event_loop_p99_ms', value: lag.percentile(99) / 1e6
  }))
  lag.reset()
}, 30_000).unref()`),
    'resolution 是采样间隔，单位为毫秒。延迟直方图的结果为纳秒，因此除以一百万。用同样采样间隔下的空闲基线做比较。若已由 @prometheus-io/client 收集事件循环指标，可免去重复采样。参见 [Node.js 性能 API](https://nodejs.org/docs/latest-v24.x/api/perf_hooks.html#perf_hooksmonitoreventloopdelayoptions)。',
    code('sql','ops/lock-waits.sql',`SELECT pid, state, wait_event_type, wait_event,
       extract(epoch FROM statement_timestamp() - xact_start)::double precision AS tx_age_seconds,
       pg_blocking_pids(pid) AS blocked_by
FROM pg_stat_activity
WHERE datname = current_database()
  AND pid <> pg_backend_pid()
  AND (xact_start IS NOT NULL OR wait_event_type = 'Lock')
ORDER BY CASE WHEN wait_event_type = 'Lock' THEN 0 ELSE 1 END,
         xact_start ASC NULLS LAST
LIMIT 20;`),
    '在单独的只读连接中执行。查询优先显示当前数据库等待锁的会话，再按事务开始时间排序。tx_age_seconds 用秒表示事务年龄，便于 Prisma 直接读取。它包含事务内其他工作耗时，不能当作纯锁等待时间。blocked_by 数组中出现 PID 时追踪对应事务和服务。发现长时间 idle in transaction 时检查代码是否在事务内等待网络。视图只反映当前状态，普通账号对其他会话的信息可能受限，历史慢查询还需借助采样日志或 pg_stat_statements。参考 [PostgreSQL 活动统计](https://www.postgresql.org/docs/17/monitoring-stats.html)。'
  ]},
  {title:'七类故障的定位与恢复',blocks:[
    fig('triage'),
    '先记下首个异常时间、最近发布和受影响的交易量。区分单实例、单接口和全局故障。用户仍在受损时优先降低影响，同时保留必要的请求 ID、版本与趋势。一次只改变一个条件，观察恢复证据。',
    table(['现象','先查什么','立即处理与复验'],
      ['[接口突然变慢](#s17-3)','按路由比较 P95 和追踪跨度。区分网关排队、数据库锁等待和外部调用。','暂停非关键批处理，限制慢依赖并发。用相同流量确认尾延迟回落。'],
      ['大量 500','按版本、异常类型和请求 ID 聚合，检查配置、迁移与下游状态。','若只出现在新版本且表结构兼容，恢复上一镜像。重放隔离样例并检查错误占比。'],
      ['[CPU 持续过高](#s17-1)','比较容器节流和事件循环延迟。在隔离副本做短时 CPU 采样，查热点同步计算。','限制昂贵请求，将计算分批或移到有界工作线程池。对照相同 QPS 下 CPU 与 P99。'],
      ['[内存持续增长](#s17-2)','区分 RSS、堆和外部缓冲。比较多轮 GC 后的堆底线，查缓存、监听器和未释放引用。','摘流后分批替换实例。仅在有足够内存的受控副本采集堆快照，限制敏感文件访问。持续压测确认基线稳定。'],
      ['[数据库连接耗尽](#s17-4)','比对各副本池上限总和、连接等待和长事务，留意滚动发布的额外副本。','削减非关键并发并修复连接未释放路径。不要盲目扩应用副本。复查空闲连接和新单成功率。'],
      ['[Redis 异常](#s17-5)','检查连接、认证、内存、驱逐及命令耗时，区分缓存与队列。','缓存失败时合并回源并限流。队列不可用时保留 Outbox，恢复后受控补发，核对未发送年龄。'],
      ['[消息队列积压](#s17-6)','比较进入和完成速率，检查反复失败的任务、消费者在线数与下游限额。','隔离异常任务并设置退避，在依赖有余量时扩消费者。检查最老任务年龄持续下降且无重复通知。']),
    '若服务发布后完全无法启动，按镜像拉取、进程退出、探针失败和入口路由四步检查。先确认镜像架构及拉取权限，再看上一次进程日志，核对 Secret 键名、数据库迁移、监听地址和 Service 的 targetPort。仅在确认兼容后恢复旧镜像。',
    code('bash','终端 · 只读定位部署失败',`kubectl -n production get deploy,pod,svc -l app=shop-api
kubectl -n production get events --sort-by=.metadata.creationTimestamp
kubectl -n production describe pod "\${POD:?set POD}"
kubectl -n production logs "$POD" -c api --previous --tail=80
kubectl -n production get endpointslices -l kubernetes.io/service-name=shop-api`),
    check('业务恢复后核对订单、扣库存和事件数，不能只看 HTTP 状态。','追踪需补偿的订单和任务，按幂等键逐批处理并确认结果。','记录发现、止损、恢复和验证时间。为根因修复、回归测试和告警调整指定责任人。')
  ]}]
}

export default [tests,deploy,delivery,observe]
