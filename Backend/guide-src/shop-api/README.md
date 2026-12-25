# shop-api · 单 SKU 下单实验

## 单独运行第 20 章性能实验

只需 Node.js 24.24.0。在此目录执行 `node perf/bench.mjs parallel` 复跑第一组，执行 `node perf/bench.mjs` 复跑全部 20 组。无需安装依赖、启动应用或配置数据库。原始记录、独立测试和每个实验的命令见 [perf/README.md](perf/README.md)。

## 运行订单服务

Node.js 24、npm、带 Compose v2 的 Docker。请仅在独立开发环境运行。
使用全新实验库。第二次迁移把旧版实验的时间列按 UTC 转为 timestamptz(3)。已有数据应先备份，在副本核对写入时区和转换结果。有其他时区的历史数据需单独处理，不能直接套用。

在本目录执行以下命令。首次生成 .env 后请勿提交，脚本不会覆盖已有文件。

```sh
node scripts/init.cjs
node scripts/local.cjs
docker compose up -d --wait db
npm ci
npx prisma generate
npx prisma migrate deploy
npm run seed
npm run typecheck
npm run build
npm start
```

另开终端进入本目录，确认 http://127.0.0.1:3000/health/ready 返回 200，然后执行

```sh
npm test
npm run race
npm run test:security
```

重复请求应返回同一订单。冒烟测试核对两件商品的订单只有一条 OrderCreated，且事件中的订单号、商品与数量都正确。并发抢最后一件应得到一个 201 和一个 409，最终库存为 0。
前两组测试保留随机测试数据。安全回归创建两名独立用户，逐项核对 4 种身份与 4 类订单的 16 个组合，并检查拒绝请求、幂等键、返回字段、缓存头及库存和事件数量，结束时清理本轮记录。请使用独立实验库的建数账号，避免在生产运行或为生产 API 增加清理权限。

`GET /orders/:id` 与下单共用 Bearer 认证。只能查本人的订单，不存在和不属于本人均返回 404。订单成功和失败响应均设置 `Cache-Control: no-store`，两者都不会返回 `userId`。两条健康检查仅用于内部探测。第 18 章配套的 `examples/ops/auth-alert.yml` 及 `auth-alert.test.yml` 依赖第 13 章的指标接入。`examples/ops/security-check.sh` 仅供受控 CI 环境按需接入。

用 Ctrl+C 停止服务，docker compose stop db 停库。
复用本地卷时保留原 .env。下一次用 docker compose up -d --wait db 和 npm start 恢复。

## 手动下单并查询本人订单（Bash）

```sh
# Bash · 终端 B 中执行，先打印回执，再用回执里的订单号查详情
(
  set -euo pipefail
  token="$(npm run token --silent)"
  api=http://127.0.0.1:3000
  receipt="$(curl -fsS --max-time 8 "$api/orders" \
    -H "Authorization: Bearer $token" \
    -H 'Content-Type: application/json' \
    -H 'Idempotency-Key: demo-order-001' \
    --data '{"sku":"TEA-01","qty":2}')"
  printf '%s\n' "$receipt"
  id="$(node -p 'JSON.parse(require("node:fs").readFileSync(0,"utf8")).id' <<< "$receipt")"
  curl -fiSs --max-time 8 "$api/orders/$id" -H "Authorization: Bearer $token"
)
```

测试令牌仅供本地使用，有效期 10 分钟。相同用户与键的购买参数必须一致。
真实业务需补齐身份管理、支付、消费者和运维配置。此项目只持久化待发送事件。
scripts/local.cjs 要求 NODE_ENV 为 development 或 test，数据库为本机 PostgreSQL。
启动前确认当前终端未设置其他服务的同名变量，Shell 变量优先于 .env。
使用其他本机端口时，手动命令中的 URL 也要同步调整。

## 其他实验和扩展

- 第 19 章的评审提示词、规则、Git 钩子和独立 PR 检查在 `examples/review/`。按需接入。请先按第 3.4 和 19.8 节补齐 lint、格式检查和锁文件，再启用严格检查。已经使用第 12 章发布模板时，直接补强其 verify 任务。
- 为修复原锁文件中两项间接依赖的审计告警，`package.json` 对 `@prisma/config` 下的 deepmerge-ts 和 effect 做了版本覆盖。更新 Prisma 时复查是否可以移除覆盖，并重新运行迁移和回归。
- experiments/ 中三个脚本对应第 5 章，可直接执行 node experiments/order.cjs、node experiments/worker.cjs 和 node experiments/lag.cjs。延迟采样每十秒输出一次，使用 Ctrl+C 结束。
- examples/ 内含 ESLint 配置、Jest、Supertest 和 k6 示例，先按第 3、10 章安装可选依赖，再将要使用的文件按相对路径放到项目中。不要直接把同名配置覆盖到已有工程。
- 本地重放实验需安装 k6。将 examples/scripts/replay.cjs 和 examples/test/replay.k6.js 分别放到 scripts/ 和 test/，运行 node scripts/replay.cjs。每轮创建独立商品，约 30 秒后核对库存、订单和事件。仅在已完成初始化的独立实验库中运行。
- examples/ops/grant-api.sql 供第 12 章的双账户部署参考。先按目标库调整角色和模式。首次部署在迁移之后、启动业务副本之前授权。本机单账户实验无需执行。
- examples/ 内的 Dockerfile、.dockerignore、compose.deploy.yaml、ops/ 与 .github/ 对应第 11、12 章。工作流默认未启用。Nginx 模板在 examples/etc/nginx/conf.d/ 下。
- 第 13 章的监控扩展示例在 examples/src/telemetry.ts、examples/ops/prometheus.yml 和 examples/ops/shop-alerts.yml 中。按章节说明安装可选依赖并替换日志中间件，不要将整个 examples/ 一次性写入项目。

## 稳定性演练（第 16 章）

仅在本机独立实验库、完成种子数据初始化且 API 已运行时，另开终端执行下列命令。每次只锁新建商品的一行，保留 3 张订单和 3 条创建事件。不要使用指向其他环境的隧道。

```sh
node scripts/lock-drill.cjs
node scripts/lock-drill.cjs 400
```

默认锁定约 800 ms，第二个命令改为约 400 ms。核对阻塞关系、持锁时和恢复后的耗时差。退出码 2 表示未取得阻塞证据，1 表示执行失败。在不同连接执行 examples/ops/lock-waits.sql 查看阻塞会话，examples/ops/order-health.sql 核查积压与事件异常。第 7 章分页及并发索引示例放在 examples/db/。先记录查询计划，建索引只在独立实验库单独执行一次。最小项目未启用投递器，待投递事件会保留。

Prometheus 规则测试、Alertmanager 回环配置和本地通知接收器放在 examples/ops/。按第 13 章在隔离环境验证，生产通知需单独配置。

## 生产故障实战（第 17 章）

examples/runbooks/ 提供 6 份独立的 Markdown 排查单，包含证据分支、排查命令、止损、修复和复测条件。文中的业务指标与前后对照为模拟数据。按实际环境替换配置，涉及数据库的实验只在隔离副本执行。

以下合成数据实验使用 Node.js 24 内置模块，无需启动服务或安装依赖。在根目录分别运行，观察相同输入的查找结果与两种对象保留策略的差异。显式 GC 只用于本地试验，不用于线上进程。

```sh
node experiments/sku-lookup.cjs
node --expose-gc experiments/cache-growth.cjs keep
node --expose-gc experiments/cache-growth.cjs drop
```

experiments/cpu-sample.cjs 与 experiments/gc-watch.cjs 是诊断辅助脚本，按案例说明使用。不要在服务入口永久启用采样。

- 在独立本机实验库使用 examples/runbooks/history-lab.sql 重现深分页并验证返回顺序。它在新连接内用临时表生成 100,050 行合成数据，不向业务表写入。需 PostgreSQL 17、psql 和建临时表权限。执行命令见第 17.3 节。
- examples/ops/queue-snapshot.cjs 是第 17.6 节的队列检查脚本。仅用于已接入 BullMQ 5 和 ioredis 5、确认队列地址及权限的扩展项目。最小项目无需运行。
