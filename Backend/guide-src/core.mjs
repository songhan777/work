const part=(title,...blocks)=>({title,blocks})
const table=(heads,...rows)=>({type:'table',heads,rows})
const code=(file,lang,text)=>({type:'code',file,lang,text})
const lab=file=>({type:'lab',file})
const fig=id=>({type:'fig',id})
const note=(title,text,tone='tip')=>({type:'note',title,text,tone})
const list=(...items)=>({type:'list',ordered:true,items})
const arch={
 id:1,title:'整体技术架构',lead:'顾客提交订单后，谁来校验身份、扣减库存？如果响应在途中丢失，再点一次会生成两笔订单吗？',
 sections:[
 part('一笔订单经过哪些服务',
 fig('arch'),
 '从左上角开始看。客户端把购买意图发给网关，网关只选一个健康实例处理。任一实例都能验证身份、读取商品和提交订单。图中 A、B 共享同一份业务数据，所以重试落到另一台机器也能拿回原订单。',
 '沿下方的绿色节点看。**PostgreSQL 决定订单是否成立**，Redis 可缓存商品详情，也可承载 BullMQ 的任务。生产环境宜分开部署这两类实例，避免缓存淘汰策略影响任务。订单事务把需要通知的事实写进 Outbox（事务发件箱）。事务提交后，投递进程即可把事件放入队列，Worker 甚至可能在浏览器收到响应之前就开始处理。虚线代表遥测数据，每个实例都应采集。',
 note('先跑通最小链路','[第 3 章](#ch3)的下载包只需要一个 API 实例和 PostgreSQL，事件保存在表中。缓存、投递进程和监控按需接入。若想先看重试效果，可在[请求实验](#simulator)中模拟购买。')),
 part('分层与事务边界',
 fig('layers'),
 '以 `POST /orders` 为例，控制器把 HTTP 输入交给应用服务，应用服务组合价格、库存和事件规则，并让所有写入共享一个事务。仓储（Repository）将数据操作封装起来。最小项目直接用 Prisma 作为数据访问层，等到查询策略复用或存储替换变复杂时再抽接口。',
 table(['职责','代码或组件','边界上的约定'],
 ['网络接入','Nginx / 负载均衡','控制请求大小、连接与超时。代理只信任已知上游。'],
 ['协议与身份','Guard、Pipe、Controller','用户 ID 取自经过验证的令牌。数量只接受范围内整数。'],
 ['应用与业务','OrdersService.create','一个用户的同一个购买意图只能成交一次。价格取自商品表。'],
 ['持久化','Prisma + PostgreSQL','唯一约束、条件更新、事务回滚共同守住不变量。'],
 ['后台处理','Outbox、BullMQ、Worker','允许重复投递。以事件 ID 防止重复产生业务效果。']),
 '如果把扣库存放进控制器，后续新增批处理入口就得复制同样的检查。把它和建单放在同一服务里，接口和批处理可共享规则，也能用同一组数据库测试验证。'),
 part('为什么从模块化单体开始',
 '团队先按用户、商品、订单分模块，模块之间通过公开方法调用。模块化单体仍能作为一个应用部署，订单与库存可共享本地事务。业务很小、两三条路由就能完成的原型可以先做简单单体。',
 '独立的通知进程可以先行拆出，因为它需要重试和隔离。若订单和库存进一步拆成两个服务，一次下单会跨越网络和两个独立数据库。团队要先定义预留、确认、过期释放、对账和补偿协议，再评估独立扩容带来的收益。',
 table(['观察到的现象','优先做的改变','验收信号'],
 ['一台应用故障即中断','去除本地会话，部署至少两个实例','下线任一实例，剩余容量仍能接单'],
 ['商品页读取拖慢结算','优化索引，隔离读流量或增加缓存','缓存失效时下单仍受数据库约束保护'],
 ['邮件接口拖慢下单','引入事务发件箱和独立消费者','邮件暂时不可用时仍可成交并补发'],
 ['多个团队发布互相阻塞','按数据所有权评估服务拆分','可独立回滚，跨服务故障有对应预案'])),
 part('技术选型对照',
 '主线选用 [Node.js 24 LTS](https://nodejs.org/en/about/previous-releases) 和 TypeScript。LTS 表示长期支持版本。运行环境跟随同一主版本的安全补丁，复现实验时使用包内锁文件。框架、数据库和监控的选型各有独立的判断依据。',
 table(['主线','选择依据与代价','什么时候换方案'],
 ['NestJS 11 + Express','依赖注入、守卫和管道统一了模块写法，需要理解装饰器和生命周期。','小接口可直接用 Express。考虑 Fastify 时，用真实请求验证插件、序列化与延迟。'],
 ['PostgreSQL 17 + Prisma 6.19.3','用关系约束、事务和生成的类型表达订单规则。复杂 SQL 仍要看执行计划。','既有 MySQL 或 TypeORM 团队可沿用熟悉的栈，重新核对锁、迁移和方言。'],
 ['Redis 7 + BullMQ','Node 团队可直接编写任务、退避和重试。队列要有独立内存与持久化策略。','跨语言或按主题路由时评估 RabbitMQ，极低量可先轮询数据库事件表。'],
 ['JWT + 应用权限','本地验签方便多实例部署，撤销和轮换增加复杂度。','同站点应用可用服务端会话。第三方授权用 OAuth 2.0，联合登录采用 OIDC。'],
 ['Docker + GitHub Actions','统一构建和发布产物，需要维护镜像、安全扫描与审批。','GitLab 仓库可用 GitLab CI。单机 Compose 管理简单，多机编排再评估 Kubernetes。'],
 ['Pino + Prometheus + Grafana','分别处理结构化日志、指标采集和展示。追踪与检索需额外存储。','已有托管平台时用 OpenTelemetry 输出，统一采样与标签预算。']),
 note('版本边界','示例采用 [Prisma 6 的客户端生成方式](https://www.prisma.io/docs/orm/v6/prisma-client/setup-and-configuration/generating-prisma-client)。升级主版本前，单独验证配置文件、驱动、模块格式、连接池与迁移。不要只改单个包的版本。'))
 ]}
const setup={
 id:3,title:'项目初始化与工程化',lead:'先在本地跑起一个能拒绝错误请求、能提交真实事务的小服务。接下来所有订单示例都沿用这份数据模型。',
 sections:[
 part('启动本地订单实验',
 {type:'download'},
 '准备 Node.js 24、npm 和带 Compose v2 的 Docker。解压后进入包含 `package.json` 的目录。初次安装依赖、Prisma 引擎和数据库镜像需要网络。下例使用本机 3000 和 55432 端口。请逐条执行，遇错先停下排查。',
 note('先确认数据库目标','在不带其他项目环境变量的终端操作。Shell 已导出的变量通常优先于 `.env`。先运行下方的本地环境检查，再执行迁移。已有本机 PostgreSQL 17 时跳过 Docker 命令，生成 `.env` 后先把 `DATABASE_URL` 指向独立空库。新版增加了时间类型迁移，旧版实验数据按 UTC 转换。若有手工 SQL 或其他写入来源，先在备份副本确认各列原始时区，混合时区须分来源处理，切勿直接套用。脚本能检查回环地址和运行环境，不能识别转发到生产库的本地隧道。','warn'),
 code('终端 A · 首次安装与启动','bash',`node -v
npm -v
docker compose version
node scripts/init.cjs
node scripts/local.cjs
docker compose up -d --wait db
npm ci
npx prisma generate
npx prisma migrate deploy
npm run seed
npm run typecheck
npm run build
npm start`),
 '初始化脚本仅在首次运行时生成 `.env`，已有文件会拒绝覆盖。看到 Nest 应用启动成功后，保留该终端。打开 [本地就绪检查](http://127.0.0.1:3000/health/ready)，正常应返回 `{"ok":true}`。再开一个终端，进入同一目录。',
 code('终端 B · 测试与竞争实验','bash',`npm test
npm run race
npm run test:security`),
 '第一组测试验证未登录、非法数量、重复请求和库存不足。第二组应出现一笔成交、一次冲突、库存 0 和一条创建事件。前两组使用随机 SKU 并保留结果。第三组执行[双账号安全回归](#s18-3)，结束时只清理本轮创建的账号、商品、订单和事件。结束时在终端 A 用 Ctrl+C 停止应用，通过 `docker compose stop db` 停库。下次用 `docker compose up -d --wait db` 和 `npm start` 恢复。',
 note('排查启动失败','连接被拒绝时，先看 `docker compose ps` 和 `docker compose logs db`，检查本机端口 55432。若修改密码后连接失败，核实数据卷初始化时使用的账号。不要删除有用数据来解决连接问题。','warn')),
 part('读懂项目目录',
 code('shop-api/','text',`shop-api/
├─ README.md                安装、运行与模板用法
├─ .gitignore               排除本地配置与构建产物
├─ package.json             npm 脚本、运行时依赖
├─ package-lock.json        可复现的依赖树
├─ tsconfig.json            编译到 dist/
├─ .env.example             配置模板，无真实密钥
├─ compose.yaml             仅本地 PostgreSQL
├─ experiments/             第 5 章的事件循环、线程与延迟实验
├─ examples/                可选测试、静态检查与部署模板
├─ prisma/
│  ├─ schema.prisma         User / Product / Order / Outbox
│  └─ migrations/           初始建表与时间类型迁移
├─ src/
│  ├─ main.ts               启动、验证、路由与健康检查
│  ├─ db.ts                 连接生命周期
│  └─ orders.service.ts     事务、DTO 与幂等处理
└─ scripts/
   ├─ init.cjs              随机生成本地配置
   ├─ local.cjs             本地实验环境预检
   ├─ seed.cjs              写入用户与测试商品
   ├─ token.cjs             签发短时实验令牌
   ├─ smoke.test.cjs        请求和数据库断言
   ├─ security.test.cjs     身份、归属与响应字段回归
   ├─ race.mjs              并发抢最后一件
   └─ lock-drill.cjs        第 16 章的行锁等待演练`),
 '如果从空目录重新搭建，可用下列命令创建依赖骨架，再按目录补齐配置与实现。下载包已完成这些步骤。正式拆分时为 users、products、orders 建各自的 Module、Controller 和 Service，模块只导出公共服务。共享 Db 放在数据库模块，确保每个应用进程复用连接池。',
 code('从空目录起步 · 可选','bash',`mkdir shop-api
cd shop-api
npm init -y
npm pkg set "overrides.@prisma/config.deepmerge-ts=8.0.0" "overrides.@prisma/config.effect=3.22.1"
npm install @nestjs/common@11 @nestjs/core@11 @nestjs/platform-express@11 @nestjs/jwt@11 reflect-metadata rxjs class-validator class-transformer dotenv@16 @prisma/client@6.19.3
npm install -D prisma@6.19.3 typescript@5.9 @types/node@24 @types/express@5
npm pkg set "scripts.build=tsc -p tsconfig.json" "scripts.typecheck=tsc --noEmit" "scripts.start=node dist/main.js"
npm pkg set "scripts.seed=node scripts/seed.cjs" "scripts.token=node scripts/token.cjs" "scripts.check:local=node scripts/local.cjs"
npm pkg set "scripts.test=node --test scripts/smoke.test.cjs" "scripts.race=node scripts/race.mjs"
npm pkg set "scripts.test:security=node --test scripts/security.test.cjs"`),
 '这些命令只构建依赖树并写入运行脚本。完整复现需从示例包复制 `src/`、`prisma/`、`scripts/`、`tsconfig.json`、`.env.example`、`.gitignore` 和 `compose.yaml`，再执行本章第一节。要精确使用已验证的依赖组合，请直接沿用压缩包内的 package.json 与锁文件。',
 '示例保留 Prisma 6.19.3，用 [npm overrides](https://docs.npmjs.com/cli/v11/configuring-npm/package-json/#overrides) 仅替换 `@prisma/config` 下的 [deepmerge-ts](https://github.com/advisories/GHSA-ggr8-5vv4-36mx) 和 [effect](https://github.com/advisories/GHSA-7589-6fvf-x4pw)。这两份公告影响了原锁文件的审计结果。升级 Prisma 时重新核实上游依赖，移除不再需要的覆盖，并复验客户端生成、迁移与订单测试。',
 lab('tsconfig.json'),
 '编译时开启严格类型检查，装饰器及元数据支持 NestJS 的依赖注入。系统根据构造函数中的 `Db` 类型提供实例。测试可用同一个令牌替换 provider，模拟数据库错误。TypeScript 类型在运行时会被擦除，外部输入仍需校验。',
 lab('src/db.ts')),
 part('配置与环境隔离',
 lab('.env.example'),
 '让本地脚本生成独立密码和签名密钥。`DATABASE_URL` 使用 PostgreSQL 连接串，示例端口为 55432。`HOST=127.0.0.1` 限制本地监听。容器部署时通过环境注入地址，容器内监听 0.0.0.0，宿主机仅向网关开放。`REDIS_URL` 留给后续扩展。',
 table(['环境','数据与密钥','变更路径'],
 ['development','个人独立数据库、假账号','用开发迁移生成 SQL，检查差异后提交'],
 ['test','每次作业新建库，生成短时令牌','只从已提交的迁移重建，外部服务用模拟端点'],
 ['staging','脱敏数据、支付沙箱、独立域名','部署候选镜像并验证升级与回退'],
 ['production','最小权限账号、密钥管理服务','同一镜像摘要经审批推广，迁移由独立任务执行'])),
 part('代码风格与提交约定',
 '先约定哪些错误应阻止合并。ESLint 找遗漏的 Promise 等程序错误，Prettier 统一格式，Husky 在本地提交前调用检查。下例为可选扩展，在已有 Git 仓库的根目录执行。已有钩子的项目应合并配置。',
 code('工具安装与脚本 · Bash','bash',`npm install -D eslint@10 @eslint/js@10 typescript-eslint@8 prettier@3 husky@9
npm pkg set "scripts.lint=eslint src" "scripts.format=prettier --write src"
cp -n examples/eslint.config.mjs eslint.config.mjs
npm run lint
# 仅用于尚未配置 Husky 的新仓库
if [ ! -e .husky ]; then
  npx husky init && printf 'npm run lint && npm run typecheck\\n' > .husky/pre-commit
fi`),
 code('eslint.config.mjs','js',`import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';

export default defineConfig(
  { ignores: ['dist/**', 'node_modules/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  { files: ['src/**/*.ts'],
    languageOptions: { parserOptions: { projectService: true } } },
);`),
 '从 main 拉短期分支，如 `feat/order-replay`。一次提交描述一个行为变化，例如 `fix(orders): reuse prior order on retry`。合并请求附上变更动机、迁移影响、测试证据与回退方法。把类型检查、静态检查和核心测试放到 CI 重跑，本地钩子可以被跳过。'),
 part('用 OpenAPI 固化请求契约',
 'OpenAPI 是机器可读的接口说明，Swagger UI 提供浏览器中的试调界面。按 [NestJS 的集成方式](https://docs.nestjs.com/openapi/introduction)安装 `npm i @nestjs/swagger@11`，把下面的代码接到应用启动流程。示例只在本机开发环境开启。',
 code('src/main.ts · 可选文档扩展','ts',`import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

// 在 bootstrap 内 app.listen 之前调用
if (process.env.NODE_ENV === 'development') {
  const spec = new DocumentBuilder().setTitle('Shop API')
    .setVersion('1').addBearerAuth().build();
  SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, spec));
}`),
 '在 DTO 属性上补 `@ApiProperty`，给本人查单方法加 `@ApiBearerAuth()`，给下单方法标注 `@ApiBearerAuth()`、`@ApiHeader({ name: "Idempotency-Key", required: true })`、请求示例和各响应状态。开发环境下检查 `/docs`、`/docs-json` 和 `/docs-yaml`。界面与两份原始文档都需控制访问，不能只依靠订单路由的 Guard 保护它们。确认生成的契约包含数量上下限、必填字段和 409 的语义。CI 比较两版契约，删除必填返回字段等破坏性变更应先协调调用方。')
 ]}

const http={
 id:4,title:'HTTP 请求生命周期',lead:'请求结束有两个时刻。数据库先完成提交，浏览器稍后才收到响应。只要这段间隔里可能断网，重试就需要一个稳定的身份。',
 sections:[
 part('响应丢失后，浏览器该怎么做',
 fig('client'),
 '前端为一次购买生成随机的幂等键（Idempotency Key），将键和商品快照保存在同一条待处理记录里。双击、网络超时和换实例重试都沿用原记录。确认结果后再清除，用户改变购买意图才换键。禁止自动无限重试。',
 {type:'sim'},
 '模拟器按单用户、单 SKU 运行，初始库存 3 件，每次新购 1 件。图中的 K 和模拟器里的 K1 是简写，实际接口的幂等键需为 8 到 80 个字符。不妨先下单，再重放和改量，观察订单数与库存。相同键可以帮助客户端找回第一次的订单，但不能授权其他用户访问它。'),
 part('从域名解析到返回状态码',
 fig('request'),
 '以新建 HTTPS 连接为例。域名系统（DNS）返回入口地址，客户端建立安全连接并验证证书。内容分发网络（CDN）可接管静态资源，Web 应用防火墙（WAF）可拦截异常流量。付款、令牌和订单响应应避免进入公共缓存。复用连接时，DNS 查询和握手无需逐次重做。',
 '网关终止 TLS 后通过受保护的内网转发。代理超时或客户端断开并不会自动取消数据库事务。每一跳都要有截止时间，内层依赖先超时，外层预留返回错误和释放连接的时间。',
 '进入 [NestJS 请求生命周期](https://docs.nestjs.com/faq/request-lifecycle)后，中间件先生成请求 ID。Guard 在管道之前执行，先认证再按路由授权。拦截器包住参数管道和控制器，响应按相反方向经过拦截器。未捕获的异常交给异常过滤器。最小案例直接使用框架内建过滤器。'),
 part('把请求接入下单服务',
 '下面是下载包的启动入口。全局 Guard 保护 Nest 控制器，只有显式标记的两条健康检查免登录。Guard 核验令牌后还会确认用户仍然存在，已删除的用户返回 401。这个查询会占用一次数据库往返。[ValidationPipe](https://docs.nestjs.com/techniques/validation) 根据 DTO（数据传输对象）的校验装饰器检查输入。伪造 userId 或 totalCents 等多余字段会得到 400。DTO 和事务见[第 6 章](#ch6)。',
 lab('src/main.ts'),
 '实验用 finish 事件记录完成的请求。要统计提前断开，另监听 close 并判断 `res.writableFinished`，防止重复计数。日志只带 HTTP 方法、路由模板、耗时、状态和请求 ID，不要把令牌、Cookie 或整个请求体写进日志。',
 code('终端 B · Bash 手动复现','bash',`# Bash · 终端 B 中执行，先打印回执，再用回执里的订单号查详情
(
  set -euo pipefail
  token="$(npm run token --silent)"
  api=http://127.0.0.1:3000
  receipt="$(curl -fsS --max-time 8 "$api/orders" \\
    -H "Authorization: Bearer $token" \\
    -H 'Content-Type: application/json' \\
    -H 'Idempotency-Key: demo-order-001' \\
    --data '{"sku":"TEA-01","qty":2}')"
  printf '%s\\n' "$receipt"
  id="$(node -p 'JSON.parse(require("node:fs").readFileSync(0,"utf8")).id' <<< "$receipt")"
  curl -fiSs --max-time 8 "$api/orders/$id" -H "Authorization: Bearer $token"
)`),
 code('终端 B · PowerShell 手动复现','powershell',`$token = npm run token --silent
$headers = @{ Authorization = "Bearer $token"; 'Idempotency-Key' = 'demo-order-001' }
$receipt = Invoke-RestMethod -Uri http://127.0.0.1:3000/orders -Method Post -Headers $headers -TimeoutSec 8 -ContentType application/json -Body '{"sku":"TEA-01","qty":2}' -ErrorAction Stop
$receipt
Invoke-RestMethod -Uri "http://127.0.0.1:3000/orders/$($receipt.id)" -Method Get -Headers @{Authorization="Bearer $token"} -TimeoutSec 8 -ErrorAction Stop`),
 '两个示例都先下单再读取本人详情。详情响应不包含幂等键或用户 ID。两段命令用了相同的键，运行任一段两次即可看到相同的订单 ID、PENDING 和 5000 分。若令牌过期，重新获取令牌后用原键继续。'),
 part('按错误类型决定下一步',
 table(['响应或现象','服务端行为','客户端动作'],
 ['200 OK · 本人查单','核验订单归属，只返回允许的详情字段','核对订单状态。查单无需传入幂等键'],
 ['201 Created','已提交或重放同一购买，返回原订单','保存订单 ID，停止自动重试'],
 ['400 / 401 / 403','输入错误、未认证或无权操作','分别修正输入、刷新身份或停止请求。403 为权限扩展。'],
 ['404','下单时商品不存在。查单时订单不存在或当前身份不可见','先核对当前账号和编号，禁止据此判定其他人的订单是否存在'],
 ['409','库存不足、价格变化或键冲突','展示冲突原因，重新核实购买意图，避免自动换键'],
 ['429 / 503','过载、维护或暂时不可用','尊重 Retry-After，在预算内退避并加随机抖动'],
 ['网络超时 / 502 / 504','客户端无法从响应判断是否提交','保留原键和参数，查单或有限重放，仍未知则转人工核实']),
 note('重试的边界','有订单号时用本人身份发起 GET 查询。没有订单号时，授权人员应在权威数据源按用户 ID 与幂等键一起只读核对。按原参数重放 POST 可能在首次请求未提交时创建订单，仅在用户仍希望购买时使用。唯一键防止同一意图重复成交。若客户端每次断线都换键，服务端会把它们视为多次独立购买。生产版本还要规定键的保留时间、响应字段和过期行为。'))
 ]}
const runtime={
 id:5,title:'Node.js 核心运行机制',lead:'下单时等待数据库 30 毫秒，与在 JavaScript 里连续计算 30 毫秒，对其他顾客的影响完全不同。先找到谁占着执行线程，再决定是否扩容。',
 sections:[
 part('V8、libuv 与事件循环',
 fig('loop'),
 'V8 编译并执行 JavaScript，负责堆内存管理和垃圾回收。libuv 驱动事件循环，借助操作系统等待网络就绪，并把部分文件、域名解析和加密任务交给工作池。一个 Node.js 实例通常在一个主线程上执行应用 JavaScript，可以同时等待许多连接。',
 '图中的六个框按循环顺序阅读，入口可选在任意阶段。Poll 取 I/O 事件，Check 运行 setImmediate。计时器的延迟是最早到期时间，不保证准点。自 libuv 1.45（Node.js 20）起，计时器在 poll 之后运行。图中描述的是常规循环。为兼容旧行为，进入循环前还会做一次计时器检查。内部阶段没有供业务直接挂载的回调。',
 '“宏任务”常被用来泛指计时器和 I/O 回调，实际由不同阶段处理。`process.nextTick` 有自己的队列。Promise 回调与 `queueMicrotask` 属于微任务。在普通 CommonJS 回调返回时先处理 nextTick，再处理微任务。ES 模块顶层的初始求值环境不同，不能照搬顶层顺序。',
 code('experiments/order.cjs · node experiments/order.cjs','js',`const fs = require('node:fs');
fs.readFile(__filename, err => {
  if (err) throw err;
  console.log('I/O');
  setTimeout(() => console.log('timer'), 0);
  setImmediate(() => console.log('immediate'));
  Promise.resolve().then(() => console.log('promise'));
  process.nextTick(() => console.log('nextTick'));
});`),
 '这段代码在 I/O 回调内安排任务，预期依次打印 I/O、nextTick、promise、immediate、timer。移到模块顶层后，最后两项的先后不再有同样的保证。详见 [Node.js 事件循环说明](https://nodejs.org/en/learn/asynchronous-work/event-loop-timers-and-nexttick)。'),
 part('把等待时间和计算时间分开',
 '`await` 暂停当前异步函数，控制权可以回到事件循环。等待数据库时其他请求仍可运行，不过连接池里可能有一条连接被占用。用 Promise 包裹大数组排序不会把排序移出主线程。连续创建微任务也可能让计时器和网络回调迟迟得不到执行。',
 code('src/catalog.ts · 有界的并行读取','ts',`import type { PrismaClient } from '@prisma/client';

export async function catalog(db: PrismaClient, userId: string) {
  // 两次独立读取，不保证来自同一快照。
  const [items, latest] = await Promise.all([
    db.product.findMany({ take: 20, orderBy: { sku: 'asc' } }),
    db.order.findFirst({ where: { userId }, orderBy: { createdAt: 'desc' } })
  ]);
  return { items, latest };
}`),
 '若两次查询相互独立且连接充足，它们可以重叠。Promise.all 某项失败会立即拒绝，其他操作可能仍在进行。对万条订单不要同时派发一万条查询，应分页、批量查询或限制并发。同一事务中的命令共享连接，不能依靠 Promise.all 获得多连接并行。'),
 part('线程、进程与后台任务',
 table(['现象','处理方案','容易漏掉的成本'],
 ['大量短连接等待数据','异步 I/O + 超时 + 有界连接池','下游未扩容时堆积会转移到队列'],
 ['报表聚合持续占 CPU','使用有上限的 Worker Threads 线程池','传输、序列化、线程启动和每个 V8 堆的内存'],
 ['多个核心空闲，单实例繁忙','多个进程或容器副本，由入口分流','每个进程都有独立连接池和内存，需统一限额'],
 ['任务耗时长且要重试','持久化任务队列和独立 Worker 服务','处理重复投递、超时、死信与积压'] ),
 code('experiments/worker.cjs · 一次性演示','js',`const { Worker, isMainThread, parentPort, workerData } = require('node:worker_threads');
if (isMainThread) {
  const worker = new Worker(__filename, { workerData: [2500, 2500, 1000] });
  worker.once('message', cents => console.log('合计', cents));
  worker.once('error', error => { console.error(error); process.exitCode = 1; });
} else {
  parentPort.postMessage(workerData.reduce((sum, x) => sum + x, 0));
}`),
 '运行 `node experiments/worker.cjs` 可看到合计 6000 分。如此小的数组在主线程直接相加更经济。这里展示的是线程如何交换结果。真正的大报表先做性能剖析，再把计算交给可复用的[工作线程池](https://nodejs.org/api/worker_threads.html)。'),
 part('观察堆内存与事件循环延迟',
 '只要对象仍能从长寿命引用到达，垃圾回收器就不能释放它。常见来源包括无上限缓存、未解绑监听器和携带完整请求的闭包。heapUsed 反映 V8 已用堆，RSS 还包括原生内存、代码等。Buffer 占用要结合 external 与 arrayBuffers 判断。',
 code('experiments/lag.cjs · node experiments/lag.cjs','js',`const { monitorEventLoopDelay } = require('node:perf_hooks');
const histogram = monitorEventLoopDelay({ resolution: 20 });
histogram.enable();
setInterval(() => {
  const { heapUsed, rss, external } = process.memoryUsage();
  console.log({ p99Ms: histogram.percentile(99) / 1e6, heapUsed, rss, external });
  histogram.reset(); // 每十秒一个观察窗口
}, 10000);`),
 '运行后等待 10 秒查看第一组输出，使用 Ctrl+C 结束。输出的延迟从纳秒换成毫秒，内存单位是字节。对照相同采样分辨率下的空闲基线和有负载数据。若 P99 激增且 CPU 饱和，先分析同步热点。若多轮相同负载后堆的低点持续上移，再排查引用链。单次内存峰值不能证明泄漏。',
 note('采集现场要留余量','堆快照可能暂停线程、额外占用大量内存，还可能包含用户数据。先隔离副本并确认有足够余量，再按最小权限保管和清理快照。','warn'))
 ]}
export default [arch,setup,http,runtime]
